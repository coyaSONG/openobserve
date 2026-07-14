// @vitest-environment jsdom

import { mount } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import { describe, expect, it } from "vitest";
import en from "@/locales/languages/en.json";
import type { EvalTargetScope, Scorer } from "@/services/online-evals.service";
import JobInputMapping from "./JobInputMapping.vue";

const scorer = {
  id: "scorer-1",
  entity_id: "scorer-1",
  name: "Trajectory quality",
  version: 1,
  template:
    "Review {{ input }}, {{ output }}, {{ statistics }}, {{ spans }}, {{ steps }}, and {{ custom }}.",
  variables: ["input", "output", "statistics", "spans", "steps", "custom"],
} as Scorer;

function mountMapping(targetScope: EvalTargetScope) {
  const i18n = createI18n({
    legacy: false,
    locale: "en",
    messages: { en },
  });

  return mount(JobInputMapping, {
    props: {
      targetScope,
      selectedScorers: [scorer],
      inputMappings: {
        "scorer-1": {
          input: "{{custom_input}}",
          output: "{{custom_output}}",
          statistics: "{{custom_statistics}}",
          spans: "{{custom_spans}}",
          steps: "{{custom_steps}}",
          custom: "{{custom_field}}",
        },
      },
    },
    global: { plugins: [i18n] },
  });
}

describe("JobInputMapping", () => {
  it("marks the complete bounded view as system provided for trace jobs", () => {
    const wrapper = mountMapping("trace");

    expect(
      wrapper.find('[data-test="job-input-mapping-system-variables"]').exists(),
    ).toBe(true);
    const systemVariablesTable = wrapper.find(
      '[data-test="job-input-mapping-system-variables-table"]',
    );
    expect(systemVariablesTable.exists()).toBe(true);
    expect(systemVariablesTable.text()).toContain("Prompt variable");
    expect(systemVariablesTable.text()).toContain("Source");
    expect(systemVariablesTable.text()).toContain("Value supplied");
    expect(systemVariablesTable.text()).toContain("Span Selector required");
    for (const variable of [
      "input",
      "output",
      "statistics",
      "spans",
      "steps",
    ]) {
      expect(
        wrapper
          .find(
            `[data-test="job-input-mapping-system-provided-scorer-1-${variable}"]`,
          )
          .text(),
      ).toContain("System provided");
    }
    expect(
      wrapper
        .find('[data-test="job-input-mapping-input-scorer-1-custom"]')
        .exists(),
    ).toBe(true);
  });

  it("only marks statistics and steps as system provided for session jobs", () => {
    const wrapper = mountMapping("session");

    for (const variable of ["statistics", "steps"]) {
      expect(
        wrapper
          .find(
            `[data-test="job-input-mapping-system-provided-scorer-1-${variable}"]`,
          )
          .text(),
      ).toContain("System provided");
    }
    for (const variable of ["input", "output", "spans", "custom"]) {
      expect(
        wrapper
          .find(`[data-test="job-input-mapping-input-scorer-1-${variable}"]`)
          .exists(),
      ).toBe(true);
    }
  });

  it("keeps all scorer variables editable for span jobs", () => {
    const wrapper = mountMapping("span");

    expect(
      wrapper.find('[data-test="job-input-mapping-system-variables"]').exists(),
    ).toBe(false);
    expect(
      wrapper
        .find('[data-test="job-input-mapping-input-scorer-1-statistics"]')
        .exists(),
    ).toBe(true);
    expect(
      wrapper
        .find('[data-test="job-input-mapping-input-scorer-1-steps"]')
        .exists(),
    ).toBe(true);
    expect(
      wrapper
        .find('[data-test="job-input-mapping-input-scorer-1-spans"]')
        .exists(),
    ).toBe(true);
  });
});
