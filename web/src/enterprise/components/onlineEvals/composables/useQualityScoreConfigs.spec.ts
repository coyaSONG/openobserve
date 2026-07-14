import { describe, expect, it } from "vitest";
import type { ScoreConfig } from "@/services/online-evals.service";
import {
  buildQualityConfigAggSql,
  configHealthStatus,
} from "./useQualityScoreConfigs";

describe("buildQualityConfigAggSql", () => {
  it("aggregates every quality scope and numeric threshold health", () => {
    const config: ScoreConfig = {
      id: "version-1",
      entityId: "answer-quality",
      name: "Answer quality",
      version: 1,
      dataType: "numeric",
      healthyThreshold: { direction: "gte", value: 0.8 },
    };

    const sql = buildQualityConfigAggSql([config], "agent_id = 'agent-1'");

    expect(sql).toContain("_target_scope = 'span'");
    expect(sql).toContain("_target_scope = 'trace'");
    expect(sql).toContain("_target_scope = 'session'");
    expect(sql).toContain("COUNT(value_numeric) AS numeric_values");
    expect(sql).toContain("value_numeric < 0.8");
    expect(sql).toContain("AS unhealthy_scores");
    expect(sql).toContain("agent_id = 'agent-1'");
  });

  it("applies categorical and boolean thresholds to the shared unhealthy count", () => {
    const configs: ScoreConfig[] = [
      {
        id: "category-v1",
        entityId: "instruction-following",
        name: "Instruction following",
        version: 1,
        dataType: "categorical",
        healthyThreshold: { healthy_categories: ["high"] },
      },
      {
        id: "boolean-v1",
        entityId: "output-format",
        name: "Output format",
        version: 1,
        dataType: "boolean",
        healthyThreshold: { healthy_value: true },
      },
    ];

    const sql = buildQualityConfigAggSql(configs, null);

    expect(sql).toContain("value_categorical NOT IN ('high')");
    expect(sql).toContain("value_boolean = false");
  });
});

describe("configHealthStatus", () => {
  it.each([
    [0, null, false, "noData", 3],
    [8, null, false, "noThreshold", 2],
    [8, 0, true, "healthy", 1],
    [8, 1, true, "unhealthy", 0],
  ] as const)(
    "maps total=%s unhealthy=%s threshold=%s to %s",
    (total, unhealthy, hasThreshold, status, priority) => {
      expect(configHealthStatus(total, unhealthy, hasThreshold)).toEqual({
        status,
        priority,
      });
    },
  );
});
