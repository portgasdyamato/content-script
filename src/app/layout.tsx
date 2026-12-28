import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Storyframe — Picture Books to Video Prompts",
  description:
    "Digitize picture books, preserve art style 1-to-1, generate frame, scene, and transition prompts, and render style-locked frames with OpenRouter.",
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
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..600&family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#FAF7F2] text-[#1E1A16] antialiased font-sans selection:bg-[#D45530]/20 selection:text-[#1E1A16]">
        {children}
      </body>
    </html>
  );
}
