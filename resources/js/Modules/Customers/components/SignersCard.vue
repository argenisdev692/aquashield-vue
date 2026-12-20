<script setup lang="ts">
/**
 * Who is on a property: the three signer places and, for someone who may change them,
 * the one place to do it. Each change is its own Inertia write, so the server's
 * rules answer each one; a refusal is shown here and the list stays as it was.
 */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { Link, router } from '@inertiajs/vue3';
import { ArrowUpRight, Repeat, UserMinus, UserPlus, Users } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import DataTableRowActions, {
    type DataTableRowAction,
} from '@/Components/DataTable/DataTableRowActions.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';
import { initials } from '../contact';
import CustomerPickerDialog from './CustomerPickerDialog.vue';
import {
    placeForPreviousOwner,
    ROLE_LABELS,
    SIGNER_ROLES,
    signersByRole,
    type CustomerOption,
    type PropertyRole,
    type Signer,
} from '../signers';

const { propertyUuid, signers, canManage, canOpenCustomer, canCreateCustomer } = defineProps<{
    propertyUuid: string;
    signers: readonly Signer[];
    canManage: boolean;
    canOpenCustomer: boolean;
    canCreateCustomer: boolean;
}>();

const places = computed(() => signersByRole(signers));
const owner = computed(() => signers.find((signer) => signer.role === 'owner'));
/* More than one only on an imported record. */
const owners = computed(() => signers.filter((signer) => signer.role === 'owner').length);

const initialsOf = (fullName: string): string => {
    const [first = '', ...rest] = fullName.trim().split(/\s+/);

    return initials(first, rest.at(-1) ?? null);
};

/* The page holds its own Delete while a signer write is in flight: it would cancel it. */
const pending = defineModel<boolean>('pending', { default: false });
const error = shallowRef<string | null>(null);
const picking = shallowRef<PropertyRole | null>(null);
const confirming = shallowRef<{ kind: 'remove' | 'promote'; signer: Signer } | null>(null);
const heading = useTemplateRef<HTMLElement>('heading');

const urlOf = (customerUuid: string): string =>
    `/properties/${propertyUuid}/customers/${customerUuid}`;

/* One write at a time: a second visit would cancel the first. */
const write = (customerUuid: string, role: PropertyRole | null): void => {
    if (pending.value) {
        return;
    }

    pending.value = true;
    error.value = null;

    const options = {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            error.value = message;
        }),
        onSuccess: () => {
            picking.value = null;
            confirming.value = null;
            heading.value?.focus();
        },
        onFinish: () => {
            pending.value = false;
        },
    };

    if (role === null) {
        router.delete(urlOf(customerUuid), options);
    } else {
        router.put(urlOf(customerUuid), { role }, options);
    }
};

const openPicker = (role: PropertyRole): void => {
    error.value = null;
    picking.value = role;
};

const ask = (kind: 'remove' | 'promote', signer: Signer): void => {
    error.value = null;
    confirming.value = { kind, signer };
};

const onPick = (option: CustomerOption): void => {
    if (picking.value !== null) {
        write(String(option.value), picking.value);
    }
};

const confirm = (): void => {
    const target = confirming.value;

    if (target !== null) {
        write(target.signer.customer_uuid, target.kind === 'remove' ? null : 'owner');
    }
};

/** What happens to the current owner, in words, before anyone agrees to it. */
const handOver = (newOwnerUuid: string | null): string => {
    const current = owner.value;

    if (current === undefined) {
        return '';
    }

    const place = placeForPreviousOwner(signers, newOwnerUuid);

    return place === null
        ? ''
        : `${current.full_name} moves to ${ROLE_LABELS[place].toLowerCase()}.`;
};

/* A new person cannot take over a full property: there is nowhere for the owner to go. */
const canReplaceOwner = computed(() => placeForPreviousOwner(signers, null) !== null);

const actionsFor = (signer: Signer): DataTableRowAction[] => {
    const isOwner = signer.role === 'owner';

    /* The only owner is replaced, never moved or removed. */
    if (isOwner && owners.value === 1) {
        return [];
    }

    const free = SIGNER_ROLES.filter(
        (role) =>
            role !== 'owner' &&
            role !== signer.role &&
            !signers.some((candidate) => candidate.role === role),
    );

    return [
        ...(isOwner
            ? []
            : [
                  {
                      label: 'Make owner',
                      icon: ArrowUpRight,
                      onSelect: () => ask('promote', signer),
                  },
              ]),
        ...free.map((role) => ({
            label: `Move to ${ROLE_LABELS[role].toLowerCase()}`,
            icon: Repeat,
            onSelect: () => write(signer.customer_uuid, role),
        })),
        {
            label: 'Remove',
            icon: UserMinus,
            destructive: true,
            onSelect: () => ask('remove', signer),
        },
    ];
};
</script>

