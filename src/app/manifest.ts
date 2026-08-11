import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FiveM Coach",
    short_name: "FiveM Coach",
    description:
      "FiveM build plans, Lua development guidance, Tebex setup help, and Quasar Store ecosystem support.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0a0e14",
    theme_color: "#0091FF",
    icons: [
      {
        src: "/logos/apple-touch-icon.png",
        sizes: "180x180",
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

