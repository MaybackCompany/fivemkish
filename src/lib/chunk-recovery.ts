// Recover open tabs after a deploy.
//
// This app deploys by build-swap (a fresh `.next-build<N>` dir + pointer flip;
// see scripts/deploy.sh). The old dir's hashed chunks stop being served, so a
// tab that loaded the previous build throws a ChunkLoadError the moment it
// soft-navigates or lazy-loads a component that changed hashes ("Failed to load
// chunk ..."). The fix is to reload once and pick up the current build's HTML +
// chunks. A short time guard prevents a reload loop if the error is real and
// persistent (a genuinely broken build), so we degrade to the error UI instead
// of thrashing.

/** True when an error looks like a post-deploy stale-chunk / dynamic-import failure. */
export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  // Rejections can arrive as a bare string (event.reason) or an Error object.
  const e = typeof error === "string" ? { message: error } : (error as { name?: string; message?: string });
  const name = e.name ?? "";
  const msg = e.message ?? "";
  return (
    name === "ChunkLoadError" ||
    /Loading chunk \S+ failed/i.test(msg) ||
    /Failed to load chunk/i.test(msg) ||
    /Loading CSS chunk/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /importing a module script failed/i.test(msg) ||
    /Failed to fetch dynamically imported module/i.test(msg)
  );
}

const RELOAD_KEY = "__chunk_reload_at";
const RELOAD_GUARD_MS = 10_000;

/**
 * If `error` is a stale-chunk error, reload the page once to pick up the new
 * build. Returns true when a reload was triggered (caller should stop rendering
 * its error UI). No-ops on the server and for non-chunk errors.
 */
export function recoverFromChunkError(error: unknown): boolean {
  if (typeof window === "undefined") return false;
  if (!isChunkLoadError(error)) return false;

  const now = Date.now();
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? "0");
    // Already reloaded very recently: the chunk is genuinely gone, not just a
    // deploy race. Show the error UI rather than loop.
    if (now - last < RELOAD_GUARD_MS) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch {
    // sessionStorage blocked (private mode / cookies off): still attempt one
    // reload. Worst case is a single extra reload, never a tight loop, because
    // a truly missing chunk fails the SAME way each load and the browser's own
    // navigation throttling applies.
  }
  window.location.reload();
  return true;
}

/**
 * Install window-level listeners that auto-reload once on a stale-chunk error.
 *
 * error.tsx / global-error.tsx only catch errors thrown during React render.
 * The common post-deploy failure happens OUTSIDE render: a stale tab soft-
 * navigates or prefetches, Turbopack's async chunk loader rejects the import
 * ("Failed to load chunk ..."), and it surfaces as an `unhandledrejection`
 * (or a window `error`) that no boundary sees. These listeners close that gap.
 *
 * Reuses recoverFromChunkError, so the same one-shot sessionStorage guard caps
 * it at a single reload per stale-chunk episode — it can never loop. Returns a
 * cleanup that removes both listeners. No-ops on the server.
 *
 * ponytail: two native window listeners over any router/import-map interception
 * or service-worker cache layer. Ceiling — only catches errors that reach
 * `window`; a chunk failure fully swallowed upstream (e.g. inside a `.catch`)
 * won't fire, but those don't strand the user anyway.
 */
export function installChunkErrorReload(): () => void {
  if (typeof window === "undefined") return () => {};

  const onError = (event: ErrorEvent): void => {
    if (recoverFromChunkError(event.error)) event.preventDefault();
  };
  const onRejection = (event: PromiseRejectionEvent): void => {
    if (recoverFromChunkError(event.reason)) event.preventDefault();
  };

  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}

