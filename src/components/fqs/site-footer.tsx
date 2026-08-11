export function SiteFooter() {
  return (
    <footer style={{ borderTop: "1px solid var(--hairline)", marginTop: 72, paddingTop: 28, paddingBottom: 40 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
          alignItems: "baseline",
        }}
      >
        <span className="eyebrow">
          FIVEM SCHOOL <span className="sep">·</span> MEMBER GUIDES <span className="sep">·</span> VERIFIED JUNE 2026
        </span>
      </div>
    </footer>
  );
}

