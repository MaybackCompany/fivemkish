"use client";

import { useEffect, useRef, type ReactElement } from "react";
import { Bold, Italic, List, ListOrdered, RemoveFormatting } from "lucide-react";

import { Button } from "@/components/ui/button";
import { sanitizeHtml } from "@/lib/sanitize";

function sanitizedHtmlProps(value: string) {
  return { dangerouslySetInnerHTML: { __html: sanitizeHtml(value) } }; // frontend-design-engineer-ignore unsafe-html -- shared allowlist sanitizer.
}
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
}

type FormatCommand = "bold" | "italic" | "insertUnorderedList" | "insertOrderedList" | "removeFormat";

function normalizedHtml(element: HTMLDivElement): string {
  const html = element.innerHTML.trim();
  return html === "<br>" ? "" : sanitizeHtml(html);
}

/** Small dependency-free HTML editor for the legacy rich lesson body. */
export function RichTextEditor({ id, value, onChange, ariaLabel, className }: RichTextEditorProps): ReactElement {
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || document.activeElement === editor) return;
    const sanitized = sanitizeHtml(value);
    if (editor.innerHTML !== sanitized) editor.innerHTML = sanitized;
  }, [value]);

  function applyFormat(command: FormatCommand): void {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    document.execCommand(command);
    onChange(normalizedHtml(editor));
  }

  return (
    <div className={cn("overflow-hidden rounded-xl border border-input bg-background focus-within:ring-2 focus-within:ring-ring", className)}>
      <div className="flex items-center gap-1 border-b border-border bg-muted/40 p-1.5" role="toolbar" aria-label={`${ariaLabel} formatting`}>
        <Button type="button" variant="ghost" size="icon-xs" onClick={() => applyFormat("bold")} aria-label="Bold" title="Bold">
          <Bold className="size-3.5" aria-hidden />
        </Button>
        <Button type="button" variant="ghost" size="icon-xs" onClick={() => applyFormat("italic")} aria-label="Italic" title="Italic">
          <Italic className="size-3.5" aria-hidden />
        </Button>
        <Button type="button" variant="ghost" size="icon-xs" onClick={() => applyFormat("insertUnorderedList")} aria-label="Bulleted list" title="Bulleted list">
          <List className="size-3.5" aria-hidden />
        </Button>
        <Button type="button" variant="ghost" size="icon-xs" onClick={() => applyFormat("insertOrderedList")} aria-label="Numbered list" title="Numbered list">
          <ListOrdered className="size-3.5" aria-hidden />
        </Button>
        <Button type="button" variant="ghost" size="icon-xs" onClick={() => applyFormat("removeFormat")} aria-label="Clear formatting" title="Clear formatting">
          <RemoveFormatting className="size-3.5" aria-hidden />
        </Button>
      </div>
      <div
        ref={editorRef}
        id={id}
        role="textbox"
        aria-label={ariaLabel}
        aria-multiline="true"
        contentEditable
        suppressContentEditableWarning
        data-rich-text-editor
        onInput={(event) => onChange(normalizedHtml(event.currentTarget))}
        onBlur={(event) => {
          const sanitized = normalizedHtml(event.currentTarget);
          if (event.currentTarget.innerHTML !== sanitized) event.currentTarget.innerHTML = sanitized;
          onChange(sanitized);
        }}
        {...sanitizedHtmlProps(value)}
        className="min-h-40 px-4 py-3 text-sm leading-7 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&_a]:text-primary [&_a]:underline [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_h1]:text-2xl [&_h2]:text-xl [&_h3]:text-lg [&_h4]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_p]:my-2 [&_ul]:list-disc"
      />
    </div>
  );
}

