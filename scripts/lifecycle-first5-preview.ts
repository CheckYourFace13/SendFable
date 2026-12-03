/**
 * Owner preview of the curated first 5 reactivation emails.
 * Never sends.
 *
 *   npx tsx scripts/lifecycle-first5-preview.ts
 */
import "dotenv/config";
import { buildFirstFiveOwnerPreview } from "../src/lib/lifecycle/owner-preview";
import { ensureLifecycleControl } from "../src/lib/lifecycle/control";

async function main() {
  const control = await ensureLifecycleControl();
  const rows = await buildFirstFiveOwnerPreview();

  console.log("INITIAL REACTIVATION:", control.initialReactivationPaused ? "PAUSED" : "UNPAUSED");
  console.log("APPROVED:", control.initialReactivationApproved);
  console.log("");

  for (const r of rows) {
    console.log("==================================================");
    console.log(`#${r.order}`);
    console.log(`EMAIL: ${r.email}`);
    console.log(`BUSINESS: ${r.business}`);
    console.log(`STAGE: ${r.stage}`);
    console.log(`CONTACTS: ${r.contactCount}`);
    console.log(`CAMPAIGNS: ${r.campaigns}`);
    console.log(`TEMPLATE: ${r.templateId}`);
    console.log("");
    console.log(`RECOMMENDED SUBJECT: ${r.recommendedSubject}`);
    console.log(`ALTERNATE SUBJECT 1: ${r.alternateSubjects[0]}`);
    console.log(`ALTERNATE SUBJECT 2: ${r.alternateSubjects[1]}`);
    console.log("");
    console.log("FULL BODY:");
    console.log(r.fullBody);
    console.log("");
    console.log(`PRIMARY CTA: ${r.primaryCta} → ${r.primaryCtaPath}`);
    console.log(`SECONDARY CTA: ${r.secondaryCta}`);
    console.log(`STOP CONDITION: ${r.stopCondition}`);
    console.log(`WHY: ${r.why}`);
    console.log("");
  }

  console.log("DO NOT SEND YET: CONFIRMED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
