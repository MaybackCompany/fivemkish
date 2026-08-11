import type { Appearance } from "@stripe/stripe-js";

/**
 * Stripe Elements appearance — theme-aware (dark / light) with the landing's
 * electric-blue accent. The Appearance API only accepts sRGB (hex / rgb), so
 * these are sRGB mirrors of the OKLCH design tokens. Pass the active site theme
 * so the embedded Stripe iframe matches the page instead of rendering a white
 * card on a dark background.
 */

const ACCENT = "#0091ff"; // electric blue — oklch(0.64 0.18 243)
const DANGER = "#e5484d";
const SUCCESS = "#30a46c";

interface Palette {
  foreground: string;
  mutedForeground: string;
  placeholder: string;
  background: string;
  pageBackground: string;
  border: string;
  borderStrong: string;
  hoverTint: string;
  accentTint: string;
}

const LIGHT: Palette = {
  foreground: "#101317",
  mutedForeground: "#5b6470",
  placeholder: "#9aa1ab",
  background: "#ffffff",
  pageBackground: "#f6f8fb",
  border: "#e6e8ec",
  borderStrong: "#d4d8df",
  hoverTint: "#f3f6fb",
  accentTint: "#e3f1ff",
};

const DARK: Palette = {
  foreground: "#e8eaed",
  mutedForeground: "#9aa1ab",
  placeholder: "#6b7280",
  background: "#161b24",
  pageBackground: "#0f131a",
  border: "#2a313c",
  borderStrong: "#3a414e",
  hoverTint: "#1c2230",
  accentTint: "rgba(0,145,255,0.14)",
};

export function getQuasarStripeAppearance(theme: "light" | "dark" = "dark"): Appearance {
  const c = theme === "dark" ? DARK : LIGHT;
  return {
    theme: theme === "dark" ? "night" : "stripe",
    variables: {
      fontFamily:
        "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
      fontSizeBase: "15px",
      fontSizeSm: "13px",
      fontSizeXs: "12px",
      fontWeightNormal: "400",
      fontWeightMedium: "500",
      fontWeightBold: "600",

      colorPrimary: ACCENT,
      colorBackground: c.background,
      colorText: c.foreground,
      colorTextSecondary: c.mutedForeground,
      colorTextPlaceholder: c.placeholder,
      colorDanger: DANGER,
      colorSuccess: SUCCESS,
      colorIcon: c.mutedForeground,
      colorIconHover: c.foreground,

      borderRadius: "10px",
      spacingUnit: "4px",
      spacingGridRow: "14px",
      spacingGridColumn: "14px",

      focusBoxShadow: `0 0 0 3px ${ACCENT}33`,
      focusOutline: "none",
    },
    rules: {
      ".Label": {
        fontWeight: "500",
        fontSize: "13px",
        color: c.foreground,
        marginBottom: "6px",
      },
      ".Input": {
        border: `1px solid ${c.border}`,
        borderRadius: "10px",
        padding: "12px 14px",
        fontSize: "15px",
        backgroundColor: c.background,
        color: c.foreground,
        boxShadow: "none",
        transition: "border-color 160ms ease, box-shadow 160ms ease",
      },
      ".Input:hover": { borderColor: c.borderStrong },
      ".Input:focus": {
        borderColor: ACCENT,
        boxShadow: `0 0 0 3px ${ACCENT}26`,
      },
      ".Input--invalid": {
        borderColor: DANGER,
        boxShadow: `0 0 0 3px ${DANGER}1f`,
      },
      ".Error": { color: DANGER, fontSize: "13px", marginTop: "6px" },
      ".Tab": {
        border: `1px solid ${c.border}`,
        borderRadius: "10px",
        padding: "12px 14px",
        backgroundColor: c.background,
        transition: "border-color 160ms ease, background-color 160ms ease",
      },
      ".Tab:hover": { borderColor: c.borderStrong, backgroundColor: c.hoverTint },
      ".Tab--selected": {
        borderColor: ACCENT,
        backgroundColor: c.accentTint,
        boxShadow: "none",
      },
      ".Tab--selected:focus": {
        borderColor: ACCENT,
        boxShadow: `0 0 0 3px ${ACCENT}33`,
      },
      ".TabIcon--selected": { fill: ACCENT },
      ".TabLabel--selected": { color: c.foreground, fontWeight: "500" },
      ".Block": {
        border: `1px solid ${c.border}`,
        borderRadius: "10px",
        backgroundColor: c.background,
      },
      ".CheckboxInput--checked": {
        backgroundColor: ACCENT,
        borderColor: ACCENT,
      },
      ".AccordionItem": {
        border: `1px solid ${c.border}`,
        borderRadius: "10px",
        backgroundColor: c.background,
      },
      ".PickerItem": {
        border: `1px solid ${c.border}`,
        borderRadius: "10px",
        backgroundColor: c.background,
      },
      ".PickerItem--selected": {
        borderColor: ACCENT,
        backgroundColor: c.accentTint,
      },
    },
  };
}

