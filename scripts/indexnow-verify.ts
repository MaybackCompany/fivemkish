// IndexNow configuration + key-file verifier. Safe: performs no submissions.
//
// Usage:
//   pnpm indexnow:verify                       # verify config + live key file
//   pnpm indexnow:verify -- https://fivemcoach.com/en/blog/some-post
//                                              # also check a URL belongs to the host
//
// Exit code 1 on any failed check so it can gate CI.

import {
  INDEXNOW_HOST,
  INDEXNOW_KEY,
  SITE_ORIGIN,
  canonicalizeUrl,
  keyLocation,
} from "../src/lib/indexnow";

let failures = 0;
function check(label: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}
/** Advisory: printed but never fails the run. */
function note(label: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "WARN"}  ${label}${detail ? ` — ${detail}` : ""}`);
}

async function main(): Promise<void> {
  console.log(`IndexNow verification for ${SITE_ORIGIN}\n`);

  check("INDEXNOW_KEY is set", INDEXNOW_KEY.length >= 8, `${INDEXNOW_KEY.length} chars`);
  note(
    "INDEXNOW_KEY sourced from env",
    Boolean(process.env.INDEXNOW_KEY?.trim()),
    process.env.INDEXNOW_KEY?.trim() ? "env" : "using built-in fallback (set INDEXNOW_KEY to be explicit)",
  );
  check("canonical host is non-www", !INDEXNOW_HOST.startsWith("www."), INDEXNOW_HOST);
  check("keyLocation is https + canonical host", keyLocation() === `https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`, keyLocation());

  // Fetch the live key file and compare its contents to the configured key.
  try {
    const res = await fetch(keyLocation(), { redirect: "manual" });
    check("key file returns 200", res.status === 200, `HTTP ${res.status}`);
    const ct = res.headers.get("content-type") ?? "";
    check("key file is text (not HTML)", !ct.includes("text/html"), ct || "no content-type");
    const bodyText = (await res.text()).trim();
    check("key file content matches INDEXNOW_KEY", bodyText === INDEXNOW_KEY, bodyText.slice(0, 12) + "...");
    check("key file has no quotes/markup", !/[<>"]/.test(bodyText), "clean");
  } catch (err) {
    check("key file reachable", false, err instanceof Error ? err.message : String(err));
  }

  // Optional: validate a supplied URL belongs to the host and survives canonicalization.
  const url = process.argv.slice(2).find((a) => !a.startsWith("--"));
  if (url) {
    const canon = canonicalizeUrl(url);
    check(`sample URL is submittable (${url})`, canon !== null, canon ?? "rejected");
  }

  console.log(`\n${failures === 0 ? "All checks passed." : `${failures} check(s) failed.`}`);
  // Set exitCode (not process.exit) so pending timers/sockets drain cleanly —
  // an abrupt exit while handles are open crashes libuv on Windows.
  if (failures > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error("[indexnow] verify fatal:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});

