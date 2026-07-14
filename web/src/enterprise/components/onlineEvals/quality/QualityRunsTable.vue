<template>
  <section
    class="quality-runs overflow-hidden rounded-md border border-[var(--o2-border-color)] bg-[var(--o2-card-bg)]"
    data-test="quality-runs-section"
  >
    <header
      class="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--o2-border-color)] px-3.5 py-3"
    >
      <div class="min-w-0">
        <h4 class="m-0 text-[13px] font-semibold text-[var(--o2-text-primary)]">
          {{ t("onlineEvals.quality.runs.title") }}
        </h4>
        <p
          class="m-0 mt-0.5 max-w-[48rem] text-[11px] leading-relaxed text-[var(--o2-text-secondary)]"
        >
          {{ t("onlineEvals.quality.runs.hint") }}
        </p>
      </div>

      <div
        class="inline-flex flex-wrap items-center gap-1 rounded-md bg-[color-mix(in_srgb,var(--color-text-secondary)_8%,transparent)] p-1"
        role="group"
        :aria-label="t('onlineEvals.quality.runs.filterLabel')"
        data-test="quality-runs-filter"
      >
        <button
          v-for="option in filterOptions"
          :key="option.id"
          type="button"
          class="inline-flex min-h-7 items-center gap-1.5 rounded px-2 py-1 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45"
          :class="
            activeFilter === option.id
              ? 'bg-[var(--o2-card-bg)] text-[var(--o2-text-primary)] shadow-sm ring-1 ring-[var(--o2-border-color)]'
              : 'text-[var(--o2-text-secondary)] hover:bg-[var(--o2-card-bg)] hover:text-[var(--o2-text-primary)]'
          "
          :disabled="option.disabled"
          :aria-pressed="activeFilter === option.id"
          :data-test="`quality-runs-filter-${option.id}`"
          @click="emit('filter-change', option.id)"
        >
          <span>{{ option.label }}</span>
          <span
            class="rounded-full bg-[color-mix(in_srgb,var(--color-text-secondary)_9%,transparent)] px-1.5 py-0.5 text-[10px] leading-none [font-variant-numeric:tabular-nums]"
          >
            {{ option.count }}
          </span>
        </button>
      </div>
    </header>

    <div
      v-if="!hasThreshold"
      class="flex items-center gap-2 border-b border-[var(--o2-border-color)] bg-[color-mix(in_srgb,var(--o2-text-muted)_5%,transparent)] px-3.5 py-2 text-[11px] text-[var(--o2-text-secondary)]"
      data-test="quality-runs-no-threshold"
    >
      <OIcon name="info" size="xs" class="shrink-0" />
      <span>{{ t("onlineEvals.quality.runs.noThresholdHint") }}</span>
    </div>

    <div
      v-if="error"
      class="flex items-center gap-2 border-b border-[var(--o2-border-color)] bg-[var(--o2-status-error-bg,rgba(239,68,68,0.08))] px-3.5 py-2 text-[11px] text-[var(--o2-status-error-text,#dc2626)]"
      data-test="quality-runs-query-error"
    >
      <OIcon name="error" size="xs" class="shrink-0" />
      <span>{{ t("onlineEvals.quality.runs.queryError") }}</span>
    </div>

    <OTable
      :data="rows"
      :columns="columns"
      row-key="id"
      pagination="server"
      sorting="none"
      :loading="isLoading"
      :fill-height="false"
      :frame="false"
      :show-global-filter="false"
      :page-size="pageSize"
      :current-page="currentPage"
      :total-count="totalCount"
      :page-size-options="[10, 20, 50]"
      :footer-title="t('onlineEvals.quality.runs.footerTitle')"
      :empty-message="emptyMessage"
      :enable-column-resize="true"
      :persist-columns="true"
      table-id="quality-config-scores-v1"
      class="quality-runs__table"
      :row-class="runRowClass"
      :get-row-status-color="runStatusColor"
      data-test="quality-runs-table"
      @row-click="openRun"
      @pagination-change="emit('pagination-change', $event)"
    >
      <template #cell-timestampMs="{ row }">
        <span
          class="whitespace-nowrap text-[11px] text-[var(--o2-text-secondary)] [font-variant-numeric:tabular-nums]"
          >{{ formatTimestamp(row.timestampMs) }}</span
        >
      </template>

      <template #cell-resultDisplay="{ row }">
        <div class="flex flex-col items-start gap-0.5 leading-tight">
          <span
            class="font-semibold [font-variant-numeric:tabular-nums]"
            :class="
              row.isUnhealthy
                ? 'text-[var(--o2-status-error-text,#dc2626)]'
                : 'text-[var(--o2-text-primary)]'
            "
          >
            {{ row.resultDisplay }}
          </span>
          <span
            v-if="row.health !== 'unclassified'"
            class="text-[10px]"
            :class="
              row.isUnhealthy
                ? 'text-[var(--o2-status-error-text,#dc2626)]'
                : 'text-[var(--o2-status-success-text,#15803d)]'
            "
          >
            {{ t(`onlineEvals.quality.runs.health.${row.health}`) }}
          </span>
        </div>
      </template>

      <template #cell-reasoning="{ row }">
        <span
          class="block max-w-full truncate text-[11px] text-[var(--o2-text-secondary)]"
          :title="reasoningFor(row)"
        >
          {{ reasoningFor(row) }}
        </span>
      </template>

      <template #cell-targetId="{ row }">
        <div class="flex min-w-0 flex-col items-start gap-0.5 leading-tight">
          <span
            class="text-[10px] font-medium uppercase tracking-wide text-[var(--o2-text-muted)]"
          >
            {{ scopeLabel(row.targetScope) }}
          </span>
          <span
            class="max-w-full truncate font-mono text-[10px] text-[var(--o2-text-primary)]"
            :title="targetIdentity(row)"
          >
            {{ shortId(targetIdentity(row)) }}
          </span>
        </div>
      </template>

      <template #cell-agentName="{ row }">
        <div class="flex min-w-0 flex-col items-start gap-0.5 leading-tight">
          <span
            class="max-w-full truncate text-[11px] text-[var(--o2-text-primary)]"
            :title="agentLabel(row)"
          >
            {{ agentLabel(row) }}
          </span>
          <span
            v-if="row.agentName && row.agentId"
            class="max-w-full truncate font-mono text-[10px] text-[var(--o2-text-muted)]"
            :title="row.agentId"
          >
            {{ shortId(row.agentId) }}
          </span>
        </div>
      </template>
    </OTable>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import OIcon from "@/lib/core/Icon/OIcon.vue";
