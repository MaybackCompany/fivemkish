import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FiveMCoach",
    short_name: "FiveMCoach",
    description:
      "FiveM build plans, Lua development guidance, Tebex setup help, and practical support for FiveM builders.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0a0e14",
    theme_color: "#0091FF",
    icons: [
      {
        src: "/brand/fivemcoach/mark-dark.png",
        sizes: "229x229",
        type: "image/png",
      },
      {
        src: "/favicon.ico",
        sizes: "16x16 32x32 48x48",
        type: "image/x-icon",
      },
    ],
  };
}
