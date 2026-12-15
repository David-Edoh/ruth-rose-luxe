import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ruth Rose Luxe | Hair Extensions & Accessories in Abuja",
  description: "Shop Ruth Rose Luxe hair extensions, ponytails and hair accessories in Abuja, Nigeria. Find your next style in the hair lookbook.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NG">
      <body>{children}</body>
    </html>
  );
}
