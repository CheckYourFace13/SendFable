import { test, expect } from "@playwright/test";

/**
 * Lifecycle unsubscribe endpoint — no real-user email sends.
 */
test.describe("lifecycle unsubscribe", () => {
  test("rejects invalid token", async ({ request }) => {
    const res = await request.get("/api/lifecycle/unsubscribe?token=not-valid");
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.ok).toBe(false);
  });
});
