import { randomBytes } from "node:crypto";

let voucherSeqCounter = 0;

export function generateVoucherNo(prefix: string, tenantId: string): string {
  const orgPart =
    tenantId
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 8)
      .toUpperCase() || "ORG";
  const ts36 = Date.now().toString(36).toUpperCase();
  voucherSeqCounter = (voucherSeqCounter + 1) % 1679616; // 36^4
  const seq36 = voucherSeqCounter.toString(36).toUpperCase().padStart(4, "0");
  const randHex = randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${orgPart}-${ts36}-${seq36}-${randHex}`;
}
