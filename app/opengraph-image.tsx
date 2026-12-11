import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "Washington vs Ezhuthachan, the final battle. Voting closes 15 December.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const anton = await readFile(join(process.cwd(), "assets/anton.woff"));
  const half = {
    display: "flex",
    flexDirection: "column" as const,
    justifyContent: "flex-end",
    width: 600,
    height: 630,
    padding: 48,
  };
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", fontFamily: "Anton", color: "#fff", position: "relative" }}>
        <div style={{ ...half, background: "linear-gradient(160deg, #1f7a3a 0%, #04160a 100%)" }}>
          <div style={{ display: "flex", fontSize: 30, letterSpacing: 10, color: "#8dfc7a" }}>ABSOLUTE</div>
          <div style={{ display: "flex", fontSize: 104, lineHeight: 1 }}>WASHINGTON</div>
        </div>
        <div style={{ ...half, alignItems: "flex-end", background: "linear-gradient(200deg, #c2570a 0%, #2a0c00 100%)" }}>
          <div style={{ display: "flex", fontSize: 30, letterSpacing: 10, color: "#ffb01f" }}>ABSOLUTE</div>
          <div style={{ display: "flex", fontSize: 104, lineHeight: 1 }}>EZHUTHACHAN</div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 530,
            top: 150,
            width: 140,
            height: 140,
            borderRadius: 70,
            background: "#fff",
            color: "#000",
            fontSize: 64,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: "rotate(-8deg)",
          }}
        >
          VS
        </div>
        <div
          style={{
            position: "absolute",
            top: 44,
            left: 0,
            width: 1200,
            display: "flex",
            justifyContent: "center",
            fontSize: 34,
            letterSpacing: 8,
          }}
        >
          THE FINAL BATTLE · VOTING CLOSES 15 DEC
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Anton", data: anton, weight: 400, style: "normal" }] },
  );
}
