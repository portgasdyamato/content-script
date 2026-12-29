import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Storyframe — Picture Book Adaptation Studio",
  description:
    "Decode picture book art styles 1-to-1, structure storylines into scenes and subscenes, and craft frame-by-frame image and video prompts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..650;1,9..144,400..550&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#F8F6F1] text-[#161412] antialiased font-sans selection:bg-[#C84B28]/15 selection:text-[#161412]">
        {children}
      </body>
    </html>
  );
}
