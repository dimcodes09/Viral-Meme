import type { Metadata, Viewport } from "next";
import { Anton, Noto_Sans_Malayalam, Space_Grotesk } from "next/font/google";
import "./globals.css";

const display = Anton({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const body = Space_Grotesk({ subsets: ["latin"], variable: "--font-body" });
const malayalam = Noto_Sans_Malayalam({
  weight: ["700", "900"],
  subsets: ["malayalam"],
  variable: "--font-ml",
});

const title = "Washington vs Ezhuthachan — the final battle";
const description =
  "One tap. One vote. The internet settles it. Voting closes 15 December.";

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3100"),
  title,
  description,
  openGraph: { title, description, type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#070707",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${malayalam.variable}`}>
      <body>{children}</body>
    </html>
  );
}
