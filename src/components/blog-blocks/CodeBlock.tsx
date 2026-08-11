import type { CodeBlock as CodeBlockT } from "@/lib/blog-blocks/types";
import CodeCopyButton from "./CodeCopyButton";

// Code block (design: .article-body pre/code with .code-copy chip). Shows an
// optional language label (top-left) and a self-contained copy button
// (top-right). The <pre>/<code> styling and .code-copy positioning already
// live in blog-os.css; only the lang label needs new CSS.
// New CSS: .blk-code-lang (small uppercase mono tag in the pre's top-left).
export default function CodeBlock({ block }: { block: CodeBlockT }): React.JSX.Element {
  const lang = block.lang?.trim();
  return (
    <pre>
      {lang && <span className="blk-code-lang" aria-hidden>{lang}</span>}
      <CodeCopyButton code={block.code} />
      <code>{block.code}</code>
    </pre>
  );
}

