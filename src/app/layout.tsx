import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OpenDesk — Ship Open Source PRs That Actually Merge",
  description:
    "Paste any GitHub repo—OpenDesk maps the codebase, matches issues to your skills, and verifies your fix locally before you push.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground antialiased selection:bg-[#FADDE1] selection:text-[#141316]">
        {children}
      </body>
    </html>
  );
}
