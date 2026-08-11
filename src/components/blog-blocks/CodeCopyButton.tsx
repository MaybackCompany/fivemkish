"use client";

import { useEffect, useRef, useState } from "react";

// Self-contained copy-to-clipboard control for a single code block (design:
// .code-copy chip, top-right of the <pre>). Resets the "Copied" state after a
// short delay. Kept tiny so the surrounding CodeBlock stays a server component.
export default function CodeCopyButton({ code }: { code: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (insecure context / denied permission): no-op.
    }
  };

  return (
    <button
      type="button"
      className="code-copy"
      onClick={copy}
      aria-label="Copy code to clipboard"
      data-copied={copied || undefined}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

