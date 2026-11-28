import type { Metadata } from "next";
// @ts-ignore - Next.js handles the global stylesheet import.
import "./globals.css";

export const metadata: Metadata = {
  title: "Smart Donation System",
  description: "AI-Driven Item Detection",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}