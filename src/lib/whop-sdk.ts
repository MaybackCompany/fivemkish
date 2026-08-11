import { Whop } from "@whop/sdk";

// Server-side Whop client. The webhook key must be base64-encoded (Whop follows
// the Standard Webhooks spec and the SDK expects the encoded form). Used by the
// webhook route to verify + unwrap incoming events.
let whopInstance: Whop | null = null;

export function getWhopSdk(): Whop {
  if (whopInstance) return whopInstance;

  const apiKey = process.env.WHOP_API_KEY;
  const webhookSecret = process.env.WHOP_WEBHOOK_SECRET;
  if (!apiKey || !webhookSecret) {
    throw new Error("WHOP_API_KEY and WHOP_WEBHOOK_SECRET must be configured");
  }

  whopInstance = new Whop({
    apiKey,
    webhookKey: Buffer.from(webhookSecret, "utf8").toString("base64"),
  });
  return whopInstance;
}

