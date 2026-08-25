export function isLandingV3PreviewEnabled(): boolean {
  // Retained as a compatibility seam for older tests and imports. Landing V3
  // is now the canonical public homepage in every environment.
  return true;
}
