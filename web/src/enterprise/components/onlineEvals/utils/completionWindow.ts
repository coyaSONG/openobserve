import type { EvalTargetScope } from "@/services/online-evals.service";

export interface CompletionWindowDefaults {
  idleWindowSecs: number;
  maxAgeSecs: number;
}

// LLM Observability Phase 2.6 §8 Parameter Baselines.
export const TRACE_COMPLETION_WINDOW_DEFAULTS: CompletionWindowDefaults = {
  idleWindowSecs: 30,
  maxAgeSecs: 30 * 60,
};

export const SESSION_COMPLETION_WINDOW_DEFAULTS: CompletionWindowDefaults = {
  idleWindowSecs: 30 * 60,
  maxAgeSecs: 4 * 60 * 60,
};

export function completionWindowDefaultsForScope(
  targetScope: EvalTargetScope,
): CompletionWindowDefaults | null {
  if (targetScope === "trace") return TRACE_COMPLETION_WINDOW_DEFAULTS;
  if (targetScope === "session") return SESSION_COMPLETION_WINDOW_DEFAULTS;
  return null;
}
