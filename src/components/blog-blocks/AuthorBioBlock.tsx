import type { AuthorBioBlock as AuthorBioBlockT } from "@/lib/blog-blocks/types";

// Proof & Layout — E-E-A-T author bio card (spec 3.7). Server component. Reuses
// the already-styled .author-card classes from blog-os.css. Shows the author's
// avatar image when given, otherwise initials in the accent circle.

function initialsFor(name: string, given?: string): string {
  if (given?.trim()) return given.trim().slice(0, 3).toUpperCase();
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function AuthorBioBlock({
  block,
}: {
  block: AuthorBioBlockT;
}): React.ReactElement | null {
  const name = block.name?.trim();
  if (!name) return null;

  return (
    <aside className="author-card">
      {block.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="avatar" src={block.avatar} alt={name} loading="lazy" decoding="async" />
      ) : (
        <span className="avatar" aria-hidden="true">
          {initialsFor(name, block.initials)}
        </span>
      )}
      <div>
        <div className="lbl">Written by</div>
        <div className="nm">
          {name}
          {block.role && <span> · {block.role}</span>}
        </div>
        {block.bio && <p className="bio">{block.bio}</p>}
      </div>
    </aside>
  );
}

