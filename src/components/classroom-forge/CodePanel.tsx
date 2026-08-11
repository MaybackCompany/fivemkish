"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

export interface CodePanelProps {
  code: string;
  language?: string;
}

export function CodePanel({ code, language = "lua" }: CodePanelProps) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-[#09090b]" aria-label={`${language} code lesson`}>
      <header className="flex h-11 items-center justify-between border-b border-white/10 px-3">
        <span className="font-mono text-xs font-semibold uppercase text-primary">{language}</span>
        <Button type="button" variant="ghost" size="sm" onClick={copyCode} className="text-zinc-300 hover:text-white">
          {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </header>
      {code ? (
        <pre className="max-h-[70vh] overflow-auto p-5 text-sm leading-6 text-zinc-200" tabIndex={0}>
          <code>{code}</code>
        </pre>
      ) : (
        <p className="px-5 py-14 text-center text-sm text-zinc-500">No code has been added to this lesson.</p>
      )}
    </section>
  );
}

