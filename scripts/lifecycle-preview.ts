/**
 * Owner preview of real-user roster + initial reactivation queue.
 * Never sends email.
 *
 *   npx tsx scripts/lifecycle-preview.ts
 */
import "dotenv/config";
import {
  buildInitialReactivationPreview,
} from "../src/lib/lifecycle/tick";
import { summarizeRoster } from "../src/lib/lifecycle/roster";

async function main() {
  const preview = await buildInitialReactivationPreview();
  const summary = summarizeRoster(preview.roster);

  console.log("=== REAL EXTERNAL ROSTER ===");
  console.log(`count=${preview.roster.length}`);
  let i = 1;
  for (const u of preview.roster) {
    console.log(
      [
        `#${i}`,
        u.email,
        u.workspaceName,
        `stage=${u.stage}`,
        `sender=${u.senderVerified ? "Y" : "N"}`,
        `contacts=${u.contacts}`,
        `camps=${u.campaignsSent}`,
        `lastActive=${u.lastActivityAt.toISOString().slice(0, 10)}`,
        `daysIdle=${u.daysSinceActivity}`,
        `next=${u.recommendedAction}`,
      ].join(" | ")
    );
    i += 1;
  }

  console.log("\n=== STAGE COUNTS ===");
  console.log(JSON.stringify(summary.stageCounts, null, 2));

  console.log("\n=== INITIAL REACTIVATION PREVIEW (DO NOT SEND) ===");
  console.log(`eligible=${preview.eligibleCount} skipped=${preview.skippedCount}`);
  for (const row of preview.rows) {
    console.log(
      `${row.business} <${row.email}> | ${row.stage} | would=${row.emailWeWouldSend} | why=${row.why} | cta=${row.cta}`
    );
  }

  console.log("\n=== FIRST 5 PROPOSED ===");
  for (const f of preview.firstFive) {
    console.log(
      `${f.business} <${f.email}> | ${f.stage} | ${f.subject} | CTA=${f.cta} | ${f.reason}`
    );
  }

  console.log("\nDO NOT SEND YET: CONFIRMED (initial reactivation paused)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
