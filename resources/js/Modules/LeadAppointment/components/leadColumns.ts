/**
 * The lead list columns, shared by the Leads list screen and the dashboard's
 * embedded table panel. Cell markup lives in `LeadCell.vue`; each table binds it
 * through its `#cell-{id}` slots, so a lead row is spelled one way everywhere.
 */
import type { SimpleColumn } from '@/lib/data-table';
import type { TagVariant } from '@/Components/ui/tag';

export type LeadRow = Modules.LeadAppointment.Application.Dtos.LeadListItemData;

export const statusVariant = (status: string): TagVariant => {
    if (status === 'won') {
        return 'success';
    }

    if (status === 'lost') {
        return 'destructive';
    }

    if (status === 'inspection_scheduled' || status === 'qualified') {
        return 'warning';
    }

    return 'outline';
};

export const leadColumns: SimpleColumn<LeadRow>[] = [
    {
        accessorKey: 'full_name',
        header: 'Lead',
        sortKey: 'first_name',
        hidable: false,
        className: 'min-w-[160px] max-w-[240px] sm:min-w-[180px]',
    },
    {
        accessorKey: 'phone',
        header: 'Phone',
        sortable: false,
        className: 'whitespace-nowrap tabular-nums',
        hideBelow: 'sm',
    },
    { accessorKey: 'status', header: 'Stage', sortKey: 'status', className: 'whitespace-nowrap' },
    {
        accessorKey: 'source',
        header: 'Source',
        sortKey: 'source',
        className: 'whitespace-nowrap',
        hideBelow: 'sm',
    },
    {
        accessorKey: 'city',
        header: 'Region',
        sortable: false,
        className: 'max-w-[150px]',
        hideBelow: 'md',
    },
    {
        accessorKey: 'owner_name',
        header: 'Owner',
        sortable: false,
        className: 'max-w-[150px]',
        hideBelow: 'lg',
    },
    {
        accessorKey: 'created_at',
        header: 'Created',
        sortKey: 'created_at',
        align: 'right',
        width: 'w-38',
        className: 'whitespace-nowrap tabular-nums text-surface-600 dark:text-surface-300',
        hideBelow: 'xl',
    },
];
