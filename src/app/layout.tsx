import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { isPublicIndexingEnabled } from "@/lib/seo/metadata";
import { getSiteOrigin } from "@/lib/auth/return-path";
import { ConvexAuthNextjsServerProvider } from "@/lib/convexAuth";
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
  return (
    <html data-scroll-behavior="smooth" lang="en">
      <body>
        <Suspense>
          <ConvexAuthNextjsServerProvider>
            {children}
          </ConvexAuthNextjsServerProvider>
        </Suspense>
      </body>
    </html>
  );
}