<template>
    <Card>
        <CardHeader>
            <CardTitle>
                <span
                    ref="heading"
                    tabindex="-1"
                    class="focus-visible:outline-aq-focus inline-flex items-center gap-2 rounded-sm transition-shadow duration-150 focus-visible:outline-2 motion-reduce:transition-none"
                >
                    <Users class="text-aq-accent size-4" aria-hidden="true" />
                    People
                    <span class="text-surface-600 dark:text-surface-300 text-sm font-normal">
                        ({{ signers.length }})
                    </span>
                </span>
            </CardTitle>
            <CardDescription>
                One owner, one co-owner and one additional signer. A property always keeps an owner.
            </CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-3">
            <FormAlert v-if="!picking && !confirming" :message="error" />
            <ul class="flex flex-col gap-3" :aria-busy="pending || undefined">
                <li
                    v-for="place in places"
                    :key="place.role"
                    class="border-aq-shell-line rounded-xl border p-3"
                >
                    <h3 class="text-surface-600 dark:text-surface-300 text-xs font-semibold">
                        {{ ROLE_LABELS[place.role] }}
                    </h3>
                    <div
                        v-for="signer in place.holders"
                        :key="signer.customer_uuid"
                        class="mt-1 flex flex-wrap items-center justify-between gap-2"
                    >
                        <span class="flex min-w-0 items-center gap-3">
                            <span
                                aria-hidden="true"
                                class="bg-aq-accent/10 text-aq-accent-text grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold"
                            >
                                {{ initialsOf(signer.full_name) }}
                            </span>
                            <Link
                                v-if="canOpenCustomer"
                                :href="`/customers/${signer.customer_uuid}`"
                                class="text-aq-accent-text focus-visible:outline-aq-focus min-w-0 font-medium wrap-break-word transition-colors duration-150 hover:underline focus-visible:outline-2 motion-reduce:transition-none"
                            >
                                {{ signer.full_name }}
                            </Link>
                            <span
                                v-else
                                class="text-surface-900 dark:text-surface-0 min-w-0 font-medium wrap-break-word"
                            >
                                {{ signer.full_name }}
                            </span>
                        </span>
                        <span v-if="canManage" class="flex items-center gap-2">
                            <Button
                                v-if="place.role === 'owner'"
                                variant="outline"
                                size="sm"
                                :disabled="pending || !canReplaceOwner"
                                @click="openPicker('owner')"
                            >
                                Change owner
                            </Button>
                            <DataTableRowActions
                                v-if="actionsFor(signer).length > 0"
                                :label="`Actions for ${signer.full_name}`"
                                :actions="actionsFor(signer)"
                            />
                        </span>
                    </div>
                    <div
                        v-if="place.holders.length === 0"
                        class="mt-1 flex flex-wrap items-center justify-between gap-2"
                    >
                        <span class="text-surface-600 dark:text-surface-300 text-sm">Empty</span>
                        <Button
                            v-if="canManage"
                            variant="outline"
                            size="sm"
                            :disabled="pending"
                            @click="openPicker(place.role)"
                        >
                            <UserPlus class="size-4" aria-hidden="true" />
                            Add {{ ROLE_LABELS[place.role].toLowerCase() }}
                        </Button>
                    </div>
                    <p
                        v-else-if="place.role === 'owner' && canManage && !canReplaceOwner"
                        class="text-surface-600 dark:text-surface-300 mt-1 text-xs"
                    >
                        To bring in a new owner, remove someone first.
                    </p>
                </li>
            </ul>
            <!-- Always mounted: a live region added with its text is often not read. -->
            <p
                role="status"
                :class="pending ? 'text-surface-600 dark:text-surface-300 text-xs' : 'sr-only'"
            >
                {{ pending ? 'Saving the change…' : '' }}
            </p>
        </CardContent>
    </Card>

    <CustomerPickerDialog
        v-if="picking"
        :title="
            picking === 'owner' && owner
                ? 'Change owner'
                : `Add ${ROLE_LABELS[picking].toLowerCase()}`
        "
        :description="picking === 'owner' ? handOver(null) || undefined : undefined"
        :submit-label="picking === 'owner' ? 'Save' : 'Add'"
        :excluded="signers.map((signer) => signer.customer_uuid)"
        :processing="pending"
        :failure="error"
        :can-create-customer="canCreateCustomer"
        @pick="onPick"
        @close="picking = null"
    />

    <CrudDialog
        :open="confirming !== null"
        :title="confirming?.kind === 'promote' ? 'Make owner?' : 'Remove from this property?'"
        :description="
            confirming?.kind === 'promote'
                ? handOver(confirming.signer.customer_uuid) || undefined
                : 'They stay on file as a customer. The property always needs an owner.'
        "
        :confirm-label="confirming?.kind === 'promote' ? 'Make owner' : 'Remove'"
        :confirm-variant="confirming?.kind === 'promote' ? 'default' : 'destructive'"
        :loading="pending"
        :error="error"
        @update:open="(open) => !open && (confirming = null)"
        @confirm="confirm"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            {{ confirming?.signer.full_name }}
        </p>
    </CrudDialog>
</template>
