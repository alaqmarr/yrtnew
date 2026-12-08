"use client";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ reset }: GlobalErrorProps) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          backgroundColor: "var(--background)",
          color: "var(--foreground)",
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <div
          style={{
            maxWidth: "420px",
            width: "100%",
            backgroundColor: "var(--surface-wash-mid, white)",
            border: "1px solid var(--glass-card-border)",
            borderRadius: "20px",
            padding: "32px",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: "20px", fontWeight: 800, margin: "0 0 8px 0" }}>
            Yellow Ribbon Travels
          </h1>
          <p style={{ fontSize: "14px", color: "CanvasText", opacity: 0.78, margin: "0 0 20px 0", lineHeight: 1.5 }}>
            A temporary application error occurred while rendering this request.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              backgroundColor: "var(--ribbon-amber)",
              color: "var(--foreground)",
              border: "none",
              borderRadius: "10px",
              padding: "10px 20px",
              fontSize: "14px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Reload Page
          </button>
        </div>
      </body>
    </html>
  );
}
