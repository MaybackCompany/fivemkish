// Blog OS — product comparison table (Conversion). Server component. Renders a
// feature matrix: the first column header is the row-label column, the rest are
// the options being compared. Boolean cells become a check/x icon; string cells
// render as text. New CSS: .blk-comparison (see manifest.newCssClasses).
import { Icon } from "@/components/blog-blocks/Icon";
import type { ComparisonBlock as ComparisonBlockT } from "@/lib/blog-blocks/types";

function Cell({ value }: { value: string | boolean }) {
  if (typeof value === "boolean") {
    return (
      <span
        className={value ? "cmp-bool yes" : "cmp-bool no"}
        role="img"
        aria-label={value ? "Yes" : "No"}
      >
        <Icon name={value ? "check" : "x"} size={15} />
      </span>
    );
  }
  return <>{value}</>;
}

export default function ComparisonBlock({ block }: { block: ComparisonBlockT }) {
  return (
    <div className="blk-comparison">
      <table>
        <thead>
          <tr>
            {block.columns.map((col, i) => (
              <th key={`${i}-${col}`} scope="col">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, r) => (
            <tr key={`${r}-${row.label}`}>
              <th scope="row">{row.label}</th>
              {row.cells.map((cell, c) => (
                <td key={c}>
                  <Cell value={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

