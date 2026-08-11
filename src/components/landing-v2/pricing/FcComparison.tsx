"use client";

import * as React from "react";
import { Check, Minus } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/* ---------------------------------------------------------------------------
   Plan comparison.

   The COPY resolves from pricingPaths.compare.*, which is already translated
   into es and fr — restating 21 rows in a new namespace would have thrown those
   translations away for a visual change. Only the presentation is new.

   Shape (owner 2026-07-26, following the reference they sent): the table is not
   hidden behind a disclosure. The first group's rows render in full, the rest
   is masked behind a fade with one button over it. A buyer sees what kind of
   detail is available and decides whether to open it, instead of being asked to
   trust a closed accordion.

   A row value is either a boolean (check or dash) or a message key suffix under
   compare.rows.<row>, so the table cannot claim something the cards do not.
--------------------------------------------------------------------------- */

type Cell = boolean | "l" | "b" | "s";

interface Row {
  key: string;
  values: readonly [Cell, Cell, Cell];
}

interface Group {
  key: string;
  rows: readonly Row[];
}

const GROUPS: readonly Group[] = [
  {
    key: "foundation",
    rows: [
      { key: "guides", values: [true, true, true] },
      { key: "devHelp", values: [true, true, true] },
      { key: "community", values: [true, true, true] },
      { key: "anticheat", values: [true, true, true] },
      { key: "giveaways", values: [true, true, true] },
    ],
  },
  {
    key: "expertEyes",
    rows: [
      { key: "kickoff", values: [false, true, true] },
      { key: "roadmapRefresh", values: [false, true, "s"] },
      { key: "directSupport", values: ["l", "b", "s"] },
      // A plain check in all three columns, with the rate in the row LABEL.
      // The previous shape gave each tier its own message key and printed
      // 5/15/15 in en against 5/10/10 in es and fr — three numbers for one
      // promise, which is what got the row pulled on 2026-08-06. The rate is a
      // flat 15% for every paying member (owner, 2026-08-06), so carrying it in
      // one label per locale makes that drift structurally impossible.
      { key: "scriptsPricing", values: [true, true, true] },
      { key: "liveSessions", values: [false, true, true] },
      { key: "retention", values: [false, "b", "s"] },
      { key: "launchPlanning", values: [false, "b", "s"] },
      { key: "monetization", values: [false, "b", "s"] },
    ],
  },
  {
    key: "team",
    rows: [
      { key: "installConfigure", values: [false, false, true] },
      { key: "weeklyFollowups", values: [false, false, true] },
      { key: "customBranding", values: [false, false, "s"] },
      { key: "devBudget", values: [false, false, "s"] },
      { key: "extraScripts", values: [false, false, "s"] },
      { key: "responseTime", values: ["l", "b", "s"] },
      { key: "operatorSupport", values: [false, false, true] },
    ],
  },
];

/** Rows visible before the fade. Three is what the reference shows, and it is
    enough to establish the shape of the table without becoming the page. */
const PREVIEW_ROWS = 3;

function Cell({ value }: { value: string | boolean }) {
  const t = useTranslations("pricingPaths");
  if (value === true)
    return (
      <>
        <Check className="mx-auto size-4 text-[var(--fc-save)]" aria-hidden />
        <span className="sr-only">{t("compare.included")}</span>
      </>
    );
  if (value === false)
    return (
      <>
        <Minus className="mx-auto size-4 text-[var(--fc-text-tertiary)]" aria-hidden />
        <span className="sr-only">{t("compare.notIncluded")}</span>
      </>
    );
  return <span className="text-[var(--fc-text-secondary)]">{value}</span>;
}

export function FcComparison() {
  const t = useTranslations("pricingPaths");
  const [open, setOpen] = React.useState(false);

  /* Collapsed shows group one, capped. Expanded shows everything. */
  const groups = open
    ? GROUPS
    : [{ ...GROUPS[0], rows: GROUPS[0].rows.slice(0, PREVIEW_ROWS) }];

  return (
    <div
      id="compare"
      className="mt-10 overflow-hidden rounded-[var(--fc-radius)] border border-[var(--fc-border)] bg-[var(--fc-surface)] shadow-[inset_0_1px_0_var(--fc-hairline)]"
    >
      <div className="flex flex-col gap-0.5 px-5 py-4 sm:px-6">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--fc-text-tertiary)]">
          {t("compare.eyebrow")}
        </span>
        <span className="text-[13px] text-[var(--fc-text-tertiary)]">
          {t("compare.subhead")}
        </span>
      </div>

      {/* The fade and the button sit OVER the table while collapsed, so the cut
          reads as "there is more" rather than as the table simply ending. */}
      <div className="relative border-t border-[var(--fc-border)]">
        <div className={cn("overflow-x-auto", !open && "max-h-[420px] overflow-y-hidden")}>
          <table className="w-full min-w-[640px] border-collapse text-[13px]">
            <thead>
              <tr className="bg-[var(--fc-chip-bg)]">
                <th
                  scope="col"
                  className="w-[40%] px-5 py-3 text-left font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--fc-text-tertiary)]"
                >
                  {t("compare.featureLabel")}
                </th>
                {(["learn", "build", "scale"] as const).map((id) => (
                  <th
                    key={id}
                    scope="col"
                    className="px-4 py-3 text-center text-[12.5px] font-semibold text-[var(--fc-text-primary)]"
                  >
                    {t(`plans.${id}.name`)}
                  </th>
                ))}
              </tr>
            </thead>

            {groups.map((group) => (
              <tbody key={group.key}>
                <tr>
                  <th
                    scope="colgroup"
                    colSpan={4}
                    className="border-t border-[var(--fc-border)] bg-[var(--fc-surface)] px-5 py-2.5 text-left font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--fc-text-tertiary)]"
                  >
                    {t(`compare.groups.${group.key}`)}
                  </th>
                </tr>
                {group.rows.map((row) => (
                  <tr key={row.key} className="border-t border-[var(--fc-border)]">
                    <th
                      scope="row"
                      className="px-5 py-2.5 text-left font-normal text-[var(--fc-text-secondary)]"
                    >
                      {t(`compare.rows.${row.key}.label`)}
                    </th>
                    {row.values.map((value, i) => (
                      <td key={i} className="px-4 py-2.5 text-center align-middle">
                        <Cell
                          value={
                            typeof value === "boolean"
                              ? value
                              : t(`compare.rows.${row.key}.${value}`)
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>

        {!open ? (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 flex h-40 items-end justify-center pb-5"
            style={{
              background:
                "linear-gradient(to bottom, transparent, var(--fc-surface) 62%)",
            }}
          >
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-expanded={false}
              aria-controls="compare"
              className={cn(
                "pointer-events-auto inline-flex items-center rounded-[var(--fc-radius-sm)] px-6 py-3",
                "bg-[var(--fc-cta-feat-bg)] text-[15px] font-semibold text-[var(--fc-cta-feat-ink)]",
                "transition-[background-color,transform] duration-[var(--fc-dur-micro)] ease-out",
                "hover:bg-[var(--fc-cta-feat-bg-hover)] active:scale-[0.985]",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fc-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fc-surface)]",
              )}
            >
              {t("fc.compareAll")}
            </button>
          </div>
        ) : null}
      </div>

      <p className="border-t border-[var(--fc-border)] px-5 py-3 text-[11.5px] leading-[1.5] text-[var(--fc-text-tertiary)] sm:px-6">
        {t("compare.footnote")}
      </p>
    </div>
  );
}

export default FcComparison;

