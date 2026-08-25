/** Shared structure for the landing-page FAQ and its matching FAQPage JSON-LD. */
export type FaqCategory = "plans" | "onboarding" | "refunds" | "help" | "stack";

export interface FaqItem {
  key: string;
  q: string;
  a: string;
  category: FaqCategory;
}

export const FAQ_ITEMS: FaqItem[] = [
  { key: "q1", category: "plans", q: "Is FiveM Coach just a course library?", a: "" },
  { key: "q2", category: "plans", q: "Is this for server owners or developers?", a: "" },
  { key: "q3", category: "stack", q: "How do I get help when I am stuck?", a: "" },
  { key: "q4", category: "help", q: "What happens when self-serve resources are not enough?", a: "" },
  { key: "q5", category: "plans", q: "What is the difference between Membership, VIP, and Enterprise?", a: "" },
  { key: "q6", category: "help", q: "What is the difference between VIP guidance and Enterprise implementation?", a: "" },
  { key: "q7", category: "onboarding", q: "Are there weekly classes and events?", a: "" },
  { key: "q8", category: "refunds", q: "Do you guarantee income, players, or project results?", a: "" },
];
