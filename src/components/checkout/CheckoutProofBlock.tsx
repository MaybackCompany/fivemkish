import { IconStar } from "./cov3-icons";

// Social proof under the payment column, checkout v3: a reviews header, two
// member testimonials, and one quiet trust/volume strip. Pure presentational.

// Real, member-reported testimonials (sourced from src/data/testimonials.ts).
// Do not add fabricated personas or income claims here — this renders at the
// point of sale, where fake proof is the highest-risk place to put it.
// Avatars are the real member pfps on the Quasar R2 CDN (allow-listed in
// next.config.ts) — same set the landing uses, no more initials placeholders.
const CDN = "https://r2.fivemanage.com/hkjdPJFvSjerHu87UNv59";
const TESTIMONIALS = [
  {
    quote:
      "Last night I had my 2nd 1-on-1 and it was amazing. He was so patient, explaining step by step. SO thankful.",
    avatar: `${CDN}/TeeLee.webp`,
    name: "TeeLee",
    role: "Server Owner & Entrepreneur",
  },
  {
    quote:
      "10/10, the classes are extremely enjoyable. The way he teaches is really good.",
    avatar: `${CDN}/Yomorei.gif`,
    name: "Yomorei",
    role: "FiveM Developer",
  },
];

export function CheckoutProofBlock() {
  return (
    <section className="space-y-3">
      <div className="cv-reviews-head">
        <span className="cv-stars" aria-hidden="true">
          {Array.from({ length: 5 }).map((_, i) => (
            <IconStar key={i} />
          ))}
        </span>
        <span className="cv-reviews-title">What members say</span>
      </div>

      <div className="cv-testimonials">
        {TESTIMONIALS.map((t) => (
          <figure key={t.name} className="cv-testimonial">
            <p>&ldquo;{t.quote}&rdquo;</p>
            <figcaption className="cv-testimonial-foot">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.avatar} alt={t.name} width={32} height={32} className="cv-avatar" style={{ objectFit: "cover" }} />
              <span className="cv-who">
                <strong>{t.name}</strong>
                <span>{t.role}</span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

