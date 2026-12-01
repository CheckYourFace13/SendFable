"use client";

/**
 * Optional GA4 loader with a minimal analytics-consent gate.
 * Renders nothing when NEXT_PUBLIC_GA_MEASUREMENT_ID is unset or runtime-disallowed.
 * Pageviews are manual (send_page_view: false) to avoid SPA double-counting.
 */

import { Suspense, useCallback, useEffect, useState } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import {
  getGaMeasurementId,
  isGaDebugEnabled,
  isGaRuntimeAllowed,
  readAnalyticsConsent,
  trackGa4PageView,
  writeAnalyticsConsent,
} from "@/lib/ga4";

function GaPageviews() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    // Wait until gtag config has run.
    const start = Date.now();
    const t = window.setInterval(() => {
      if (window.__SF_GA_READY__ && typeof window.gtag === "function") {
        window.clearInterval(t);
        setArmed(true);
      } else if (Date.now() - start > 8000) {
        window.clearInterval(t);
      }
    }, 50);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!armed) return;
    trackGa4PageView();
  }, [armed, pathname, searchParams]);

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

export function AnalyticsScripts() {
  const id = getGaMeasurementId();
  const [consent, setConsent] = useState<"granted" | "denied" | null>(null);
  const [runtimeOk, setRuntimeOk] = useState(false);

  useEffect(() => {
    setRuntimeOk(isGaRuntimeAllowed());
    setConsent(readAnalyticsConsent());
  }, []);

  const onChoice = useCallback((v: "granted" | "denied") => {
    writeAnalyticsConsent(v);
    setConsent(v);
  }, []);

  if (!id || !runtimeOk) return null;

  const showBanner = consent === null;
  const loadGa = consent === "granted";
  const debug = isGaDebugEnabled();

  return (
    <>
      {showBanner ? <ConsentBanner onChoice={onChoice} /> : null}
      {loadGa ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${id}`}
            strategy="afterInteractive"
          />
          <Script id="sf-ga4" strategy="afterInteractive">{`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            window.gtag = gtag;
            gtag('js', new Date());
            // Initial config only — page_location is set per-route by trackGa4PageView
            // so sensitive query params never become the default document location (dl).
            gtag('config', '${id}', {
              anonymize_ip: true,
              send_page_view: false${debug ? ",\n              debug_mode: true" : ""}
            });
            window.__SF_GA_READY__ = true;
          `}</Script>
          <Suspense fallback={null}>
            <GaPageviews />
          </Suspense>
        </>
      ) : null}
    </>
  );
}
