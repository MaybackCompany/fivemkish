// Blog OS typeface set (design: MaybackCompany/blog "FiveM Coach — Blog OS").
// UI = Instrument Sans · article prose = Source Serif 4 · code/eyebrows =
// JetBrains Mono. Exposed as CSS variables consumed inside the scoped
// `.blog-os` (public) and `.blogos` (admin) subtrees, which locally override
// --font-sans/--font-mono so existing component rules pick up the blog faces.
// Intentionally distinct from the dark/orange marketing site (Geist/Space Grotesk).
import { Instrument_Sans, Source_Serif_4, JetBrains_Mono } from "next/font/google";

export const blogSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-blog-sans",
  display: "swap",
});

export const blogSerif = Source_Serif_4({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-blog-serif",
  display: "swap",
});

export const blogMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-blog-mono",
  display: "swap",
});

/** Space-separated font-variable classNames to spread on the blog root wrapper. */
export const blogFontVars = `${blogSans.variable} ${blogSerif.variable} ${blogMono.variable}`;

