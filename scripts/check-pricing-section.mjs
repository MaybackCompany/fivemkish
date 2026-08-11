// Pricing-section regression probe. Run from project root against a dev server:
//   PORT=3005 pnpm dev &  BASE=http://localhost:3005 node scripts/check-pricing-section.mjs
//
// Repointed 2026-07-25 to the decluttered section. What changed and why:
//   - Billing cadence moved OUT of the cards into one section-level toggle, so
//     pickBilling no longer takes a card. The "all cards move together" checks
//     stay: they are now a regression guard on the shared-state fix.
//   - Currency moved from .bill-row--cur to .pp-control--cur.
//   - Enterprise keeps its own in-card .pp-config__opt package picker.
//   - Deleted with the elements they asserted on: the hand-drawn goal arrow
//     (.goal-annot), the per-card "Best if ..." line (.pp-card__bestif), and the
//     whole team-seats block (.pp-team__toggle / __note / __opt, seats=N in the
//     CTA href). Seats are now bought in checkout, which has its own coverage.
import { chromium } from "@playwright/test";

const BASE = process.env.BASE ?? "http://localhost:3005";
const SHOTS = process.env.SHOTS ?? "pricing-verify";
const results = [];
const ok = (name, pass, detail = "") => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  :: " + detail : ""}`);
};

const CARD = (name) => `article.pp-card:has(h3:text-is("${name}"))`;
// Section-level control groups, keyed off their aria-labelledby so the goal and
// cadence toggles stay distinguishable (both use the .cur-pill--goal skin).
const BILLING = '[aria-labelledby="billing-label"]';
const GOAL = '[aria-labelledby="goal-label"]';
const CURRENCY = ".pp-control--cur";

async function billedLine(page, card) {
  return (await page.locator(`${CARD(card)} .pp-card__billed`).innerText()).replace(/\s+/g, " ").trim();
}
async function priceText(page, card) {
  return (await page.locator(`${CARD(card)} .slot .sr-only`).first().innerText()).trim();
}
async function chipText(page, card) {
  const chip = page.locator(`${CARD(card)} .pp-save-chip`);
  return (await chip.count()) ? (await chip.first().innerText()).trim() : null;
}
// Center-scroll before clicking: the fixed pill nav and (without pre-consent)
// the cookie dialog otherwise intercept clicks near the viewport edges.
async function click(loc) {
  await loc.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await loc.click();
}
async function pickBilling(page, label) {
  await click(page.locator(`${BILLING} .cur-pill:text-is("${label}")`));
  await page.waitForTimeout(120);
}
async function pickCurrency(page, code) {
  await click(page.locator(`${CURRENCY} .cur-pill:has-text("${code}")`));
  await page.waitForTimeout(250);
}

