"use client";

/**
 * Optional GA4 loader with a minimal analytics-consent gate.
 * Renders nothing when NEXT_PUBLIC_GA_MEASUREMENT_ID is unset or runtime-disallowed.
 * Pageviews are manual (send_page_view: false) to avoid SPA double-counting.
 *
 * Load order matters for privacy: sanitize the visible URL, inject gtag, config,
 * fire the first page_view, then restore the real query string.
 */

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  getGaMeasurementId,
  isGaDebugEnabled,
  isGaRuntimeAllowed,
  readAnalyticsConsent,
  sanitizePageForGa,
  trackGa4PageView,
  writeAnalyticsConsent,
} from "@/lib/ga4";

function GaPageviews({ ready }: { ready: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!ready) return;
    trackGa4PageView();
  }, [ready, pathname, searchParams]);

  return null;
}

function ConsentBanner({ onChoice }: { onChoice: (v: "granted" | "denied") => void }) {
  return (
    <div
      role="dialog"
      aria-label="Analytics cookies"
      className="fixed inset-x-0 bottom-0 z-[80] border-t border-ink/10 bg-page/95 p-4 shadow-lg backdrop-blur sm:p-5"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-charcoal/80">
          We use optional Google Analytics to understand which pages help visitors. No emails or
          message content are sent.{" "}
          <a href="/cookies" className="font-medium text-coral underline-offset-2 hover:underline">
            Cookie disclosure
          </a>
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            className="rounded-md border border-ink/15 bg-page px-3 py-2 text-sm font-medium text-ink hover:bg-parchment"
            onClick={() => onChoice("denied")}
          >
            Decline
          </button>
          <button
            type="button"
            className="rounded-md bg-coral-solid px-3 py-2 text-sm font-medium text-white hover:bg-coral-hover"
            onClick={() => onChoice("granted")}
          >
            Accept analytics
          </button>
        </div>
      </div>
    </div>
  );
}

function loadGtagOnce(measurementId: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.__SF_GA_READY__ && typeof window.gtag === "function") {
    return Promise.resolve();
  }

  const existing = document.querySelector<HTMLScriptElement>(
    `script[data-sf-ga4="1"][src*="${measurementId}"]`
  );
  if (existing && window.gtag) {
    window.__SF_GA_READY__ = true;
    return Promise.resolve();
  }

  const { page_path, page_location } = sanitizePageForGa();
  const restorePath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const swapped = restorePath !== page_path;
  if (swapped) {
    try {
      window.history.replaceState(window.history.state, "", page_path);
    } catch {
      /* ignore */
    }
  }

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer!.push(args);
    };
  }

  const page_title = document.title.slice(0, 120);
  window.gtag("js", new Date());
  window.gtag("set", { page_location, page_path, page_title });
  window.gtag("config", measurementId, {
    anonymize_ip: true,
    send_page_view: false,
    page_location,
    page_path,
    ...(isGaDebugEnabled() ? { debug_mode: true } : {}),
  });

  return new Promise((resolve) => {
    const finish = () => {
      window.__SF_GA_READY__ = true;
      // First page_view while history still shows the sanitized URL.
      try {
        trackGa4PageView();
      } catch {
        /* ignore */
      }
      // Restore real query string after the collect beacon can bind clean dl.
      window.setTimeout(() => {
        if (!swapped) return;
        try {
          window.history.replaceState(window.history.state, "", restorePath);
        } catch {
          /* ignore */
        }
      }, 1500);
      resolve();
    };

    if (existing) {
      finish();
      return;
    }

    const script = document.createElement("script");
    script.async = true;
    script.dataset.sfGa4 = "1";
    script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    script.onload = () => finish();
    script.onerror = () => finish(); // fail open — app must keep working
    document.head.appendChild(script);
  });
}

export function AnalyticsScripts() {
  const id = getGaMeasurementId();
  const [consent, setConsent] = useState<"granted" | "denied" | null>(null);
  const [runtimeOk, setRuntimeOk] = useState(false);
  const [gaReady, setGaReady] = useState(false);
  const loading = useRef(false);

  useEffect(() => {
    setRuntimeOk(isGaRuntimeAllowed());
    setConsent(readAnalyticsConsent());
  }, []);

  useEffect(() => {
    if (!id || !runtimeOk || consent !== "granted" || loading.current) return;
    loading.current = true;
    void loadGtagOnce(id)
      .then(() => setGaReady(true))
      .catch(() => {
        loading.current = false;
      });
  }, [id, runtimeOk, consent]);

  const onChoice = useCallback((v: "granted" | "denied") => {
    writeAnalyticsConsent(v);
    setConsent(v);
  }, []);

  if (!id || !runtimeOk) return null;

  const showBanner = consent === null;
  const loadGa = consent === "granted";

  return (
    <>
      {showBanner ? <ConsentBanner onChoice={onChoice} /> : null}
      {loadGa ? (
        <Suspense fallback={null}>
          <GaPageviews ready={gaReady} />
        </Suspense>
      ) : null}
    </>
  );
}
