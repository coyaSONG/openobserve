import { describe, expect, it } from "vitest";
import {
  completionWindowDefaultsForScope,
  SESSION_COMPLETION_WINDOW_DEFAULTS,
  TRACE_COMPLETION_WINDOW_DEFAULTS,
} from "./completionWindow";

describe("completionWindowDefaultsForScope", () => {
  it("uses the documented 30-second / 30-minute trace window", () => {
    expect(completionWindowDefaultsForScope("trace")).toEqual({
      idleWindowSecs: 30,
      maxAgeSecs: 1800,
    });
    expect(TRACE_COMPLETION_WINDOW_DEFAULTS).toEqual({
      idleWindowSecs: 30,
      maxAgeSecs: 1800,
    });
  });

  it("uses the documented 30-minute / 4-hour session window", () => {
    expect(completionWindowDefaultsForScope("session")).toEqual({
      idleWindowSecs: 1800,
      maxAgeSecs: 14400,
    });
    expect(SESSION_COMPLETION_WINDOW_DEFAULTS).toEqual({
      idleWindowSecs: 1800,
      maxAgeSecs: 14400,
    });
  });

  it("does not define a completion window for span scope", () => {
    expect(completionWindowDefaultsForScope("span")).toBeNull();
  });
});
