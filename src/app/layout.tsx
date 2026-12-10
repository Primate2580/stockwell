import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { defaultBrand } from "@/config/brand";

export const metadata: Metadata = {
  title: { default: defaultBrand.name, template: `%s · ${defaultBrand.name}` },
  description: defaultBrand.tagline,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
    <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
