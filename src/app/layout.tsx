import type { Metadata, Viewport } from "next";
import { Urbanist } from "next/font/google";
import "./globals.css";

const urbanist = Urbanist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-urbanist",
});

export const metadata: Metadata = {
  title: "Dukaan Saathi — Simple AI Operating System for Small Businesses",
  description:
    "Tell us what happened once. We take care of what needs to change. Voice & text purchase, stock, supplier khata, and due reminders.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#efefec",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="light" className={`${urbanist.variable} h-full`}>
      <body className="min-h-full font-sans antialiased selection:bg-[#111315] selection:text-[#fafafa]">
        {children}
      </body>
    </html>
  );
}
