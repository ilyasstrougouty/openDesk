import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OpenDesk — Verified OSS Contribution Studio",
  description:
    "A verified, agentic contribution workbench for Open Source powered by headless Codex.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-background text-foreground antialiased selection:bg-brand/25 selection:text-foreground">
        {children}
      </body>
    </html>
  );
}
