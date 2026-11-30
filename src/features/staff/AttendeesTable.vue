<script setup lang="ts">
// Attendee table (R7): sortable columns with TanStack Table and, from VIRTUALIZE_FROM rows on, row
// virtualization with TanStack Virtual so the DOM stays small. Smaller lists render every row, which
// keeps each attendee row addressable by the E2E suite.
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from '@tanstack/vue-table';
import { useVirtualizer } from '@tanstack/vue-virtual';
import { computed, ref } from 'vue';
import { useLocale } from '../../i18n';
import { ROW_PX, VIRTUALIZE_FROM, type AttendeeRow } from './attendees';

const props = defineProps<{ rows: AttendeeRow[]; caption: string }>();
defineSlots<{ action?: (p: { row: AttendeeRow }) => unknown }>();
const { t } = useLocale();

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
});
const col = createColumnHelper<typeof features, AttendeeRow>();
const table = useTable({
  features,
  get columns() {
    return col.columns([
      col.accessor('name', { header: t('staff.colName'), sortFn: 'alphanumeric' }),
      col.accessor('email', { header: t('staff.colEmail'), sortFn: 'alphanumeric' }),
      col.accessor('statusLabel', { header: t('staff.colStatus'), sortFn: 'alphanumeric' }),
      col.display({ id: 'action', header: t('staff.colCheckIn') }),
    ]);
  },
  get data() {
    return props.rows;
  },
  getRowId: (r: AttendeeRow) => r.id,
});

const sorted = computed(() => {
  void table.store?.state; // track sorting changes
  return table.getRowModel().rows;
});
const virtual = computed(() => sorted.value.length >= VIRTUALIZE_FROM);
const scroller = ref<HTMLDivElement | null>(null);
const virtualizer = useVirtualizer(
  computed(() => ({
    count: virtual.value ? sorted.value.length : 0,
    getScrollElement: () => scroller.value,
    estimateSize: () => ROW_PX,
    overscan: 10,
  })),
);
const items = computed(() => (virtual.value ? virtualizer.value.getVirtualItems() : []));
const visible = computed(() =>
  virtual.value ? items.value.map((i) => sorted.value[i.index]!) : sorted.value,
);
const padTop = computed(() => (virtual.value ? (items.value[0]?.start ?? 0) : 0));
const padBottom = computed(() =>
  virtual.value ? virtualizer.value.getTotalSize() - (items.value.at(-1)?.end ?? 0) : 0,
);

const ariaSort = (dir: false | 'asc' | 'desc') =>
  dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined;
</script>

<template>
  <div ref="scroller" :class="virtual ? 'table-wrap table-scroll' : 'table-wrap'">
    <table v-testid="'attendees-table'" class="table" :aria-rowcount="sorted.length + 1">
      <caption>
        {{
          caption
        }}
      </caption>
      <thead>
        <tr v-for="hg in table.getHeaderGroups()" :key="hg.id">
          <th v-for="h in hg.headers" :key="h.id" scope="col" :aria-sort="ariaSort(h.column.getIsSorted())">
            <button
              v-if="h.column.getCanSort()"
              type="button"
              class="sort-btn"
              @click="h.column.getToggleSortingHandler()?.($event)"
            >
              {{ String(h.column.columnDef.header ?? '')
              }}<span aria-hidden="true">{{
                h.column.getIsSorted() === 'asc' ? ' ▲' : h.column.getIsSorted() === 'desc' ? ' ▼' : ''
              }}</span>
            </button>
            <template v-else>
              {{ String(h.column.columnDef.header ?? '') }}
            </template>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="padTop > 0" aria-hidden="true">
          <td colspan="4" :style="{ height: `${padTop}px`, padding: 0, border: 0 }" />
        </tr>
        <tr
          v-for="row in visible"
          :key="row.original.id"
          v-testid="'attendee-row'"
          :data-booking-id="row.original.id"
          :data-user-id="row.original.userId"
          :data-status="row.original.status"
          :aria-rowindex="row.index + 2"
        >
          <td>{{ row.original.name }}</td>
          <td>{{ row.original.email }}</td>
          <td>{{ row.original.statusLabel }}</td>
          <td>
            <slot name="action" :row="row.original">
              {{ row.original.action ?? '—' }}
            </slot>
          </td>
        </tr>
        <tr v-if="padBottom > 0" aria-hidden="true">
          <td colspan="4" :style="{ height: `${padBottom}px`, padding: 0, border: 0 }" />
        </tr>
      </tbody>
    </table>
  </div>
</template>
