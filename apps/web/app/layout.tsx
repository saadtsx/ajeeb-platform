import type { Metadata, Viewport } from "next";
import { getAppUrl } from "@/lib/env/public";

const appUrl = getAppUrl();

export const metadata: Metadata = {
  title: {
    default: "Ajeeb — عجيب",
    template: "%s | Ajeeb",
  },
  description: "Saudi hyperlocal marketplace — order from neighborhood stores",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Ajeeb",
  },
  openGraph: {
    type: "website",
    locale: "ar_SA",
    alternateLocale: ["en_US"],
    url: appUrl,
    siteName: "Ajeeb",
    title: "Ajeeb — عجيب",
    description: "Saudi hyperlocal marketplace — order from neighborhood stores",
  },
  twitter: {
    card: "summary",
    title: "Ajeeb — عجيب",
    description: "Saudi hyperlocal marketplace — order from neighborhood stores",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#570DA4",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
