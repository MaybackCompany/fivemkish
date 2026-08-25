export interface Testimonial {
  quote: string;
  name: string;
  role: string;
  avatar: string;
  headline?: string;
  evidenceId: string;
}

export interface TestimonialEvidenceArtifact {
  evidenceId: string;
  attribution: string;
  exactApprovedWording: string;
  sourceReference: string;
  consentReference: string;
  contentSha256: string;
}

export const REEM_TESTIMONIAL: Testimonial = {
  quote:
    "When I joined FiveMCoach, I knew almost nothing about development. Step by step, I learned Lua, React, CSS, HTML, and how to use tools like Claude and Codex properly, not to replace the work, but to understand it and move faster. Today, I work full-time as a developer. FiveMCoach gave me the direction, feedback, and confidence to turn what I was learning into my career.",
  name: "ReemExtreme",
  role: "Full-Time FiveM Developer",
  avatar: "/images/team/reem.webp",
  evidenceId: "testimonial-reem",
};

export const HERO_TESTIMONIAL: Testimonial = {
  headline: "Best mentorship experience",
  quote:
    "Last night I had my 2nd 1-on-1 and it was amazing. I'm a slow learner but he was so patient, explaining step by step. You can tell he LOVES what he does. With this support, I feel confident to stay and try.",
  name: "TeeLee",
  role: "Server Owner & Entrepreneur",
  avatar: "/r2-cache/teelee.webp",
  evidenceId: "testimonial-teelee",
};

export const TESTIMONIALS: readonly Testimonial[] = [
  { quote: "10/10, the classes are extremely enjoyable. The way he teaches is really good.", name: "Yomorei", role: "FiveM Developer", avatar: "/r2-cache/yomorei.webp", evidenceId: "testimonial-yomorei" },
  { quote: "Finished the class with much more knowledge. Amazing professor, explains in the simplest way possible.", name: "Tom", role: "Lua Developer", avatar: "/r2-cache/tom.webp", evidenceId: "testimonial-tom" },
  { quote: "Very informative lesson, showed new ways to write cleaner code. Looking forward to the next one!", name: "Synapsenkopf", role: "Developer", avatar: "/r2-cache/synapsenkopf.webp", evidenceId: "testimonial-synapsenkopf" },
  { quote: "Helped me super quickly. Simple, effective help, we need more professors like this.", name: "Cryvie", role: "FiveM Server Owner", avatar: "/r2-cache/cryvie.webp", evidenceId: "testimonial-cryvie" },
  { quote: "10/10, buy Elite, you won't be disappointed.", name: "Brice", role: "Historical review · Elite is now VIP", avatar: "/r2-cache/brice.webp", evidenceId: "testimonial-brice" },
  { quote: "First class and I'm impressed. Tons of info, presented clearly with purpose. Real value.", name: "Grady", role: "FiveM Server Owner", avatar: "/r2-cache/grady.webp", evidenceId: "testimonial-grady" },
  { quote: "Everything I needed, couldn't imagine something like this exists.", name: "Fetti Fetti", role: "Creator", avatar: "/r2-cache/fettifetti.webp", evidenceId: "testimonial-fetti-fetti" },
  { quote: "Big shout out for advice on small things with large impact. Redid all my server UIs!", name: "Nillie", role: "Server Owner", avatar: "/r2-cache/nillie_2_.webp", evidenceId: "testimonial-nillie" },
  { quote: "Excellent job teaching business fundamentals. Well-structured and genuinely helpful.", name: "MVY", role: "Business Owner", avatar: "/r2-cache/mvy.webp", evidenceId: "testimonial-mvy" },
  { quote: "Great teaching, takes the time to explain properly. We built an outfit bag together. Incredible!", name: "Revoria", role: "Developer", avatar: "/r2-cache/revoria.webp", evidenceId: "testimonial-revoria" },
  { quote: "5/5. Thoroughly enjoyed the class. Keep them coming!", name: "Perry", role: "Student", avatar: "/r2-cache/perry.webp", evidenceId: "testimonial-perry" },
  { quote: "10/10 amazing dev services, worth the money. Awesome!", name: "IC3 Roleplay", role: "Server Owner", avatar: "/r2-cache/ic3rp.webp", evidenceId: "testimonial-ic3-roleplay" },
];

