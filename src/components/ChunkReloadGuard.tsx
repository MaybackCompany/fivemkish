"use client";

import { useEffect } from "react";
import { installChunkErrorReload } from "@/lib/chunk-recovery";

/**
 * Mounts once at the app root to auto-reload a stale tab after a build-swap
 * deploy. Renders nothing; it only installs the window-level chunk-error
 * listeners that catch failures escaping the React error boundaries.
 */
export function ChunkReloadGuard(): null {
  useEffect(() => installChunkErrorReload(), []);
  return null;
}

export default ChunkReloadGuard;

