"use client";

import { useEffect, useRef } from "react";
import { trackClientEvent } from "@/components/marketing/marketing-analytics";

export type ToolName =
  | "subject_line_tester"
  | "spam_word_checker"
  | "send_time_planner"
  | "email_pricing_calculator";

/**
 * Emit `tool_used` once per mount after a successful result.
 * Only the safe `tool_name` prop is sent — never user-entered text.
 * `ready` should be true only when a real result exists; `delayMs` debounces typing.
 */
export function useToolUsedOnce(toolName: ToolName, ready: boolean, delayMs = 0) {
  const sent = useRef(false);

  useEffect(() => {
    if (!ready || sent.current) return;
    const id = window.setTimeout(() => {
      if (sent.current) return;
      sent.current = true;
      trackClientEvent("tool_used", { tool_name: toolName });
    }, delayMs);
    return () => window.clearTimeout(id);
  }, [ready, toolName, delayMs]);
}
