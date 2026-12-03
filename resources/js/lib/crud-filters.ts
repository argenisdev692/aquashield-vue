/**
 * Pure rules behind the filter panel: which filters are active, the URL patch a
 * draft produces, the removable chips and the calendar presets.
 *
 * Text filters keep the table convention: two characters minimum, and a blank
 * value means "remove the key".
 */
import { formatIsoDate, todayIso, toIsoDate } from '@/lib/date';
import { isBlankFilter, type TableFilters, type TableFilterValue } from '@/lib/table';

const MIN_TEXT_LENGTH = 2;

export type CrudFilterDef =
    | {
          key: string;
          label: string;
          type: 'text';
          placeholder?: string;
      }
    | {
          key: string;
          label: string;
          type: 'select';
          placeholder?: string;
          options: readonly { value: string; label: string }[];
          /**
           * Use a searchable list instead of a select. Defaults to true when
           * the option set is larger than 40; a 500-item native-like select is
           * a scrollbar, not a choice.
           */
          searchable?: boolean;
      }
    | {
          key: string;
          label: string;
          type: 'multi-select';
          placeholder?: string;
          options: readonly { value: string; label: string }[];
          /** Always rendered as a searchable checklist. */
          searchable?: boolean;
      }
    | {
          key: string;
          label: string;
          type: 'date-range';
          fromKey?: string;
          toKey?: string;
          presets?: boolean;
          /** Timezone used to build calendar presets, e.g. `UTC`. */
          timeZone?: string;
      };

export const asString = (value: TableFilterValue): string =>
    typeof value === 'string' ? value : '';

export const asList = (value: TableFilterValue): string[] => {
    if (Array.isArray(value)) {
        return value.map((item) => String(item));
    }

    if (typeof value === 'string' && value !== '') {
        return [value];
    }

    return [];
};

export const dateKeys = (
    def: Extract<CrudFilterDef, { type: 'date-range' }>,
): { fromKey: string; toKey: string } => ({
    fromKey: def.fromKey ?? 'date_from',
    toKey: def.toKey ?? 'date_to',
});

/** Every filter key the panel exposes, including both ends of a date range. */
const declaredFilterKeys = (defs: readonly CrudFilterDef[]): Set<string> => {
    const keys = new Set<string>();

    for (const def of defs) {
        if (def.type === 'date-range') {
            const { fromKey, toKey } = dateKeys(def);
            keys.add(fromKey);
            keys.add(toKey);

            continue;
        }

        keys.add(def.key);
    }

    return keys;
};

/**
 * Filters in the URL that the panel does not declare. They still narrow the
 * server query (a legacy link or a newer key on the same screen), so they must
 * be visible and removable instead of becoming invisible state.
 */
export const countUnknownFilters = (
    defs: readonly CrudFilterDef[],
    filters: TableFilters,
): number => {
    const declared = declaredFilterKeys(defs);

    return Object.entries(filters).filter(
        ([key, value]) => key !== 'timezone' && !declared.has(key) && !isBlankFilter(value),
    ).length;
};

export const countActiveDefs = (defs: readonly CrudFilterDef[], filters: TableFilters): number =>
    defs.filter((def) => {
        if (def.type === 'date-range') {
            const { fromKey, toKey } = dateKeys(def);

            return asString(filters[fromKey]) !== '' || asString(filters[toKey]) !== '';
        }

        if (def.type === 'multi-select') {
            return asList(filters[def.key]).length > 0;
        }

        return asString(filters[def.key]) !== '';
    }).length;

/**
 * Build a full patch over every declared filter, not just the changed ones.
 * `setFilters` merges; omitting a cleared key would leave the old value in the
 * URL, so a cleared field is sent as `null` explicitly.
 */
export const buildPatch = (defs: readonly CrudFilterDef[], source: TableFilters): TableFilters => {
    const patch: TableFilters = {};

    for (const def of defs) {
        if (def.type === 'date-range') {
            const { fromKey, toKey } = dateKeys(def);
            patch[fromKey] = asString(source[fromKey]) || null;
            patch[toKey] = asString(source[toKey]) || null;

            continue;
        }

        const value = asString(source[def.key]).trim();

        if (def.type === 'multi-select') {
            const list = asList(source[def.key]);
            patch[def.key] = list.length > 0 ? list : null;

            continue;
        }

        patch[def.key] =
            def.type === 'text'
                ? value.length >= MIN_TEXT_LENGTH
                    ? value
                    : null
                : value !== ''
                  ? value
                  : null;
    }

    return patch;
};

