import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import { AppProviders } from "@/components/app-providers";
import { themeBootstrapScript } from "@/lib/theme";
import { socialCardPath } from "@/lib/social/pages";
import { getSiteOrigin } from "@/lib/origin";
import { isSearchIndexingEnabled } from "@/lib/seo";
import { getSiteConfiguration } from "@/lib/site-settings";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  display: "swap",
});

const indexingEnabled = isSearchIndexingEnabled();

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f5ee" },
    { media: "(prefers-color-scheme: dark)", color: "#111713" },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const { publication } = await getSiteConfiguration();
  return {
    metadataBase: new URL(getSiteOrigin()),
    title: {
      default: `${publication.name} | ${publication.region} & ${publication.state} News`,
      template: `%s | ${publication.shortName}`,
    },
    description: publication.description,
    applicationName: publication.name,
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: publication.shortName,
    },
    icons: {
      icon: [
        { url: "/favicon", type: "image/png", sizes: "64x64" },
        {
          url: "/assets/brand/v1/app-icon-192.png",
          type: "image/png",
          sizes: "192x192",
        },
      ],
      apple: [
        {
          url: "/assets/brand/v1/apple-touch-icon.png",
          type: "image/png",
          sizes: "180x180",
        },
      ],
    },
    creator: publication.name,
    publisher: publication.name,
    referrer: "origin-when-cross-origin",
    formatDetection: { telephone: false, address: false, email: false },
    alternates: {
      types: { "application/rss+xml": "/feed.xml" },
    },
    keywords: [
      "local news",
      "Middlesex County news",
      "New Jersey news",
      "New Brunswick",
      "NJ high school sports",
      "Statehouse",
      "local government",
    ],
    // Only for pages with nothing public to show, such as sign-in. Every public page writes its own.
    openGraph: { type: "website", locale: "en_US", siteName: publication.name, title: publication.name, description: publication.description, images: [{ url: socialCardPath("page", "home"), width: 1200, height: 630, alt: `${publication.name}. ${publication.tagline}` }] },
    twitter: { card: "summary_large_image", title: publication.name, description: publication.description, images: [socialCardPath("page", "home")] },
    robots: {
      index: indexingEnabled,
      follow: indexingEnabled,
      googleBot: {
        index: indexingEnabled,
        follow: indexingEnabled,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    verification: {
      google: process.env.GOOGLE_SITE_VERIFICATION,
      other: process.env.BING_SITE_VERIFICATION
        ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION }
        : undefined,
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body id="page-top" className="min-h-full flex flex-col">
        <AppProviders
          clerkEnabled={Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)}
        >
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
