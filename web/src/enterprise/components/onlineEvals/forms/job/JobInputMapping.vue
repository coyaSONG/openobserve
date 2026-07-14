<template>
  <div class="flex flex-col gap-[10px]">
    <div class="flex flex-col gap-0.5">
      <span class="text-xs font-semibold text-text-primary">{{
        t("onlineEvals.job.inputMapping.title")
      }}</span>
      <span class="text-[11.5px] text-text-secondary">{{
        t(`onlineEvals.job.inputMapping.hint.${targetScope}`)
      }}</span>
    </div>
    <section
      v-if="systemProvidedVariables.length"
      class="flex flex-col gap-2.5"
      data-test="job-input-mapping-system-variables"
    >
      <div class="flex flex-col gap-1">
        <div class="flex flex-wrap items-center gap-2">
          <strong class="text-xs font-semibold text-text-primary">
            {{
              t("onlineEvals.job.inputMapping.systemProvided.title", {
                scope: targetScopeName,
              })
            }}
          </strong>
          <OTag variant="primary-soft" size="xs">
            {{
              t(
                "onlineEvals.job.inputMapping.systemProvided.viewComponentBadge",
              )
            }}
          </OTag>
        </div>
        <span class="text-[11.5px] leading-[1.45] text-text-secondary">
          {{ t("onlineEvals.job.inputMapping.systemProvided.description") }}
        </span>
      </div>

      <div class="overflow-hidden rounded-md border border-border-default">
        <OTable
          data-test="job-input-mapping-system-variables-table"
          :data="systemProvidedVariables"
          :columns="systemProvidedColumns"
          row-key="name"
          pagination="none"
          sorting="none"
          selection="none"
          :show-global-filter="false"
          :default-columns="false"
          :fill-height="false"
          :frame="false"
          :sticky-header="false"
          dense
          wrap
        >
          <template #cell-variable="{ row }">
            <code
              class="w-fit max-w-full rounded bg-[color-mix(in_srgb,var(--color-text-secondary)_10%,transparent)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-text-primary"
              :data-test="`job-input-mapping-system-variable-${row.name}`"
              >{{ formatTemplateVariable(row.name) }}</code
            >
          </template>

          <template #cell-source="{ row }">
            <div class="flex flex-wrap items-center gap-1">
              <OTag variant="primary-soft" size="xs">
                {{ t("onlineEvals.job.inputMapping.systemProvided.badge") }}
              </OTag>
              <OTag
                v-if="row.name === 'spans'"
                variant="warning-soft"
                size="xs"
              >
                {{
                  t(
                    "onlineEvals.job.inputMapping.systemProvided.selectorRequired",
                  )
                }}
              </OTag>
            </div>
          </template>
        </OTable>
      </div>
    </section>
    <div
      v-if="selectedScorers.length === 0"
      class="py-2.5 px-3 border border-dashed border-dialog-header-border rounded-md text-text-secondary text-xs text-center"
    >
      {{ t("onlineEvals.job.inputMapping.selectScorers") }}
    </div>
    <template v-else>
      <article
        v-for="scorer in selectedScorers"
        :key="entityId(scorer)"
        class="border border-dialog-header-border rounded-md bg-card-bg overflow-hidden"
      >
        <div
          class="flex items-center justify-between gap-3 py-2.5 px-3 border-b border-dialog-header-border"
        >
          <div class="flex flex-col gap-px min-w-0">
            <strong
              class="text-[13px] font-semibold text-text-primary truncate"
              >{{ scorer.name }}</strong
            >
            <small class="text-[11px] text-text-secondary">{{
              t("onlineEvals.job.scorerPicker.meta", {
                type: scorerTypeOf(scorer).replace("_", " "),
                version: scorer.version,
              })
            }}</small>
          </div>
          <span class="shrink-0 text-[11px] font-semibold text-text-secondary">
            {{
              t("onlineEvals.job.inputMapping.variableCount", {
                count: variablesFor(scorer).length,
              })
            }}
          </span>
        </div>
        <div
          v-if="variablesFor(scorer).length"
          class="grid gap-1.5 py-2.5 px-3"
        >
          <div
            v-for="variable in variablesFor(scorer)"
            :key="`${entityId(scorer)}-${variable}`"
            class="grid grid-cols-[minmax(130px,0.35fr)_minmax(0,1fr)] items-start gap-2.5"
          >
            <code
              class="mt-0.5 overflow-hidden py-1.25 px-2 rounded bg-[color-mix(in_srgb,var(--color-text-secondary)_10%,transparent)] text-text-primary font-semibold text-[11px] font-mono truncate"
              >{{ formatTemplateVariable(variable) }}</code
            >
            <div
              v-if="isSystemProvided(variable)"
              class="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1 px-1 py-1.5"
              :data-test="`job-input-mapping-system-provided-${entityId(scorer)}-${variable}`"
            >
              <OTag variant="primary-soft" size="xs">
                {{ t("onlineEvals.job.inputMapping.systemProvided.badge") }}
              </OTag>
              <OTag
                v-if="variable === 'spans'"
                variant="warning-soft"
                size="xs"
              >
                {{
                  t(
                    "onlineEvals.job.inputMapping.systemProvided.selectorRequired",
                  )
                }}
              </OTag>
              <span class="text-[11px] leading-[1.4] text-text-secondary">
                {{ systemProvidedDescription(variable) }}
              </span>
            </div>
            <input
              v-else
              class="w-full h-7 py-0 px-2.5 border border-input-border rounded bg-input-bg text-input-text font-normal text-xs font-mono outline-none transition-colors duration-120 focus:border-[var(--color-primary-600,#3F7994)]"
              :value="inputMappings[entityId(scorer)]?.[variable] || ''"
              :placeholder="defaultJobMappingValue(variable)"
              :data-test="`job-input-mapping-input-${entityId(scorer)}-${variable}`"
              @input="
                updateMapping(
                  entityId(scorer),
                  variable,
                  ($event.target as HTMLInputElement).value,
                )
              "
            />
          </div>
        </div>
        <div
          v-else
          class="py-2.5 px-3 border border-dashed border-dialog-header-border rounded-md text-text-secondary text-xs text-center"
        >
          {{ t("onlineEvals.job.inputMapping.noVariables") }}
        </div>
      </article>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import OTag from "@/lib/core/Badge/OTag.vue";
