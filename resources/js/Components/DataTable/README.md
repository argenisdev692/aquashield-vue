# DataTable kit

A server-first table kit for list screens: Vue 3.5, shadcn-vue and TanStack Table v9. It is
deliberately **not** a data source: it never calls an endpoint and never sorts, filters or paginates
rows in memory.

The table instance lives in `lib/data-table.ts`, so pages and components never import the table
framework (architecture invariant 2). No client row models are registered.

| File                                        | Owns                                                            |
| ------------------------------------------- | --------------------------------------------------------------- |
| `DataTableKit.vue`                          | table, toolbar, bulk bar, pagination, empty and loading states  |
| `DataTableSearch.vue`                       | the debounced search box; typing re-renders only this component |
| `CrudFilters.vue`, `filters/`               | filter controls                                                 |
| `DataTableColumns.vue`                      | column visibility and density                                   |
| `DataTableRowActions.vue`, `CrudDialog.vue` | row actions and confirmations                                   |
| `ExportMenu.vue`, `useTableExport.ts`       | downloads                                                       |

## A page

`useCrudTable` (`lib/crud-table.ts`) owns the URL. Bind `kitProps`, pass the rows the server
returned, and fill the `filters`, `rowActions` and `cell-{columnId}` slots. See
`Pages/ContactSupport/Index.vue`.

```vue
<DataTableKit v-bind="kitProps" :columns="columns" :data="rows" :total="total" :loading="pending">
    <template #cell-name="{ row }">{{ row.name }}</template>
</DataTableKit>
```

## Rules

- `columns` is a stable constant.
- Pass `get-row-id` and `selection-label` when rows are selectable.
- Row selection ships bulk delete **and** bulk restore.
- Controls that start a visit use `aria-disabled`, never `disabled`, so keyboard focus survives.
- The one live region announces the row summary, including "no records".
