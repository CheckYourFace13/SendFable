"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { track } from "@/lib/track";

/**
 * Fire a one-shot GA/first-party milestone when a query flag is present
 * (e.g. sender verify redirect). Deduped in track() + sessionStorage.
 */
export function GaMilestoneOnce({
  param,
  event,
  props,
}: {
  param: string;
  event: string;
  props?: Record<string, string | number | boolean>;
}) {
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get(param) !== "1") return;
    const key = `sf_ga_once_${event}`;
    try {
      if (sessionStorage.getItem(key) === "1") return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* continue */
    }
    track(event, props);
  }, [searchParams, param, event, props]);

  return null;
}
