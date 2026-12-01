"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { safeCallbackPath } from "@/lib/safe-redirect";
import {
  parsePlanCheckoutIntent,
  publicPlanCtaHref,
} from "@/lib/plan-checkout-intent";
import {
  parseMigrateFrom,
  postAuthPathForMigrateFrom,
  signupWithMigrateFrom,
} from "@/lib/migrate-from-intent";

const cardClass =
  "border-ink/10 bg-page/95 shadow-sm shadow-ink/5";
const ctaClass = "bg-coral-solid text-white hover:bg-coral-hover";


function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const migrateFrom = parseMigrateFrom(params.get("from"));
  const callbackUrl = safeCallbackPath(
    params.get("callbackUrl") ||
      (migrateFrom ? postAuthPathForMigrateFrom(migrateFrom) : null)
  );
  const planIntent = parsePlanCheckoutIntent(params);
  const signupHref = planIntent
    ? publicPlanCtaHref(planIntent.plan, planIntent.interval === "year", planIntent.code)
    : migrateFrom
      ? signupWithMigrateFrom(migrateFrom)
      : "/signup";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [magicSent, setMagicSent] = useState(false);

  useEffect(() => {
    if (params.get("verified") === "1") {
      toast.success("Email verified! You can sign in now.");
    }
    if (params.get("error") === "invalid-token") {
      toast.error("That link is invalid or has expired.");
    }
  }, [params]);

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await signIn("credentials", { email, password, redirect: false });
    if (res?.error) {
      setLoading(false);
      toast.error("Invalid email or password.");
      return;
    }
    try {
      const { track } = await import("@/lib/track");
      track("login", { method: "password" });
    } catch {
      /* fail open */
    }
    let next = callbackUrl;
    let tryToken = params.get("try")?.trim() || "";
    if (!tryToken) {
      try {
        tryToken = localStorage.getItem("sf_try_signup")?.trim() || "";
      } catch {
        tryToken = "";
      }
    }
    if (tryToken) {
      const claimed = await fetch("/api/try/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tryToken }),
      });
      const data = await claimed.json().catch(() => null);
      try {
        localStorage.removeItem("sf_try_signup");
      } catch {
        /* ignore */
      }
      if (claimed.ok && typeof data?.formId === "string" && data.formId) {
        const platform = typeof data.platform === "string" ? data.platform : "wordpress";
        next = `/forms/${data.formId}?live=1&platform=${encodeURIComponent(platform)}`;
      }
    }
    setLoading(false);
    router.push(next);
    router.refresh();
  }

  async function handleMagic(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await signIn("email", { email, redirect: false, callbackUrl });
    setLoading(false);
    if (res?.error) {
      toast.error("Couldn't send the sign-in link. Try again.");
      return;
    }
    setMagicSent(true);
  }

  if (magicSent) {
    return (
      <Card className={cardClass}>
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-coral/15">
            <Mail className="h-6 w-6 text-coral" />
          </div>
          <CardTitle className="text-ink">Check your inbox</CardTitle>
          <CardDescription>
            We sent a magic sign-in link to <strong>{email}</strong>. It expires in 24 hours.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center text-sm text-ink/60">
          Wrong address?{" "}
          <button className="text-coral underline underline-offset-2" onClick={() => setMagicSent(false)}>
            Try again
          </button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cardClass}>
      <CardHeader>
        <CardTitle className="text-ink">Welcome back</CardTitle>
        <CardDescription>Sign in to your SendFable account.</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="password">
          <TabsList className="mb-4 grid w-full grid-cols-2 bg-parchment">
            <TabsTrigger value="password">Password</TabsTrigger>
            <TabsTrigger value="magic">Magic link</TabsTrigger>
          </TabsList>
          <TabsContent value="password">
            <form onSubmit={handlePassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" required autoComplete="email"
                  value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" required autoComplete="current-password"
                  value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
              </div>
              <Button type="submit" className={cn("w-full", ctaClass)} loading={loading}>
                Sign in
              </Button>
              <p className="text-center text-xs text-ink/70">
                Forgot your password? Use the <strong>Magic link</strong> tab — we&apos;ll email you
                a secure sign-in link instead.
              </p>
            </form>
          </TabsContent>
          <TabsContent value="magic">
            <form onSubmit={handleMagic} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="magic-email">Email</Label>
                <Input id="magic-email" type="email" required autoComplete="email"
                  value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
              </div>
              <Button type="submit" className={cn("w-full", ctaClass)} loading={loading}>
                Email me a sign-in link
              </Button>
              <p className="text-center text-xs text-ink/70">
                No password needed — works with any email address.
              </p>
            </form>
          </TabsContent>
        </Tabs>
        <p className="mt-6 text-center text-sm text-ink/60">
          New to SendFable?{" "}
          <Link href={signupHref} className="font-medium text-coral hover:underline">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-ink/10 bg-page/95 p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-ink">Welcome back</h1>
          <p className="mt-1 text-sm text-ink/70">Loading sign-in…</p>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
