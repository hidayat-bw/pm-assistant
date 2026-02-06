import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PM Assistant",
  description: "Voice-to-BRD-to-PRD workflow for product managers",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
