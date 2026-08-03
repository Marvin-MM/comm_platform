import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Innovate — Innovation Management Platform";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background:
            "linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #0f172a 100%)",
          color: "white",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ fontSize: 28, opacity: 0.85, marginBottom: 16 }}>
          Innovation Management Platform
        </div>
        <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.1 }}>
          Innovate
        </div>
        <div style={{ fontSize: 32, opacity: 0.9, marginTop: 24, maxWidth: 800 }}>
          Discover challenges. Form teams. Ship submissions.
        </div>
      </div>
    ),
    { ...size },
  );
}
