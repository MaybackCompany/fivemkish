/**
 * Reversible "FiveM-School-look" theme TEST.
 *
 * OFF unless NEXT_PUBLIC_FQS_THEME="1" — so the live look is unchanged until the
 * owner opts in. Applied ONLY to member + admin section roots via the `fqs-theme`
 * class (see fqsThemeClass); never to the landing, checkout, or blog. Flip the
 * env var and rebuild to toggle; remove it to fully revert.
 */
export const FQS_THEME_TEST = process.env.NEXT_PUBLIC_FQS_THEME === "1";

/** Returns the theme class when the test is on, else "" (no-op). */
export function fqsThemeClass(): string {
  return FQS_THEME_TEST ? "fqs-theme" : "";
}

