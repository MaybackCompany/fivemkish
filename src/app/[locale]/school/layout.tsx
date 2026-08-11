import type { Metadata } from "next";
import { Space_Grotesk, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import "@/styles/fqs-design-system.css";
// Scoped (.lesson-content) styles for the legacy-HTML hub pages (starter-kit day labs).
import "@/styles/fqs-lesson-content.css";
// Dark-mode landing-style backdrop for the whole guides section.
import "@/styles/dark-canvas.css";

/**
 * FiveM School design-system fonts, ported from quasar-next:
 * Space Grotesk (head) · Instrument Sans (body) · JetBrains Mono (code).
 * The CSS variables match the ported design tokens consumed by
 * fqs-design-system.css (scoped under `.fqs`).
 */
const spaceGrotesk = Space_Grotesk({
  variable: "--font-head",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});
const instrumentSans = Instrument_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "FiveM School",
    template: "%s",
  },
};

/**
 * School is a member SECTION: it carries the normal member Navbar on top (so
 * navigation stays consistent with the dashboard, community, classroom, etc.),
 * while the lesson content keeps its clean editorial `.fqs` design. The `.fqs`
 * dark tokens key off the app theme (next-themes' .dark on <html>), so /school
 * follows the member light/dark toggle — no forced theme, so the navbar and the
 * content always match. All ported styles stay scoped under `.fqs`.
 */
export default function SchoolLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <div
        className={`fqs dark-canvas ${spaceGrotesk.variable} ${instrumentSans.variable} ${jetbrainsMono.variable}`}
      >
        {children}
      </div>
      {/* Full site footer, rendered OUTSIDE the .fqs token scope so it uses the
          member app tokens — matching the Navbar above. The complaint was that
          /school had no footer like the rest of the site. */}
      <SiteFooter />
    </>
  );
}