const browser = await chromium.launch();
async function newPage(opts = {}) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 1000 }, ...opts });
  // Pre-consent so the cookie dialog never overlays the section under test.
  await p.addInitScript(() => window.localStorage.setItem("cookie_consent", "rejected"));
  return p;
}
try {
  const page = await newPage();
  await page.goto(`${BASE}/en/pricing`, { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForSelector(".pp-grid article.pp-card", { timeout: 30000 });

  await pickCurrency(page, "EUR");

  // ---------- 1. one cadence control drives every card ----------
  ok("exactly one cadence control on the page", (await page.locator(`${BILLING}`).count()) === 1);
  ok("no cadence control inside any card", (await page.locator("article.pp-card .pp-config__opt:text-is('Monthly')").count()) === 0);
  // default = yearly
  ok("default yearly billed line (Builder)", (await billedLine(page, "Builder")).includes("Billed annually"));
  ok("default yearly chip has Save % (Elite)", /^Save \d+%$/i.test((await chipText(page, "Elite")) ?? ""), String(await chipText(page, "Elite")));

  await pickBilling(page, "Monthly");
  const bBuilder = await billedLine(page, "Builder");
  const bElite = await billedLine(page, "Elite");
  ok("monthly syncs across cards", bBuilder.includes("Pause or cancel anytime") && bElite.includes("Pause or cancel anytime"), `${bBuilder} | ${bElite}`);
  ok("no Save chip on monthly (Builder)", (await chipText(page, "Builder")) === null);
  ok("no Save chip on monthly (Elite)", (await chipText(page, "Elite")) === null);
  ok("no strike on monthly (Elite)", (await page.locator(`${CARD("Elite")} .pp-card__strike`).count()) === 0);

  // full transition matrix, now driven by the single toggle
  for (const to of ["Yearly", "Monthly", "Lifetime", "Yearly", "Lifetime", "Monthly"]) {
    await pickBilling(page, to);
    const chips = { Builder: await chipText(page, "Builder"), Elite: await chipText(page, "Elite") };
    const lines = { Builder: await billedLine(page, "Builder"), Elite: await billedLine(page, "Elite") };
    let pass = true;
    for (const c of ["Builder", "Elite"]) {
      if (to === "Monthly") pass &&= lines[c].includes("Pause or cancel anytime") && chips[c] === null;
      if (to === "Yearly") pass &&= lines[c].includes("Billed annually") && /^Save \d+%$/i.test(chips[c] ?? "");
      if (to === "Lifetime") pass &&= lines[c].includes("Pay once") && /^Pays for itself in \d+ months$/i.test(chips[c] ?? "");
    }
    ok(`switch to ${to} clean on both cards`, pass, JSON.stringify({ chips, lines }));
  }

  // ---------- 2. known-value price checks (EUR, yearly + lifetime) ----------
  await pickBilling(page, "Yearly");
  // 2026-07-10 reprice: Elite yearly 49999 EUR. 49999/12 = 4166.6 -> 4167 minor = 41,67 €
  const eliteYearlyEUR = await priceText(page, "Elite");
  ok("Elite yearly EUR per-mo = 41,67 €", eliteYearlyEUR.includes("41,67"), eliteYearlyEUR);
  const eliteChip = await chipText(page, "Elite");
  ok("Elite yearly chip = Save 58%", /^save 58%$/i.test(eliteChip ?? ""), String(eliteChip));
  const eliteLine = await billedLine(page, "Elite");
  ok("Elite yearly money amount = 699 €", /699/.test(eliteLine), eliteLine);
  await pickBilling(page, "Lifetime");
  ok("Elite lifetime EUR = 599,99", (await priceText(page, "Elite")).includes("599,99"), await priceText(page, "Elite"));
  ok("Elite lifetime chip = 7 months", /^pays for itself in 7 months$/i.test((await chipText(page, "Elite")) ?? ""), String(await chipText(page, "Elite")));
  ok("no 24x strike on lifetime", (await page.locator(`${CARD("Elite")} .pp-card__strike`).count()) === 0);
  ok("Builder lifetime chip = 10 months", /^pays for itself in 10 months$/i.test((await chipText(page, "Builder")) ?? ""), String(await chipText(page, "Builder")));

  // Cadence-gated bonuses retired 2026-07-10. Bonuses now live behind a
  // <details> disclosure, so open it before counting rows.
  const openBonuses = async (card) => {
    const d = page.locator(`${CARD(card)} details.pp-bonuses`);
    if (await d.count()) await d.evaluate((el) => el.setAttribute("open", ""));
  };
  await pickBilling(page, "Monthly");
  await openBonuses("Elite");
  ok("no cadence-gated bonus on monthly", (await page.locator(`${CARD("Elite")} .pp-bonuses__row.is-off`).count()) === 0);
  await pickBilling(page, "Yearly");
  await openBonuses("Elite");
  ok("no dimmed bonus on yearly", (await page.locator(`${CARD("Elite")} .pp-bonuses__row.is-off`).count()) === 0);

  // ---------- 3. CTA href matches selection ----------
  await pickBilling(page, "Lifetime");
  const href = await page.locator(`${CARD("Elite")} .pp-card__cta`).getAttribute("href");
  ok("CTA href carries lifetime", /billing=lifetime/.test(href ?? ""), href ?? "");
  await pickBilling(page, "Yearly");
  const href2 = await page.locator(`${CARD("Elite")} .pp-card__cta`).getAttribute("href");
  ok("CTA href carries yearly after switch", /billing=yearly/.test(href2 ?? ""), href2 ?? "");
  ok("no seats param on the card CTA", !/seats=/.test(href2 ?? ""), href2 ?? "");

  // ---------- 4. currency switching + roll ----------
  for (const [cur, expect] of [["USD", "$"], ["GBP", "£"], ["AED", ""], ["EUR", "€"]]) {
    await pickCurrency(page, cur);
    const p = await priceText(page, "Elite");
    ok(`currency ${cur} price updates`, expect === "" ? p.length > 0 : p.includes(expect), p);
  }
  // Elite yearly USD: 57699/12 = 4808.25 -> 4808/4809 -> $48.08
  await pickCurrency(page, "USD");
  ok("Elite yearly USD = $48.08", (await priceText(page, "Elite")).includes("48.08"), await priceText(page, "Elite"));
  // Enterprise USD base = 64999 -> $649.99
  ok("Enterprise Base USD = $649.99", (await priceText(page, "Enterprise")).includes("649.99"), await priceText(page, "Enterprise"));
  // roll cells present + sr-only value clean
  ok("roll digit cells render", (await page.locator(`${CARD("Elite")} .slot__digits.is-live .slot__cell`).count()) > 3);
  await pickCurrency(page, "EUR");

  // ---------- 5. enterprise clarity + package picker ----------
  const entBilled = await billedLine(page, "Enterprise");
  ok("enterprise billed line plain-language", entBilled.includes("one payment, up front") && entBilled.includes("no subscription"), entBilled);
  const valueline = page.locator(`${CARD("Enterprise")} .pp-card__valueline`);
  ok("enterprise value line labeled", (await valueline.count()) === 1 && /Includes .* of services if bought separately/.test(await valueline.innerText()), await valueline.count() ? await valueline.innerText() : "none");
  // The package picker is the ONE in-card control that survived; prove it still
  // repriced the card it belongs to.
  await click(page.locator(`${CARD("Enterprise")} .pp-config__opt:text-is("Branded")`));
  await page.waitForTimeout(150);
  ok("Branded reprices Enterprise", (await priceText(page, "Enterprise")).includes("1.490"), await priceText(page, "Enterprise"));
  await click(page.locator(`${CARD("Enterprise")} .pp-config__opt:text-is("Custom")`));
  await page.waitForTimeout(150);
  ok("Custom reprices Enterprise", (await priceText(page, "Enterprise")).includes("2.990"), await priceText(page, "Enterprise"));
  await click(page.locator(`${CARD("Enterprise")} .pp-config__opt:text-is("Base")`));
  await page.waitForTimeout(150);

  // ---------- 6. goal selector ----------
  await click(page.locator(`${GOAL} .cur-pill:has-text("Build & sell scripts")`));
  await page.waitForTimeout(150);
  ok("goal switch swaps Elite copy", (await page.locator(`${CARD("Elite")} .pp-card__line`).innerText()).toLowerCase().includes("scripts"));
  const gHref = await page.locator(`${CARD("Elite")} .pp-card__cta`).getAttribute("href");
  ok("goal threads into checkout path", /path=developer/.test(gHref ?? ""), gHref ?? "");
  await click(page.locator(`${GOAL} .cur-pill:has-text("Run a server")`));

  // ---------- 7. removed elements stay removed ----------
  ok("no proof band above the cards", (await page.locator(".pp-proof").count()) === 0);
  ok("no goal arrow", (await page.locator(".goal-annot").count()) === 0);
  ok("no best-if line under any CTA", (await page.locator(".pp-card__bestif").count()) === 0);
  ok("no team-seats expander", (await page.locator(".pp-team__opts, .pp-team__note").count()) === 0);
  ok("no pricing FAQ block", (await page.locator(".pfaq").count()) === 0);
  ok("no powerups bento", (await page.locator(".pups").count()) === 0);

  // ---------- 8. keyboard accessibility ----------
  const monthlyBtn = page.locator(`${BILLING} .cur-pill:text-is("Monthly")`);
  await monthlyBtn.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(120);
  ok("billing toggle keyboard-operable", (await billedLine(page, "Builder")).includes("Pause or cancel anytime"));
  ok("aria-pressed exposed", (await monthlyBtn.getAttribute("aria-pressed")) === "true");
  const goalBtn = page.locator(`${GOAL} .cur-pill`).first();
  ok("goal has aria-pressed", (await goalBtn.getAttribute("aria-pressed")) !== null);
  await pickBilling(page, "Yearly");

  // ---------- 9. screenshots at 4 widths + overflow checks ----------
  for (const [w, h, label] of [[1728, 1100, "desktop-xl"], [1366, 900, "laptop"], [834, 1100, "tablet"], [390, 844, "mobile"]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`no horizontal overflow @${w}`, overflow <= 1, `overflow=${overflow}px`);
    await page.locator("#pricing").screenshot({ path: `${SHOTS}-${label}.png` });
  }

  // ---------- 10. reduced motion ----------
  const rmPage = await newPage({ reducedMotion: "reduce" });
  await rmPage.goto(`${BASE}/en/pricing`, { waitUntil: "networkidle", timeout: 90000 });
  await rmPage.waitForSelector(".pp-grid article.pp-card");
  await click(rmPage.locator(`${CURRENCY} .cur-pill:has-text("EUR")`));
  await rmPage.waitForTimeout(250);
  await click(rmPage.locator(`${BILLING} .cur-pill:text-is("Monthly")`));
  await rmPage.waitForTimeout(120);
  const cellAnim = await rmPage.evaluate(() => {
    const c = document.querySelector(".slot__digits.is-live .slot__cell");
    return c ? getComputedStyle(c).animationName : "missing";
  });
  ok("reduced-motion: price swap instant", cellAnim === "none", cellAnim);
  ok("reduced-motion: value still correct", (await rmPage.locator(`${CARD("Elite")} .slot .sr-only`).first().innerText()).includes("99,99"));
  await rmPage.close();

  const fails = results.filter((r) => !r.pass);
  console.log(`\n==== ${results.length - fails.length}/${results.length} PASS ====`);
  if (fails.length) process.exitCode = 1;
} finally {
  await browser.close();
}

