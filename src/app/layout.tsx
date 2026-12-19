import * as React from "react";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { PromoProvider } from "@/components/providers/PromoProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { brand } from "@/config/theme";
import { cn } from "@/lib/utils";
import { BottomNav } from "@/components/layout/BottomNav";
import { FABWidget } from "@/components/layout/FABWidget";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { WrednyAssistant } from "@/components/WrednyAssistant";
import { PromoBar } from "@/components/promo/PromoBar";
import { PromoPopup } from "@/components/promo/PromoPopup";
import { GoogleTagManager, GoogleTagManagerNoScript } from "@/components/analytics/GoogleTagManager";
import { CookieConsentBanner } from "@/components/analytics/CookieConsentBanner";
import { CartSync } from "@/features/cart/CartSync";

const inter = Inter({subsets:['latin'],variable:'--font-sans'});

const description =
  "WrednyKubek — personalizowane kubki, koszulki i gadżety. Zaprojektuj swój wymarzony kubek online w kilka minut.";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ??
      process.env.NEXT_PUBLIC_APP_URL ??
      "https://wrednykubek.pl",
  ),
  title: { default: brand.name, template: `%s — ${brand.name}` },
  description,
  applicationName: brand.name,
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: brand.name,
    statusBarStyle: "default",
    startupImage: ["/wk.kubek.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/wk.kubek.png", type: "image/png" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    shortcut: "/favicon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "pl_PL",
    siteName: brand.name,
    title: brand.name,
    description,
    images: [
      {
        url: "/wk.kubek.png",
        width: 1200,
        height: 630,
        alt: brand.name,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: brand.name,
    description,
    images: ["/wk.kubek.png"],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf8f1" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1414" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pl" suppressHydrationWarning className={cn("font-sans", inter.variable)}>
      <body className="min-h-screen flex flex-col font-sans" suppressHydrationWarning>
        <GoogleTagManagerNoScript />
        <ThemeProvider>
          <PromoProvider>
          <div className="flex flex-col min-h-screen overflow-x-clip">
            <Navbar />
            <main className="flex-1 w-full max-w-full pt-20 pb-20 md:pb-0">
              <PromoBar />
              {children}
            </main>
            <div className="pb-20 md:pb-0"><Footer /></div>
          </div>
          <BottomNav />
          <FABWidget />
          <WhatsAppButton />
          <WrednyAssistant />
          <React.Suspense fallback={null}>
            <PromoPopup />
          </React.Suspense>
          <CookieConsentBanner />
          <CartSync />
          </PromoProvider>
        </ThemeProvider>
        <GoogleTagManager />
      </body>
    </html>
  );
}
