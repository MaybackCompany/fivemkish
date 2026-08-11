/* Shared section introduction — the canonical eyebrow/title/description stack
   every landing section header uses (`.section-head` + pill eyebrow + `.t-h1`).
   Exists so no section can drift into one-off header typography again (VSL did).
   `id` lands on the <h2> for section aria-labelledby. */
import type { CSSProperties, ReactNode } from "react";

export interface SectionIntroProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  maxWidth?: string;
  className?: string;
  id?: string;
}

export function SectionIntro({
  eyebrow,
  title,
  description,
  align = "center",
  maxWidth,
  className = "",
  id,
}: SectionIntroProps) {
  const style: CSSProperties | undefined = maxWidth ? { maxWidth } : undefined;
  const alignClass = align === "left" ? " section-head--left" : "";
  return (
    <div className={`section-head reveal${alignClass} ${className}`.trim()} style={style}>
      {eyebrow != null && (
        <span className="t-eyebrow">
          <span className="dot" /> {eyebrow}
        </span>
      )}
      <h2 id={id} className="t-h1 section-head__title">
        {title}
      </h2>
      {description != null && <p>{description}</p>}
    </div>
  );
}

