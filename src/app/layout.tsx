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
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..650;1,9..144,400..550&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#09090B] text-[#F4F4F5] antialiased font-sans selection:bg-sky-400/20 selection:text-white">
        {children}
      </body>
    </html>
  );
}