export const OWNER_APPROVED_TESTIMONIALS: readonly Testimonial[] = [
  REEM_TESTIMONIAL,
  HERO_TESTIMONIAL,
  ...TESTIMONIALS,
];

export const FEATURED_TESTIMONIALS = [
  REEM_TESTIMONIAL,
  HERO_TESTIMONIAL,
  TESTIMONIALS.find(({ evidenceId }) => evidenceId === "testimonial-tom")!,
] as const;

const TESTIMONIAL_SHA256: Readonly<Record<string, string>> = {
  "testimonial-reem": "c0ff50d7265546ddfddaf558526edb478c5828fb4c813e62b83937b3a73f425c",
  "testimonial-teelee": "00f2e343f2081f43dd4d6f499b15aad4dcf3b851d6ed831cf2ff9975e350073e",
  "testimonial-yomorei": "cb467ab62bb27edb81afe9e2aa3b80577dd2d6abb9a0c1f58920d7eeeea9adc7",
  "testimonial-tom": "a9973c2fb02fc29f7bdeebbf0a78e0a90447c2be8bab2cf282f0cb6d2a8da7ce",
  "testimonial-synapsenkopf": "9cdb58a9e97ca56af4587545515ab6505b0a36cb545d5097528f4346792b5599",
  "testimonial-cryvie": "6a279c827490c563255fef7513f0a2c1c9b2394139003fbfe9f3eadf8ae4154c",
  "testimonial-brice": "6dace535575fc9b9afee3a507cb19a47fb6cc79e44bc22f135001e9d0926ee95",
  "testimonial-grady": "02eed45dbf16c6950a8c052a50dc93d6dbcc16d126ae67ea08dfb0fa25fe6bdb",
  "testimonial-fetti-fetti": "c66adcafac943a693cb0ef7a3ba68328f4ffa414f52e52783422d5b3123766a0",
  "testimonial-nillie": "3d898219f78cdb2496e929369bf17a16714ca4939dbd53eaf9a38ddb782e7d23",
  "testimonial-mvy": "c573f78b585a97d556600a162f3d3854a5277a00fa53fff4e95d8e1873aa0168",
  "testimonial-revoria": "bcab8a307e864a4127c26beb6a57ab1e7fc541810238e955326a1e9697ed3ba0",
  "testimonial-perry": "7f9fdbd3f2e6e63bc3daebfb5924271742cb909bb15129215404ba5639d52005",
  "testimonial-ic3-roleplay": "4fa21d16876c8f6e4206a09d24e6b31933ba228e27f11cfd924c4f5d79d888d9",
};

export const TESTIMONIAL_EVIDENCE_ARTIFACTS: Readonly<Record<string, TestimonialEvidenceArtifact>> = Object.freeze(
  Object.fromEntries(
    OWNER_APPROVED_TESTIMONIALS.map((testimonial) => [
      testimonial.evidenceId,
      {
        evidenceId: testimonial.evidenceId,
        attribution: testimonial.name,
        exactApprovedWording: testimonial.quote,
        sourceReference: `docs/evidence/2026-08-20-owner-approved-testimonials.md#${testimonial.evidenceId}`,
        consentReference: "owner-directive:2026-08-20:restore-legitimate-reviews",
        contentSha256: TESTIMONIAL_SHA256[testimonial.evidenceId],
      },
    ]),
  ),
);

export function testimonialEvidenceMatches(testimonial: Testimonial, evidence: TestimonialEvidenceArtifact | undefined): boolean {
  return Boolean(
    evidence &&
      evidence.evidenceId === testimonial.evidenceId &&
      evidence.attribution === testimonial.name &&
      evidence.exactApprovedWording === testimonial.quote &&
      evidence.sourceReference.trim() &&
      evidence.consentReference.trim() &&
      /^[a-f\d]{64}$/i.test(evidence.contentSha256),
  );
}

function hasResolvedEvidence(testimonial: Testimonial): boolean {
  return testimonialEvidenceMatches(testimonial, TESTIMONIAL_EVIDENCE_ARTIFACTS[testimonial.evidenceId]);
}

export function resolvePublishedTestimonials(candidates: readonly Testimonial[]): Testimonial[] {
  return candidates.filter(hasResolvedEvidence);
}

export const PUBLISHED_STATIC_TESTIMONIALS: readonly Testimonial[] = resolvePublishedTestimonials(OWNER_APPROVED_TESTIMONIALS);
