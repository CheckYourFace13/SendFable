"use client";

import { useEffect } from "react";
import { trackClientEvent } from "@/components/marketing/marketing-analytics";

/** Fires once per mount for first-party sms_view (no PII). */
export function SmsViewBeacon() {
  useEffect(() => {
    trackClientEvent("sms_view");
  }, []);
  return null;
}
