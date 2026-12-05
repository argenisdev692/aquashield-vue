# Form kit

One engine, one field contract, Vue 3.5 on shadcn-vue + Reka UI. The kit owns
presentation, validation wiring and error focus; the page owns the endpoint, the
Zod schema and the submit call.

> There is exactly **one** form-state owner: the `form` returned by `useZodForm`
> (an Inertia form). Do not call Inertia's `useForm` beside it.

## The engine (`lib/forms.ts`)

```vue
<script setup lang="ts">
import TextField from '@/Components/Forms/TextField.vue';
import { useZodForm } from '@/lib/forms';
import { profileSchema } from '@/Modules/Users/schemas/userProfile';

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
  initial: { name: '' },
  schema: profileSchema,
});

const onSubmit = (): void => submit(() => form.put('/settings/profile'));
</script>

<template>
  <form novalidate @submit.prevent="onSubmit">
    <TextField
      label="Full name"
      name="name"
      required
      :model-value="form.name"
      :error="errors.name"
      @update:model-value="setField('name', $event)"
      @blur="touch('name')"
    />
  </form>
</template>
```

- `errors` merges client errors and the server 422 bag; the server wins.
- `submit(action)` validates, focuses the first invalid control, then runs `action`.
- Long forms add `FormErrorSummary`; short ones use `useFocusFirstInvalid` and `FormAlert`.
- `useUnsavedChangesWarning` covers tab close; `lib/leave-guard.ts` covers in-app visits.

## Failed writes

Field errors stay with their fields. A refusal or a lost connection has no field:

```ts
const failure = shallowRef<string | null>(null);
const failures = formFailureHandlers((message) => {
  failure.value = message;
});
form.post(url, { ...failures });
```

`FormDialog` and `FormSheet` show it through their `failure` prop. Writes that are not forms use
`writeFailureHandlers` (`lib/inertia-errors.ts`).

## Components

- Fields take `v-model`, emit `blur` and let native attributes fall through. Each wires
  `label`, `aria-describedby`, `aria-invalid` and its error through `FieldShell`.
- Overlays: `FormDialog`, `FormSheet` (both guard a dirty close).
- Uploads: `FileDropzone`, `ImageDropzone`, `ImagesDropzone`, `AvatarCropperField`. They revoke
  their object URLs.
- Import each component by file, never through a barrel.
