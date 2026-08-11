import { useTranslations } from "next-intl";

/* ---------------------------------------------------------------------------
   Authority strip: monochrome mark + name + link.

   This restores the shape of the LogoSlider deleted in 6ca8f4bb. An earlier
   pass here reduced it to three unnamed, unlinked marks, which removed exactly
   the thing the strip exists for: a visitor cannot verify a silhouette, but can
   verify a name they recognise and a link they can open.

   Why name AND mark: flattening to one tone is what makes six different brand
   palettes read as one designed row, but it also strips a logo of the colour
   that identifies it. The name carries the identification; the mark carries the
   recognition. That is why the original had both, and why dropping the names
   was a regression.

   Measured opaque coverage before including each mark (a flatten only works on
   a silhouette, not on a filled rectangle): goodleaf 4%, quasar 24%, zerotrust
   32%, github 36%, qbcore 14%, tebex 17%, esx 67% (wide wordmark). Anything
   with a solid background collapses to a block and must not be added here.

   Server Component: no state, no handlers, no hydration JS. The scroll is CSS
   and pauses on hover or keyboard focus, so a keyboard user can reach a link
   without it sliding away.
--------------------------------------------------------------------------- */

interface Partner {
  name: string;
  src: string;
  href: string;
}

const PARTNERS: readonly Partner[] = [
  { name: "Quasar Store", src: "/r2-cache/diseosinttulo_22_.webp", href: "https://www.quasar-store.com" },
  { name: "ZeroTrust", src: "/logos/brands/zerotrust.webp", href: "https://zerotrust-ac.net" },
  { name: "Tebex", src: "/logos/brands/tebex-white.webp", href: "https://tebex.io" },
  { name: "ESX", src: "/logos/brands/esx-black.webp", href: "https://esx-framework.org" },
  { name: "QBCore", src: "/logos/brands/qbcore-mark.webp", href: "https://qbcore.net" },
  { name: "Goodleaf", src: "/r2-cache/1763122256_diseosinttulo_10_.webp", href: "https://goodleaf.io" },
  { name: "GitHub", src: "/logos/brands/github.svg", href: "https://github.com" },
];

/* Repeats of the set inside each half of the track. The -50% loop only reads as
   continuous when one half is at least as wide as the container; seven named
   partners are far wider than three bare marks were, so two passes is plenty at
   every breakpoint. */
const REPEATS = 2;

export function FcLogoStrip() {
  const t = useTranslations("pricingPaths");

  return (
    <div className="mt-2">
      <p className="text-center font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--fc-text-tertiary)]">
        {t("fc.trustedBy")}
      </p>

      <div className="fc-logos mt-6 overflow-hidden">
        <div className="fc-logos__track flex w-max items-center">
          {[0, 1].map((half) => (
            <div key={half} aria-hidden={half === 1} className="flex shrink-0 items-center">
              {Array.from({ length: REPEATS }, (_, pass) =>
                PARTNERS.map((p) => {
                  /* Only the first pass of the first half is a real link in the
                     accessibility tree; the repeats are decorative duplicates,
                     so a screen reader hears each partner once and the tab
                     order does not contain the same site seven times. */
                  const real = half === 0 && pass === 0;
                  return (
                    <a
                      key={`${p.name}-${half}-${pass}`}
                      href={p.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      tabIndex={real ? undefined : -1}
                      aria-hidden={!real}
                      /* Gap lives on the item, not the flex container: a
                         container gap is dropped at the seam between the two
                         halves and the loop stutters once per cycle. */
                      className="fc-logo-item flex shrink-0 items-center gap-2.5 pe-12 md:pe-16"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.src} alt="" aria-hidden className="fc-logo" loading="lazy" decoding="async" />
                      <span className="fc-logo-name">{p.name}</span>
                    </a>
                  );
                }),
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default FcLogoStrip;

