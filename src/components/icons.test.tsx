import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { describe, expect, expectTypeOf, it } from "vitest";

import * as icons from "./icons";
import { Check, Infinity as InfinityIcon, type LucideIcon, type LucideProps } from "./icons";

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(fullPath);
    return entry.name.endsWith(".ts") || entry.name.endsWith(".tsx") ? [fullPath] : [];
  });
}

function appIconImportNames(): string[] {
  const names = new Set<string>();
  for (const file of sourceFiles(path.join(process.cwd(), "src"))) {
    const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
    for (const statement of source.statements) {
      if (
        !ts.isImportDeclaration(statement) ||
        !ts.isStringLiteral(statement.moduleSpecifier) ||
        statement.moduleSpecifier.text !== "@/components/icons" ||
        !statement.importClause?.namedBindings ||
        !ts.isNamedImports(statement.importClause.namedBindings)
      ) {
        continue;
      }
      for (const element of statement.importClause.namedBindings.elements) {
        names.add((element.propertyName ?? element.name).text);
      }
    }
  }
  return [...names].sort();
}

describe("Phosphor Lucide compatibility boundary", () => {
  it("exports every icon name used through the project boundary", () => {
    const names = appIconImportNames();
    const iconNames = names.filter((name) => name !== "LucideIcon" && name !== "LucideProps");

    expect(names.length).toBeGreaterThan(200);
    expect(iconNames.filter((name) => !(name in icons))).toEqual([]);
  });

  it("leaves no direct Lucide imports in application source", () => {
    const legacyImports = sourceFiles(path.join(process.cwd(), "src")).flatMap((file) => {
      const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
      return source.statements.filter(
        (statement) =>
          ts.isImportDeclaration(statement) &&
          ts.isStringLiteral(statement.moduleSpecifier) &&
          statement.moduleSpecifier.text === "lucide-react",
      );
    });

    expect(legacyImports).toEqual([]);
  });

  it("keeps common SVG props and Lucide type aliases compatible", () => {
    expectTypeOf(Check).toMatchTypeOf<LucideIcon>();
    expectTypeOf<LucideProps>().toMatchTypeOf<{ className?: string; "aria-label"?: string; size?: number | string }>();

    const regular = renderToStaticMarkup(
      <Check className="size-4" aria-label="Completed" size={16} />,
    );
    const bold = renderToStaticMarkup(<Check weight="bold" />);
    const infinity = renderToStaticMarkup(<InfinityIcon aria-label="Unlimited" />);

    expect(regular).toContain('class="size-4"');
    expect(regular).toContain('aria-label="Completed"');
    expect(bold).not.toBe(regular);
    expect(infinity).toContain('aria-label="Unlimited"');
  });
});
