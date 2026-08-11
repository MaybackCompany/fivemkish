import "dotenv/config";
import { Resend } from "resend";

// Live Resend smoke test. Run: pnpm tsx scripts/test-resend.ts [to@address]
// Reads credentials and the optional recipient from environment configuration.

const FROM = "FiveM Coach by Quasar <hello@quasaruniversity.com>";
const to = process.argv[2] ?? process.env.TEST_EMAIL_TO;
const key = process.env.RESEND_API_KEY;

if (!key) {
  console.error("ERROR: RESEND_API_KEY is not configured");
  process.exit(1);
}
if (!to) {
  console.error("ERROR: pass a recipient address or set TEST_EMAIL_TO");
  process.exit(1);
}

const resend = new Resend(key);

async function main() {
  const { data, error } = await resend.emails.send({
    from: FROM,
    to,
    subject: "Resend test — FiveM Coach by Quasar",
    html: "<p>Resend is wired up correctly. This is a live test send from the Checkup funnel pipeline.</p>",
  });
  if (error) {
    console.error("SEND_FAILED", JSON.stringify(error));
    process.exit(1);
  }
  console.log("SEND_OK", JSON.stringify(data));
}

main().catch((error: unknown) => {
  console.error("ERROR", error instanceof Error ? error.message : error);
  process.exit(1);
});

