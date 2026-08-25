import type { ParagraphBlock as ParagraphBlockT } from "@/lib/blog-blocks/types";
import { isLaunchApprovedArticleHref } from "@/lib/content-launch-policy";
import { sanitizeHtml } from "@/lib/sanitize";

// Rich text paragraph (design: serif .article-body prose). block.html is
// sanitized again at render time so legacy imports or a compromised writer
// cannot turn stored block HTML into script/event-handler execution.
export default function ParagraphBlock({
  block,
  approvedDynamicSlugs,
}: {
  block: ParagraphBlockT;
  approvedDynamicSlugs?: ReadonlySet<string>;
}): React.JSX.Element {
  return (
    <div
      dangerouslySetInnerHTML={{
        __html: sanitizeHtml(
          block.html,
          approvedDynamicSlugs
            ? (href) => isLaunchApprovedArticleHref(href, approvedDynamicSlugs)
            : undefined,
        ),
      }}
    />
  );
}