import OTable from "@/lib/core/Table/OTable.vue";
import type { OTableColumnDef } from "@/lib/core/Table/OTable.types";
import type { EvalTargetScope, Scorer } from "@/services/online-evals.service";
import { entityId, scorerTypeOf } from "../../utils/evalEntity";
import { formatTemplateVariable } from "../../utils/evalFormat";
import {
  defaultJobMappingValue,
  jobMappingVariablesForScorer,
} from "../../utils/jobMappings";
import {
  isSystemProvidedVariable,
  systemProvidedVariablesForScope,
  type SystemProvidedVariable,
} from "../../utils/systemProvidedVariables";

const props = defineProps<{
  targetScope: EvalTargetScope;
  selectedScorers: Scorer[];
  inputMappings: Record<string, Record<string, string>>;
}>();

const emit = defineEmits<{
  (
    e: "update:inputMappings",
    value: Record<string, Record<string, string>>,
  ): void;
}>();

const { t } = useI18n();
const targetScopeName = computed(() =>
  t(`onlineEvals.job.targetScopes.${props.targetScope}`),
);
const systemProvidedVariables = computed(() =>
  systemProvidedVariablesForScope(props.targetScope),
);
const systemProvidedColumns = computed<
  OTableColumnDef<SystemProvidedVariable>[]
>(() => [
  {
    id: "variable",
    header: t("onlineEvals.job.inputMapping.systemProvided.columns.variable"),
    accessorKey: "name",
    size: 170,
    minSize: 145,
    meta: { align: "left", isName: true },
  },
  {
    id: "source",
    header: t("onlineEvals.job.inputMapping.systemProvided.columns.source"),
    accessorFn: () => "systemProvided",
    size: 200,
    minSize: 175,
    meta: { align: "left" },
  },
  {
    id: "description",
    header: t(
      "onlineEvals.job.inputMapping.systemProvided.columns.description",
    ),
    accessorFn: (row) =>
      t(
        `onlineEvals.job.inputMapping.systemProvided.variables.${row.name}.${props.targetScope}`,
      ),
    size: 360,
    minSize: 240,
    meta: { align: "left", autoWidth: true },
  },
]);

function isSystemProvided(variable: string) {
  return isSystemProvidedVariable(props.targetScope, variable);
}

function systemProvidedDescription(variable: string) {
  return t(
    `onlineEvals.job.inputMapping.systemProvided.variables.${variable}.${props.targetScope}`,
  );
}

function variablesFor(scorer: Scorer) {
  return jobMappingVariablesForScorer(
    scorer,
    props.inputMappings[entityId(scorer)],
  );
}

function updateMapping(scorerId: string, variable: string, value: string) {
  emit("update:inputMappings", {
    ...props.inputMappings,
    [scorerId]: {
      ...(props.inputMappings[scorerId] || {}),
      [variable]: value,
    },
  });
}
</script>
