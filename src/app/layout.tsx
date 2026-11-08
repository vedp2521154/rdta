import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { parseThemePreference } from "@/lib/theme/preference";
import { isPublicIndexingEnabled } from "@/lib/seo/metadata";
import { getSiteOrigin } from "@/lib/auth/return-path";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Ranchi District Taekwondo Association",
    template: "%s | Ranchi District Taekwondo Association",
  },
  description:
    "Public information about Ranchi District Taekwondo Association, with verified local training and association updates.",
  metadataBase: getSiteOrigin() ? new URL(getSiteOrigin()!) : undefined,
  robots: { index: isPublicIndexingEnabled(), follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const cookieStore = await cookies();
  const theme = parseThemePreference(cookieStore.get("rdta-theme")?.value);

  return (
    <html data-scroll-behavior="smooth" data-theme={theme} lang="en">
      <body>
        <ThemeProvider initialTheme={theme}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