import OTable from "@/lib/core/Table/OTable.vue";
import type { ScoreConfig } from "@/services/online-evals.service";
import type {
  QualityRunCounts,
  QualityRunFilter,
  QualityRunRow,
  QualityRunsPagination,
} from "../composables/useQualityRuns";
import { thresholdForConfig } from "../utils/scoreThreshold";

const props = defineProps<{
  config: ScoreConfig;
  rows: QualityRunRow[];
  counts: QualityRunCounts;
  activeFilter: QualityRunFilter;
  currentPage: number;
  pageSize: number;
  totalCount: number;
  isLoading: boolean;
  error: string | null;
}>();

const emit = defineEmits<{
  (event: "open-run", row: QualityRunRow): void;
  (event: "filter-change", filter: QualityRunFilter): void;
  (event: "pagination-change", pagination: QualityRunsPagination): void;
}>();

const { t } = useI18n();

const hasThreshold = computed(
  () => thresholdForConfig(props.config).unhealthyExpr != null,
);

const filterOptions = computed(() => [
  {
    id: "all" as const,
    label: t("onlineEvals.quality.runs.filters.all"),
    count: props.counts.all,
    disabled: false,
  },
  {
    id: "unhealthy" as const,
    label: t("onlineEvals.quality.runs.filters.unhealthy"),
    count: props.counts.unhealthy ?? 0,
    disabled: !hasThreshold.value,
  },
]);

const emptyMessage = computed(() =>
  props.activeFilter === "unhealthy"
    ? t("onlineEvals.quality.runs.emptyUnhealthy")
    : t("onlineEvals.quality.runs.empty"),
);

const columns = computed(() => [
  {
    id: "timestampMs",
    header: t("onlineEvals.quality.runs.columns.time"),
    accessorKey: "timestampMs",
    sortable: false,
    size: 160,
    meta: { align: "left" },
  },
  {
    id: "resultDisplay",
    header: t("onlineEvals.quality.runs.columns.result"),
    accessorKey: "resultDisplay",
    sortable: false,
    size: 135,
    meta: { align: "left" },
  },
  {
    id: "reasoning",
    header: t("onlineEvals.quality.runs.columns.reasoning"),
    accessorKey: "reasoning",
    sortable: false,
    size: 380,
    meta: { align: "left", flex: true },
  },
  {
    id: "targetId",
    header: t("onlineEvals.quality.runs.columns.target"),
    accessorKey: "targetId",
    sortable: false,
    size: 190,
    meta: { align: "left" },
  },
  {
    id: "agentName",
    header: t("onlineEvals.quality.runs.columns.agent"),
    accessorKey: "agentName",
    sortable: false,
    size: 180,
    meta: { align: "left" },
  },
]);

function runRowClass(row: QualityRunRow): string {
  return [
    "quality-run-row",
    canOpen(row) ? "quality-run-row--clickable" : "",
    row.isUnhealthy ? "quality-run-row--unhealthy" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function runStatusColor(row: QualityRunRow): string | undefined {
  return row.isUnhealthy ? "var(--o2-status-error-text, #dc2626)" : undefined;
}

function canOpen(row: QualityRunRow): boolean {
  return Boolean(row.evaluatorTraceId);
}

function openRun(row: QualityRunRow) {
  if (canOpen(row)) emit("open-run", row);
}

function formatTimestamp(timestampMs: number): string {
  if (!timestampMs) return "—";
  return new Date(timestampMs).toLocaleString();
}

function reasoningFor(row: QualityRunRow): string {
  return row.reasoning || t("onlineEvals.quality.runs.noReasoning");
}

function agentLabel(row: QualityRunRow): string {
  return (
    row.agentName || row.agentId || t("onlineEvals.quality.runs.unknownAgent")
  );
}

function scopeLabel(scope: QualityRunRow["targetScope"]): string {
  if (scope === "unknown") return t("onlineEvals.quality.runs.unknownScope");
  return t(`onlineEvals.quality.scopes.${scope}`);
}

function targetIdentity(row: QualityRunRow): string {
  if (row.targetScope === "span") return row.targetSpanId || row.targetId;
  if (row.targetScope === "trace") return row.targetTraceId || row.targetId;
  if (row.targetScope === "session") return row.targetSessionId || row.targetId;
  return row.targetId;
}

function shortId(value: string): string {
  if (!value) return "—";
  if (value.length <= 18) return value;
  return `${value.slice(0, 8)}…${value.slice(-6)}`;
}
</script>

<style scoped>
:deep(.quality-run-row--unhealthy) {
  background: linear-gradient(
    90deg,
    color-mix(
        in srgb,
        var(--o2-status-error-bg, rgba(239, 68, 68, 0.12)) 85%,
        transparent
      )
      0%,
    transparent 82%
  );
}

:deep(.quality-run-row--unhealthy > td) {
  background-color: transparent;
}

:deep(.quality-run-row--clickable) {
  cursor: pointer;
}
</style>
