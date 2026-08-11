"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Bookmark,
  ChevronDown,
  CircleHelp,
  HelpCircle,
  LifeBuoy,
  Mail,
  MessageCircle,
  RefreshCw,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { Check, CalendarDays } from "lucide-react";
import { FAQ_ITEMS, type FaqCategory } from "@/data/faq";

/** How many questions show before the reader asks for the rest (PR4). */
const FAQ_PREVIEW_COUNT = 8;
import { CalBookButton } from "@/components/CalEmbed";
import { MotionIcon } from "@/components/icons/hover/MotionIcon";

const CATEGORIES: { key: FaqCategory | "all"; icon: LucideIcon }[] = [
  { key: "all", icon: Bookmark },
  { key: "plans", icon: CircleHelp },
  { key: "onboarding", icon: Settings },
  { key: "refunds", icon: ShieldCheck },
  { key: "help", icon: LifeBuoy },
  { key: "stack", icon: RefreshCw },
];

export function FAQSection() {
  const t = useTranslations("faqSection");
  const tFaqItems = useTranslations("faq.items");
  const tFaqAnswers = useTranslations("faq.answers");
  const categoryLabels: Record<FaqCategory | "all", string> = {
    all: t("categoryAll"),
    plans: t("categoryPlans"),
    onboarding: t("categoryOnboarding"),
    refunds: t("categoryRefunds"),
    help: t("categoryHelp"),
    stack: t("categoryStack"),
  };
  const [activeCategory, setActiveCategory] = useState<FaqCategory | "all">("all");
  // Single-open: only one card can be expanded at a time. First item open by default.
  const [openFaq, setOpenFaq] = useState<string | null>(() => FAQ_ITEMS[0]?.key ?? null);
  const toggleFaq = (key: string) => {
    setOpenFaq((prev) => (prev === key ? null : key));
  };
  const [contactEmail, setContactEmail] = useState("");
  const [contactQuestion, setContactQuestion] = useState("");
  const [contactStatus, setContactStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");

  const filteredItems = useMemo(
    () => FAQ_ITEMS.filter((it) => activeCategory === "all" || it.category === activeCategory),
    [activeCategory],
  );

  /* PR4: the unfiltered list is 24 questions, which reads as a wall and buries
     the final CTA. Show the first 8 and let the reader open the rest. Filtering
     by category already produces a short list, so the cap only applies to "all".
     The FAQPage JSON-LD is emitted from LandingPage.tsx over the FULL set, so
     what search engines see is unchanged either way. */
  const [showAllFaq, setShowAllFaq] = useState(false);
  const capped = activeCategory === "all" && !showAllFaq;
  const visibleItems = capped ? filteredItems.slice(0, FAQ_PREVIEW_COUNT) : filteredItems;
  const hiddenCount = filteredItems.length - visibleItems.length;

  async function handleQuestionSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactStatus("submitting");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: contactEmail,
          source: "footer_form",
          leadMagnet: "faq-question",
          message: contactQuestion || undefined,
        }),
      });
      if (!response.ok) {
        setContactStatus("error");
        return;
      }
      setContactStatus("success");
      setContactQuestion("");
    } catch {
      setContactStatus("error");
    }
  }

  return (
    <section id="faq" className="bg-transparent">
      <div className="mx-auto max-w-[1200px] px-6 py-24 md:py-32">
        <div className="section-head reveal">
          <span className="t-eyebrow"><span className="dot" /> {t("eyebrow")}</span>
          <h2 className="t-h1">{t("heading")}</h2>
          <p>{t("subheading")}</p>
        </div>

        {/* Region tabs, minimal rounded */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => {
                  setActiveCategory(cat.key);
                  setOpenFaq(null);
                }}
                aria-pressed={active}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-normal transition-[background-color,border-color,color] duration-200 ${
                  active
                    ? "border border-brand/50 bg-brand/10 text-[var(--orange-text)]"
                    : "border border-border bg-transparent text-muted-foreground hover:border-border/80 hover:text-foreground"
                }`}
              >
                <MotionIcon icon={cat.icon} motion={cat.key === "refunds" ? "pulse" : cat.key === "stack" ? "spin" : "bounce"} className="h-3.5 w-3.5" />
                {categoryLabels[cat.key]}
              </button>
            );
          })}
        </div>

        {/* Quest list, shadcn faq-accordion style. Single-open. Answers always in DOM for crawlers. */}
        {/* Two independent column stacks (not a coupled grid) so expanding one
            item never leaves a gap beside its row-mate. Split into contiguous
            halves: mobile stacks them back into the original order. */}
        <div className="mt-10 flex flex-col gap-4 md:flex-row md:items-start">
          {[
            visibleItems.slice(0, Math.ceil(visibleItems.length / 2)),
            visibleItems.slice(Math.ceil(visibleItems.length / 2)),
          ].map((column, columnIndex) => (
            <div key={columnIndex} className="flex min-w-0 flex-1 flex-col gap-4">
              {column.map((item) => {
            const isOpen = openFaq === item.key;
            const id = `faq-${item.key}`;
            // Unconditional since 2026-07-26: all 24 keys now exist in the
            // catalog. The .has() fallback to raw English was silently active
            // for q17-q24, which had no catalog entry at all, so eight
            // questions rendered in English on /es and /fr and were emitted
            // that way into the FAQPage JSON-LD.
            //
            // The fallback is not merely unnecessary now, it is unwanted: the
            // parity test enforces key presence, and a silent English fallback
            // is exactly how the gap stayed invisible. Missing keys should be
            // loud, and deepMerge already guarantees no MISSING_MESSAGE throw.
            const translatedQ = tFaqItems(item.key);
            const translatedA = tFaqAnswers(item.key);
            const [answerSummary, ...answerRest] = translatedA.split(/\n\n+/);
            const answerDetail = answerRest.join("\n\n").trim();
            const catLabel = categoryLabels[item.category] ?? item.category;

            return (
              <article
                key={item.key}
                itemScope
                itemType="https://schema.org/Question"
                className="qa-item group"
              >
                <h3 itemProp="name" className="contents">
                  <button
                    id={`${id}-btn`}
                    type="button"
                    onClick={() => toggleFaq(item.key)}
                    data-state={isOpen ? "open" : "closed"}
                    className="qa-trigger group/trigger flex w-full items-center justify-between gap-4 rounded-2xl p-4 text-left transition-[background-color,box-shadow] duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    aria-expanded={isOpen}
                    aria-controls={`${id}-panel`}
                  >
                    <span className="flex flex-1 items-center gap-4">
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors duration-200 ${
                          isOpen ? "bg-brand/15 text-brand" : "bg-muted text-muted-foreground"
                        }`}
                        aria-hidden
                      >
                        <HelpCircle className="h-[18px] w-[18px]" />
                      </span>
                      <span className="text-[15px] font-medium leading-snug tracking-tight text-foreground md:text-base">
                        {translatedQ}
                      </span>
                    </span>
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted transition-transform duration-200 group-hover/trigger:scale-105 ${
                        isOpen ? "rotate-180 bg-brand/15 text-brand" : "text-muted-foreground"
                      }`}
                      aria-hidden
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>
                </h3>
                <div
                  id={`${id}-panel`}
                  role="region"
                  aria-labelledby={`${id}-btn`}
                  itemScope
                  itemProp="acceptedAnswer"
                  itemType="https://schema.org/Answer"
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isOpen ? "mt-3 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="ml-14">
                      <div className="qa-answer flex items-start gap-4 rounded-2xl p-4 transition-colors duration-150" itemProp="text">
                        <div className="flex-1">
                          <p className="text-[14.5px] font-medium leading-relaxed text-foreground">
                            {answerSummary}
                          </p>
                          {answerDetail && (
                            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                              {answerDetail}
                            </p>
                          )}
                          <div className="mt-4 flex items-center gap-2 font-mono text-[10px] uppercase tracking-normal text-muted-foreground/70">
                            <span className="inline-block h-1 w-1 rounded-full bg-brand/60" aria-hidden />
                            {catLabel}
                          </div>
                        </div>
                        <span
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground transition-transform duration-200 hover:scale-105"
                          aria-hidden
                        >
                          <MessageCircle className="h-[18px] w-[18px]" />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
              })}
            </div>
          ))}
        </div>

        {hiddenCount > 0 && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAllFaq(true)}
              className="qa-showall rounded-full px-5 py-2.5 text-[13.5px] font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {t("showAllQuestions", { count: filteredItems.length })}
            </button>
          </div>
        )}

        {/* Accordion surface styles (shadow-based, no light borders). Kept; the
            old pulsing glow-bar + nested form card were removed for a calmer,
            more minimal close. */}
        <style>{`
          .qa-trigger { background-color: var(--card); box-shadow: 0 1px 2px 0 rgba(20, 18, 10, 0.04); }
          .qa-trigger:hover { background-color: color-mix(in oklab, var(--card) 96%, var(--foreground) 4%); box-shadow: 0 4px 12px -2px rgba(20, 18, 10, 0.06); }
          .qa-trigger[data-state="open"] { background-color: var(--card); box-shadow: 0 6px 18px -4px rgba(20, 18, 10, 0.08); }
          .qa-answer { background-color: var(--card); box-shadow: 0 4px 14px -2px rgba(20, 18, 10, 0.06); }
          .dark .qa-trigger { background-color: var(--card); box-shadow: 0 1px 0 rgba(255, 255, 255, 0.02) inset, 0 2px 6px rgba(0, 0, 0, 0.30); }
          .dark .qa-trigger:hover { background-color: color-mix(in oklab, var(--card) 92%, var(--foreground) 8%); box-shadow: 0 1px 0 rgba(255, 255, 255, 0.03) inset, 0 6px 16px rgba(0, 0, 0, 0.40); }
          .dark .qa-trigger[data-state="open"] { background-color: color-mix(in oklab, var(--card) 86%, var(--foreground) 14%); box-shadow: 0 1px 0 rgba(255, 255, 255, 0.04) inset, 0 10px 24px rgba(0, 0, 0, 0.48); }
          .dark .qa-answer { background-color: color-mix(in oklab, var(--card) 88%, var(--foreground) 12%); box-shadow: 0 1px 0 rgba(255, 255, 255, 0.03) inset, 0 8px 22px rgba(0, 0, 0, 0.42); }
          /* Show-all control wears the same card surface as a closed question,
             so it reads as the end of the list rather than a competing CTA. */
          .qa-showall { background-color: var(--card); color: var(--foreground); box-shadow: 0 1px 2px 0 rgba(20, 18, 10, 0.04); }
          .qa-showall:hover { background-color: color-mix(in oklab, var(--card) 96%, var(--foreground) 4%); }
          .dark .qa-showall { box-shadow: 0 1px 0 rgba(255, 255, 255, 0.02) inset, 0 2px 6px rgba(0, 0, 0, 0.30); }
          .dark .qa-showall:hover { background-color: color-mix(in oklab, var(--card) 92%, var(--foreground) 8%); }
        `}</style>

        {/* Still have questions — one calm centered strip: two clear actions,
            then a slim optional email line. No nested cards, no glow. */}
        <div className="mx-auto mt-12 max-w-xl text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-border bg-muted">
            <Image
              src="/logos/quasar-store-mini2.webp"
              alt={t("supportAlt")}
              width={30}
              height={30}
              className="h-7 w-7 object-contain"
            />
          </span>
          <h3 className="mt-4 font-sans text-2xl font-semibold tracking-tight text-foreground">
            {t("stillHaveQuestions")}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            {t("stillHaveQuestionsSubtitle")}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <CalBookButton className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover">
              <CalendarDays className="h-4 w-4" />
              {t("bookACall")}
            </CalBookButton>
            <Link
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-5 text-sm font-semibold text-foreground transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-brand/40"
            >
              <Image
                src="/logos/socials/discord.svg"
                alt=""
                width={16}
                height={16}
                className="h-4 w-4 object-contain dark:[filter:brightness(0)_invert(1)]"
              />
              {t("joinDiscord")}
            </Link>
          </div>

          {/* Slim optional lead capture: email + one line, flat, no card. */}
          <form onSubmit={handleQuestionSubmit} className="mx-auto mt-7 grid max-w-md gap-2">
            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="faq-contact-email" className="sr-only">{t("emailLabel")}</label>
              <input
                id="faq-contact-email"
                type="email"
                required
                value={contactEmail}
                onChange={(event) => setContactEmail(event.target.value)}
                placeholder={t("emailPlaceholder")}
                className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-card px-3.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
              <button
                type="submit"
                disabled={contactStatus === "submitting"}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {contactStatus === "success" ? <Check className="h-4 w-4" /> : <MotionIcon icon={Mail} motion="send" className="h-4 w-4" />}
                {contactStatus === "submitting" ? t("sending") : contactStatus === "success" ? t("sent") : t("sendQuestion")}
              </button>
            </div>
            <label htmlFor="faq-contact-q" className="sr-only">{t("questionLabel")}</label>
            <input
              id="faq-contact-q"
              type="text"
              value={contactQuestion}
              onChange={(event) => setContactQuestion(event.target.value)}
              placeholder={t("questionPlaceholder")}
              className="h-11 w-full rounded-xl border border-border bg-card px-3.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            <p aria-live="polite" className="mt-1 text-xs text-muted-foreground">
              {contactStatus === "success"
                ? t("successMessage")
                : contactStatus === "error"
                  ? t("errorMessage")
                  : t("idleMessage")}
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}

export default FAQSection;

