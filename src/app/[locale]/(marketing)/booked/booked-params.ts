/** One forwarded Cal query value to a clean, length-capped display string. */
export function firstForwardedParam(value: string | string[] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  const trimmed = first?.trim();
  return trimmed ? trimmed.slice(0, 60) : null;
}
