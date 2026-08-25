"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

interface EcosystemLogo {
  name: string;
  src: string;
  invertInDark?: boolean;
  imageInvert?: boolean;
  surface: string;
}

const LOGO_GROUPS: readonly (readonly EcosystemLogo[])[] = [
  [
    { name: "FiveM", src: "/logos/brands/fivem-si.svg", surface: "#f97316" },
    { name: "QBCore", src: "/logos/brands/qbcore-mark.webp", surface: "#111827" },
    { name: "Qbox", src: "/logos/brands/qbox-logo.webp", surface: "#fff36a" },
  ],
  [
    { name: "Lua", src: "/logos/brands/lua-si.svg", surface: "#000080" },
    { name: "JavaScript", src: "/logos/brands/javascript-si.svg", surface: "#332f00" },
    { name: "React", src: "/logos/brands/react-si.svg", surface: "#20232a" },
  ],
  [
    { name: "VS Code", src: "/logos/brands/vscode.svg", surface: "#e8f4ff" },
    { name: "GitHub", src: "/logos/brands/github.svg", invertInDark: true, imageInvert: true, surface: "#181717" },
    { name: "Linux", src: "/logos/brands/linux.svg", surface: "#fff7d6" },
  ],
  [
    { name: "Tebex", src: "/logos/brands/tebex.svg", invertInDark: true, surface: "#f5f5f4" },
    { name: "Discord", src: "/logos/brands/discord.svg", surface: "#eef0ff" },
    { name: "Stripe", src: "/logos/socials/stripe.svg", invertInDark: true, imageInvert: true, surface: "#635bff" },
  ],
  [
    { name: "Node.js", src: "/logos/tools/nodejs.svg", surface: "#edf7ea" },
    { name: "MariaDB", src: "/logos/tools/mariadb.svg", surface: "#e6f4f7" },
    { name: "MySQL", src: "/logos/tools/mysql.svg", surface: "#e9f2f9" },
  ],
] as const;

function LogoSlot({ logos, logoIndex }: { logos: readonly EcosystemLogo[]; logoIndex: number }) {
  const logo = logos[logoIndex];

  return (
    <div className="lv3-logo-cloud__slot">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={logo.name}
          className="lv3-logo-cloud__logo"
          initial={{ opacity: 0, scale: 0.8, y: -18, filter: "blur(5px)" }}
          animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, scale: 0.8, y: 18, filter: "blur(5px)" }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <span className="lv3-logo-cloud__mark" style={{ "--lv3-logo-surface": logo.surface } as CSSProperties}>
            <Image
              src={logo.src}
              alt=""
              width={24}
              height={24}
              className={["lv3-logo-cloud__image", logo.invertInDark ? "lv3-logo-cloud__image--invert" : "", logo.imageInvert ? "lv3-logo-cloud__image--always-invert" : ""].filter(Boolean).join(" ")}
            />
          </span>
          <span>{logo.name}</span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function EcosystemLogoCloud() {
  const t = useTranslations("landingV3.logoCloud");
  const shouldReduceMotion = usePrefersReducedMotion();
  const [logoIndices, setLogoIndices] = useState([0, 0, 0, 0, 0]);

  useEffect(() => {
    if (shouldReduceMotion) return;

    let groupIndex = 0;
    const interval = window.setInterval(() => {
      setLogoIndices((current) => {
        const next = [...current];
        next[groupIndex] = (next[groupIndex] + 1) % LOGO_GROUPS[groupIndex].length;
        return next;
      });
      groupIndex = (groupIndex + 1) % LOGO_GROUPS.length;
    }, 2000);

    return () => window.clearInterval(interval);
  }, [shouldReduceMotion]);

  return (
    <section className="lv3-logo-cloud" aria-label={t("label")}>
      <div className="wrap lv3-logo-cloud__grid">
        {LOGO_GROUPS.map((logos, index) => (
          <LogoSlot key={logos[0].name} logos={logos} logoIndex={logoIndices[index]} />
        ))}
      </div>
    </section>
  );
}
