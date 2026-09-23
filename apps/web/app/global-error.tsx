"use client";

import { useEffect } from "react";
import { reportBoundaryError } from "@/lib/monitoring/report-boundary-error";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    reportBoundaryError(error, "global");
  }, [error]);

  return (
    <html lang="ar">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1rem",
          fontFamily: "system-ui, sans-serif",
          background: "#f8f6fc",
          color: "#2d1154",
        }}
      >
        <div
          style={{
            maxWidth: "28rem",
            width: "100%",
            padding: "1.5rem",
            borderRadius: "1rem",
            border: "1px solid #e8e0f0",
            background: "#fff",
            textAlign: "center",
          }}
        >
          <p style={{ fontSize: "1.5rem", margin: "0 0 0.75rem" }} aria-hidden>
            ⚠️
          </p>
          <h1 style={{ fontSize: "1.125rem", fontWeight: 700, margin: "0 0 0.5rem" }}>
            Something went wrong
          </h1>
          <p style={{ fontSize: "0.875rem", margin: "0 0 0.25rem", color: "#6b5b7a" }}>
            حدث خطأ غير متوقع
          </p>
          <p style={{ fontSize: "0.875rem", margin: "0 0 1.25rem", color: "#6b5b7a" }}>
            Please try again. If the problem continues, refresh the page or return later.
          </p>
          {process.env.NODE_ENV === "development" && error.message && (
            <p
              style={{
                fontSize: "0.75rem",
                margin: "0 0 1rem",
                padding: "0.75rem",
                borderRadius: "0.5rem",
                background: "#f3f0f8",
                textAlign: "start",
                color: "#6b5b7a",
              }}
            >
              {error.message}
            </p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            style={{
              padding: "0.75rem 1.25rem",
              fontSize: "0.875rem",
              fontWeight: 700,
              color: "#fff",
              background: "#570da4",
              border: "none",
              borderRadius: "0.75rem",
              cursor: "pointer",
            }}
          >
            Try again / إعادة المحاولة
          </button>
        </div>
      </body>
    </html>
  );
}
