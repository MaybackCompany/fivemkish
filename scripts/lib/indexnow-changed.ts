import {
  filterPreviousManifestUrls,
  filterSitemapUrls,
  shouldPersistIndexNowManifest,
  sitemapEntriesFromXml,
  submitUrls,
  type SubmitOptions,
  type SubmitResult,
} from "../../src/lib/indexnow";

type Submit = (
  urls: readonly string[],
  options: SubmitOptions,
) => Promise<SubmitResult>;

export interface RunChangedSitemapOptions {
  xml: string;
  previous: Record<string, string> | null;
  dryRun: boolean;
  persist: (urls: Record<string, string>) => void;
  submit?: Submit;
  info?: (message: string) => void;
  error?: (message: string) => void;
}

export interface ChangedSitemapResult {
  exitCode: 0 | 1;
  changedCount: number;
}

/**
 * Diff one validated sitemap snapshot and advance it only after every required
 * submission succeeds. Current and removed URLs retain distinct provenance.
 */
export async function runChangedSitemap({
  xml,
  previous,
  dryRun,
  persist,
  submit = submitUrls,
  info = console.info,
  error = console.error,
}: RunChangedSitemapOptions): Promise<ChangedSitemapResult> {
  const entries = sitemapEntriesFromXml(xml);
  const current = Object.fromEntries(entries);

  if (!previous) {
    if (dryRun) {
      info(
        `[indexnow] no baseline manifest found — would establish baseline of ${entries.length} URLs; submitted nothing.`,
      );
    } else {
      persist(current);
      info(
        `[indexnow] no baseline manifest found — wrote baseline of ${entries.length} URLs, submitted nothing. Run --sitemap once for a full ping.`,
      );
    }
    return { exitCode: 0, changedCount: 0 };
  }

  const changedCurrentRaw = entries
    .filter(([loc, lastmod]) => !(loc in previous) || previous[loc] !== lastmod)
    .map(([loc]) => loc);
  const removedRaw = Object.keys(previous).filter((loc) => !(loc in current));
  const rawDeltaCount = changedCurrentRaw.length + removedRaw.length;

  if (rawDeltaCount === 0) {
    if (!dryRun) persist(current);
    info("[indexnow] no changed URLs since last snapshot — nothing to submit.");
    return { exitCode: 0, changedCount: 0 };
  }

  const changedCurrent = filterSitemapUrls(changedCurrentRaw);
  const removed = filterPreviousManifestUrls(removedRaw);
  if (changedCurrent.length + removed.length === 0) {
    error(
      `[indexnow] rejected all ${rawDeltaCount} raw changed URL(s); previous manifest retained.`,
    );
    return { exitCode: 1, changedCount: 0 };
  }

  const results: SubmitResult[] = [];
  if (changedCurrent.length > 0) {
    results.push(
      await submit(changedCurrent, {
        force: true,
        dryRun,
        source: "sitemap",
      }),
    );
  }
  if (removed.length > 0) {
    results.push(
      await submit(removed, {
        force: true,
        dryRun,
        source: "previous-manifest",
      }),
    );
  }

  const canPersist = results.every((result) =>
    shouldPersistIndexNowManifest(result, dryRun),
  );
  if (canPersist) persist(current);

  const failed = results.flatMap((result) => result.results).filter((result) => !result.ok);
  const unexpectedSkip = !dryRun && results.some((result) => result.skipped !== undefined);
  if (failed.length > 0 || unexpectedSkip) {
    error(
      `[indexnow] ${failed.length || results.length} submission group(s) failed; previous manifest retained.`,
    );
    return {
      exitCode: 1,
      changedCount: changedCurrent.length + removed.length,
    };
  }

  info(
    `[indexnow] ${changedCurrent.length + removed.length} changed URL(s) since last snapshot.`,
  );
  return {
    exitCode: 0,
    changedCount: changedCurrent.length + removed.length,
  };
}
