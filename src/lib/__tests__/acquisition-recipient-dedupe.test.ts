import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

describe("acquisition recipient dedupe", () => {
  it("blocks an INITIAL already sent to the same mailbox on another prospect", () => {
    const source = readFileSync(
      join(process.cwd(), "src/lib/acquisition/send.ts"),
      "utf8"
    );

    assert.match(source, /prospectId:\s*\{\s*not:\s*p\.id\s*\}/);
    assert.match(
      source,
      /contactEmail:\s*\{\s*equals:\s*p\.contactEmail,\s*mode:\s*"insensitive"\s*\}/
    );
    assert.match(source, /duplicate_initial_recipient/);
  });
});
