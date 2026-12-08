import { ImageResponse } from "next/og";

export const runtime = "nodejs";

export function generateImageMetadata() {
  return [
    {
      id: "48",
      size: { width: 48, height: 48 },
      contentType: "image/png",
    },
    {
      id: "96",
      size: { width: 96, height: 96 },
      contentType: "image/png",
    },
    {
      id: "192",
      size: { width: 192, height: 192 },
      contentType: "image/png",
    },
    {
      id: "512",
      size: { width: 512, height: 512 },
      contentType: "image/png",
    },
  ];
}

export default function Icon({ id }: { id: string }) {
  const size = Number(id) || 192;
  const fontSize = Math.round(size * 0.44);
  const borderWidth = Math.max(2, Math.round(size * 0.04));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#f7f5f0",
          border: `${borderWidth}px solid #1b1c20`,
          color: "#1b1c20",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontWeight: 900,
          letterSpacing: -1,
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: Math.max(4, Math.round(size * 0.12)),
            background: "#268255",
          }}
        />
        <span style={{ fontSize, lineHeight: 1 }}>YR</span>
      </div>
    ),
    {
      width: size,
      height: size,
    }
  );
}
