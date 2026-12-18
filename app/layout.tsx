import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CartProvider } from "@/components/cart/CartProvider";
import CartDrawer from "@/components/cart/CartDrawer";
import { parcelShippingCents } from "@/lib/server/parcel-rate";
import { splitEnabled } from "@/lib/server/split-checkout";
import { SITE_URL } from "@/lib/site-url";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "BT Engine Lab — Laboratory Equipment Supplier",
    template: "%s | BT Engine Lab — Laboratory Equipment",
  },
  description:
    "BT Engine Lab LLC supplies microscopes, centrifuges, incubators, pipettors, and bench instruments for research, clinical, and teaching labs. Based in Woodland Hills, CA.",
  keywords: [
    "lab equipment supplier",
    "laboratory microscopes",
    "laboratory centrifuges",
    "laboratory incubators",
    "pipettors",
    "Woodland Hills lab equipment",
  ],
  authors: [{ name: "BT Engine Lab LLC" }],
  creator: "BT Engine Lab LLC",
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "BT Engine Lab",
  },
  robots: {
    index: true,
    follow: true,
  },
};

const localBusinessJsonLd = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "BT Engine Lab LLC",
  description:
    "Laboratory equipment supplier — microscopes, centrifuges, incubators, pipettors, and bench instruments for research, clinical, and teaching labs.",
  url: SITE_URL,
  telephone: "+13477773990",
  address: {
    "@type": "PostalAddress",
    streetAddress: "6200 Variel Ave",
    addressLocality: "Woodland Hills",
    addressRegion: "CA",
    postalCode: "91367",
    addressCountry: "US",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 34.1833,
    longitude: -118.5994,
  },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "09:00",
      closes: "18:00",
    },
  ],
  sameAs: [],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd) }}
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <CartProvider
          parcelShippingCents={parcelShippingCents(process.env.PARCEL_SHIPPING_CENTS)}
          splitEnabled={splitEnabled()}
        >
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
