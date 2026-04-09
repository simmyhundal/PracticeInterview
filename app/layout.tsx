import type { Metadata } from "next";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "Practice Interview MVP",
  description: "AI mock interviews with Gemini and Airtable logging.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
