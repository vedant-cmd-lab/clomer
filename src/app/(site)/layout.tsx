import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "../globals.css";
import "../ssl.css";

/* The source loads Inter 400–900 from Google Fonts; next/font self-hosts the same family. */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
});

const title = "School Sports League 2027 (SSL’27) | 50 schools, 10 sports, Bengaluru";
const description =
  "School Sports League 2027 brings 50 of India’s top schools to Bengaluru from 9 to 12 January 2027, to compete in 10 sports for the Baton of Pride. Hosted by Masters’ Union.";

export const metadata: Metadata = {
  title,
  description,
  icons: {
    icon: [
      { url: "/sites/ssl/assets/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/sites/ssl/assets/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: "/sites/ssl/assets/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: "School Sports League",
    locale: "en_IN",
    title,
    description,
    images: [{ url: "/sites/ssl/assets/share.jpg", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/sites/ssl/assets/share.jpg"] },
};

export const viewport: Viewport = { themeColor: "#2A3ED7" };

/* Runs before first paint, as on the source: motion (and the opening cover) only when the visitor allows it. */
const motionFlag =
  'if(!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("js-motion","cover-on")';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN" data-ink="light" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: motionFlag }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
