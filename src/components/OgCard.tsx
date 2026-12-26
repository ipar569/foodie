/**
 * The layout of the site's link-preview images (1200 × 630), for next/og's ImageResponse:
 * inline styles and flexbox only.
 */
export const OG_SIZE = { width: 1200, height: 630 };

export function OgCard({ kicker, title, detail }: { kicker: string; title: string; detail?: string }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "#fff7ed",
        color: "#1c1917",
      }}
    >
      <div style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>
        Foodie<span style={{ color: "#c2410c" }}>.</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 32, color: "#c2410c", fontWeight: 600 }}>{kicker}</div>
        <div
          style={{
            display: "flex",
            fontSize: title.length > 40 ? 64 : 84,
            fontWeight: 700,
            lineHeight: 1.1,
            marginTop: 12,
          }}
        >
          {title}
        </div>
        {detail && (
          <div style={{ display: "flex", fontSize: 34, color: "#57534e", marginTop: 20 }}>{detail}</div>
        )}
      </div>
    </div>
  );
}