export const blankFilterPatch = (
    defs: readonly CrudFilterDef[],
    filters: TableFilters,
): TableFilters => {
    const patch: TableFilters = {};

    for (const def of defs) {
        if (def.type === 'date-range') {
            const { fromKey, toKey } = dateKeys(def);
            patch[fromKey] = null;
            patch[toKey] = null;

            continue;
        }

        patch[def.key] = null;
    }

    // "Clear all" must clear the filters the panel does not render too;
    // otherwise an undeclared key survives and silently keeps narrowing the
    // next query after the user believes everything was reset.
    const declared = declaredFilterKeys(defs);

    for (const [key, value] of Object.entries(filters)) {
        if (!declared.has(key) && !isBlankFilter(value)) {
            patch[key] = null;
        }
    }

    return patch;
};

const formatChipDate = (value: string): string => {
    const formatted = formatIsoDate(value, 'en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });

    return formatted === '' ? value : formatted;
};

export interface ActiveFilterChip {
    id: string;
    label: string;
    onRemove: () => void;
}

export const buildFilterChips = (
    defs: readonly CrudFilterDef[],
    filters: TableFilters,
    onChange: (patch: TableFilters) => void,
): ActiveFilterChip[] => {
    const chips: ActiveFilterChip[] = [];

    for (const def of defs) {
        if (def.type === 'date-range') {
            const { fromKey, toKey } = dateKeys(def);
            const from = asString(filters[fromKey]);
            const to = asString(filters[toKey]);

            if (from === '' && to === '') {
                continue;
            }

            const range =
                from !== '' && to !== ''
                    ? `${formatChipDate(from)} – ${formatChipDate(to)}`
                    : from !== ''
                      ? `From ${formatChipDate(from)}`
                      : `Until ${formatChipDate(to)}`;

            chips.push({
                id: def.key,
                label: `${def.label}: ${range}`,
                onRemove: () => onChange({ [fromKey]: null, [toKey]: null }),
            });

            continue;
        }

        const value = asString(filters[def.key]);

        if (def.type === 'multi-select') {
            const selected = asList(filters[def.key]);

            for (const entry of selected) {
                const label = def.options.find((option) => option.value === entry)?.label ?? entry;

                chips.push({
                    id: `${def.key}-${entry}`,
                    label: `${def.label}: ${label}`,
                    onRemove: () =>
                        onChange({
                            [def.key]: selected.filter((candidate) => candidate !== entry),
                        }),
                });
            }

            continue;
        }

        if (value === '') {
            continue;
        }

        const option =
            def.type === 'select'
                ? def.options.find((entry) => entry.value === value)?.label
                : undefined;
        const label = option ?? value;

        chips.push({
            id: def.key,
            label: `${def.label}: ${label}`,
            onRemove: () => onChange({ [def.key]: null }),
        });
    }

    const declared = declaredFilterKeys(defs);

    for (const [key, value] of Object.entries(filters)) {
        if (key === 'timezone' || declared.has(key) || isBlankFilter(value)) {
            continue;
        }

        const display = Array.isArray(value) ? value.map(String).join(', ') : String(value);

        chips.push({
            id: `extra-${key}`,
            label: `${key}: ${display}`,
            onRemove: () => onChange({ [key]: null }),
        });
    }

    return chips;
};

export type DatePreset = 'last7' | 'last30' | 'month' | 'year' | 'all';

export const PRESETS: readonly { value: DatePreset; label: string }[] = [
    { value: 'last7', label: 'Last 7 days' },
    { value: 'last30', label: 'Last 30 days' },
    { value: 'month', label: 'This month' },
    { value: 'year', label: 'This year' },
    { value: 'all', label: 'All time' },
];

export const presetRange = (
    preset: DatePreset,
    timeZone?: string,
): { from: string | null; to: string | null } => {
    if (timeZone !== undefined) {
        const today = todayIso(timeZone);
        const [year, month] = today.split('-').map(Number);

        switch (preset) {
            case 'last7':
            case 'last30': {
                const start = new Date(`${today}T00:00:00Z`);
                start.setUTCDate(start.getUTCDate() - (preset === 'last7' ? 6 : 29));

                return { from: start.toISOString().slice(0, 10), to: today };
            }

            case 'month':
                return {
                    from: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`,
                    to: today,
                };

            case 'year':
                return { from: `${String(year).padStart(4, '0')}-01-01`, to: today };

            default:
                return { from: null, to: null };
        }
    }

    const today = new Date();

    switch (preset) {
        case 'last7':
        case 'last30': {
            const start = new Date(today);
            start.setDate(start.getDate() - (preset === 'last7' ? 6 : 29));

            return { from: toIsoDate(start), to: toIsoDate(today) };
        }

        case 'month':
            return {
                from: toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)),
                to: toIsoDate(today),
            };

        case 'year':
            return {
                from: toIsoDate(new Date(today.getFullYear(), 0, 1)),
                to: toIsoDate(today),
            };

        default:
            return { from: null, to: null };
    }
};
