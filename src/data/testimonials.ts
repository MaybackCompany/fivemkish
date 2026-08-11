// Real Quasar University / FiveM Coach customer testimonials.
// Ported from quasaruniversity.com (live site copy). Avatars are hosted on the
// Avatars are served from local optimized webp (public/r2-cache/*), downscaled
// from the original R2 CDN images (which were 1024px+ for 22px display).

export interface Testimonial {
  quote: string;
  name: string;
  role: string;
  avatar: string;
  headline?: string;
}

/** Featured/hero testimonial, the strongest, most detailed story. */
export const HERO_TESTIMONIAL: Testimonial = {
  headline: "Best mentorship experience",
  // Quote trimmed (not rewritten): the original ends "SO thankful to Quasar
  // University!" — the retired brand name. Cut at the prior sentence so the
  // homepage never presents a different brand without context (SEO entity pass).
  quote:
    "Last night I had my 2nd 1-on-1 and it was amazing. I'm a slow learner but he was so patient, explaining step by step. You can tell he LOVES what he does. With this support, I feel confident to stay and try.",
  name: "TeeLee",
  role: "Server Owner & Entrepreneur",
  avatar: `/r2-cache/teelee.webp`,
};

/** Marquee testimonials, verified members, split into two scrolling rows. */
export const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      "10/10, the classes are extremely enjoyable. The way he teaches is really good.",
    name: "Yomorei",
    role: "FiveM Developer",
    avatar: `/r2-cache/yomorei.webp`,
  },
  {
    quote:
      "Finished the class with much more knowledge. Amazing professor, explains in the simplest way possible.",
    name: "Tom",
    role: "Lua Developer",
    avatar: `/r2-cache/tom.webp`,
  },
  {
    quote:
      "Very informative lesson, showed new ways to write cleaner code. Looking forward to the next one!",
    name: "Synapsenkopf",
    role: "Developer",
    avatar: `/r2-cache/synapsenkopf.webp`,
  },
  {
    quote:
      "Helped me super quickly. Simple, effective help, we need more professors like this.",
    name: "Cryvie",
    role: "FiveM Server Owner",
    avatar: `/r2-cache/cryvie.webp`,
  },
  {
    quote: "10/10, buy Elite, you won't be disappointed.",
    name: "Brice",
    role: "Quasar Store Developer",
    avatar: `/r2-cache/brice.webp`,
  },
  {
    quote:
      "First class and I'm impressed. Tons of info, presented clearly with purpose. Real value.",
    name: "Grady",
    role: "FiveM Server Owner",
    avatar: `/r2-cache/grady.webp`,
  },
  {
    quote: "Everything I needed, couldn't imagine something like this exists.",
    name: "Fetti Fetti",
    role: "Creator",
    avatar: `/r2-cache/fettifetti.webp`,
  },
  {
    quote:
      "Big shout out for advice on small things with large impact. Redid all my server UIs!",
    name: "Nillie",
    role: "Server Owner",
    avatar: `/r2-cache/nillie_2_.webp`,
  },
  {
    quote:
      "Excellent job teaching business fundamentals. Well-structured and genuinely helpful.",
    name: "MVY",
    role: "Business Owner",
    avatar: `/r2-cache/mvy.webp`,
  },
  {
    quote:
      "Great teaching, takes the time to explain properly. We built an outfit bag together. Incredible!",
    name: "Revoria",
    role: "Developer",
    avatar: `/r2-cache/revoria.webp`,
  },
  {
    quote: "5/5. Thoroughly enjoyed the class. Keep them coming!",
    name: "Perry",
    role: "Student",
    avatar: `/r2-cache/perry.webp`,
  },
  {
    quote: "10/10 amazing dev services, worth the money. Awesome!",
    name: "IC3 Roleplay",
    role: "Server Owner",
    avatar: `/r2-cache/ic3rp.webp`,
  },
];

export const TESTIMONIAL_RATING = 4.9;
export const TESTIMONIAL_REVIEW_COUNT = 230;

