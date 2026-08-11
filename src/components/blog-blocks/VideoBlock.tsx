import type { VideoBlock as VideoBlockT } from "@/lib/blog-blocks/types";

// Video embed (design: 16/9 figure). YouTube uses a privacy-enhanced iframe
// built from the video id (accepts a bare id, watch?v=, youtu.be/, or /embed/
// URL); "file" uses a native <video> with optional poster. Server component.
// New CSS: .blk-video (+ .blk-video .frame for the 16/9 aspect box, figcaption).

function youtubeId(input: string): string {
  const trimmed = input.trim();
  const patterns = [
    /[?&]v=([\w-]{11})/,
    /youtu\.be\/([\w-]{11})/,
    /\/embed\/([\w-]{11})/,
    /\/shorts\/([\w-]{11})/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m?.[1]) return m[1];
  }
  // Bare id fallback.
  return /^[\w-]{11}$/.test(trimmed) ? trimmed : trimmed;
}

export default function VideoBlock({ block }: { block: VideoBlockT }): React.JSX.Element {
  return (
    <figure className="blk-video">
      <div className="frame">
        {block.provider === "youtube" ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${youtubeId(block.url)}`}
            title={block.caption ?? "Video"}
            loading="lazy"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <video controls preload="metadata" poster={block.poster}>
            <source src={block.url} />
          </video>
        )}
      </div>
      {block.caption && <figcaption>{block.caption}</figcaption>}
    </figure>
  );
}

