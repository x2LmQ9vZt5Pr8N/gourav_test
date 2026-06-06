
import type { Metadata } from 'next';
import './globals.css';
import ClientLayout from '@/components/layout/ClientLayout';
import { CartProvider } from '@/context/CartContext';
import { Agentation } from "agentation";

const siteUrl = "https://droppurity.com";
const siteTitle = "Buy Smart RO Water Purifier | 2-Yr Warranty | Droppurity";
const siteDescription = "Buy Droppurity Smart RO Water Purifier online. Premium 7-stage RO+UV+UF filtration, Active Copper & Alkaline balancing options, 2-Year no-questions warranty, and same-day service guarantee. Order today.";
const ogImageUrl = `${siteUrl}/hero.png`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: siteTitle,
    template: `%s | Droppurity`,
  },
  description: siteDescription,
  manifest: '/site.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
      { url: '/favicon/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
    ],
    apple: [
      { url: '/favicon/apple-touch-icon.png' },
    ],
  },
  keywords: [
    "buy ro water purifier",
    "buy water purifier online",
    "droppurity",
    "ro water filter for home",
    "best ro purifier for home",
    "ro purifier near me",
    "alkaline water purifier buy",
    "copper water purifier buy",
    "smart ro purifier",
    "water purifier with 2 year warranty",
    "free installation water purifier",
    "water purifier price",
    "best ro water purifier brand",
    "reverse osmosis filter",
    "kent ro",
    "livpure",
    "pureit ro",
    "aquaguard purchase",
    "smart water purifier",
    "iot water purifier",
  ],
  authors: [{ name: 'Droppurity', url: siteUrl }],
  creator: 'Drop Technologies Private Ltd',
  publisher: 'Drop Technologies Private Ltd',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    title: siteTitle,
    description: siteDescription,
    siteName: "Droppurity",
    images: [
      {
        url: ogImageUrl,
        width: 1200,
        height: 630,
        alt: 'Droppurity Buy Smart RO Water Purifier – Upto 56% Off',
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: [ogImageUrl],
    site: "@droppurity",
    creator: "@droppurity",
  },
  verification: {
    google: 'YOUR_GOOGLE_SEARCH_CONSOLE_VERIFICATION_CODE',
  },
  alternates: {
    canonical: siteUrl,
  },
  category: 'home appliances',
};

// Organization + Service + Offer JSON-LD schema
const organizationSchema = {
  "@context": "https://schema.org",
  "@type": ["Organization", "LocalBusiness"],
  "@id": `${siteUrl}/#organization`,
  "name": "Droppurity",
  "url": siteUrl,
  "logo": {
    "@type": "ImageObject",
    "url": `${siteUrl}/logo.png`,
    "width": 200,
    "height": 60,
  },
  "description": "Droppurity offers premium smart RO water purifiers with a 2-year no-questions warranty, active copper & alkaline mineral filters, and same-day installation across India.",
  "telephone": "+91-79797-84087",
  "email": "official@droppurity.in",
  "foundingDate": "2022",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "2nd cross, Vinayaka Layout, Rayasandra",
    "addressLocality": "Bengaluru",
    "postalCode": "560100",
    "addressRegion": "Karnataka",
    "addressCountry": "IN",
  },
  "areaServed": [
    { "@type": "City", "name": "Bengaluru" },
    { "@type": "City", "name": "Delhi" },
    { "@type": "City", "name": "Mumbai" },
    { "@type": "City", "name": "Hyderabad" },
    { "@type": "City", "name": "Pune" },
    { "@type": "City", "name": "Chennai" },
    { "@type": "City", "name": "Kolkata" },
    { "@type": "City", "name": "Noida" },
    { "@type": "City", "name": "Gurugram" },
    { "@type": "City", "name": "Faridabad" },
    { "@type": "City", "name": "Ghaziabad" },
    { "@type": "City", "name": "Bokaro Steel City" },
  ],
  "sameAs": [
    "https://x.com/droppurity",
    "https://linkedin.com/company/droppurity",
    "https://facebook.com/droppurity",
    "https://instagram.com/droppurity",
    "https://youtube.com/@droppurity",
  ],
  "priceRange": "₹₹",
  "hasOfferCatalog": {
    "@type": "OfferCatalog",
    "name": "RO Water Purifier Models",
    "itemListElement": [
      {
        "@type": "Offer",
        "itemOffered": {
          "@type": "Product",
          "name": "Droppurity RO+ Water Purifier",
          "description": "Advanced RO+UV+Copper purification. Ideal for standard families.",
          "brand": { "@type": "Brand", "name": "Droppurity" },
        },
        "price": "6999",
        "priceCurrency": "INR",
        "priceSpecification": { "@type": "UnitPriceSpecification", "price": "6999", "priceCurrency": "INR", "unitText": "unit" },
      },
      {
        "@type": "Offer",
        "itemOffered": {
          "@type": "Product",
          "name": "Droppurity Copper Water Purifier",
          "description": "Enriched with natural copper minerals for immunity and wellness.",
          "brand": { "@type": "Brand", "name": "Droppurity" },
        },
        "price": "8999",
        "priceCurrency": "INR",
        "priceSpecification": { "@type": "UnitPriceSpecification", "price": "8999", "priceCurrency": "INR", "unitText": "unit" },
      },
      {
        "@type": "Offer",
        "itemOffered": {
          "@type": "Product",
          "name": "Droppurity Alkaline Water Purifier",
          "description": "Restores essential minerals and provides up to 8.5 pH balance. Ideal for acidity concerns.",
          "brand": { "@type": "Brand", "name": "Droppurity" },
        },
        "price": "9999",
        "priceCurrency": "INR",
        "priceSpecification": { "@type": "UnitPriceSpecification", "price": "9999", "priceCurrency": "INR", "unitText": "unit" },
      },
    ],
  },
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${siteUrl}/#website`,
  "url": siteUrl,
  "name": "Droppurity",
  "description": siteDescription,
  "publisher": { "@id": `${siteUrl}/#organization` },
  "potentialAction": {
    "@type": "SearchAction",
    "target": { "@type": "EntryPoint", "urlTemplate": `${siteUrl}/#pricing?q={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Buy Smart RO Purifier", "item": `${siteUrl}` },
    { "@type": "ListItem", "position": 2, "name": "About Us", "item": `${siteUrl}/about` },
    { "@type": "ListItem", "position": 3, "name": "Contact Us", "item": `${siteUrl}/contact` },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
        />
      </head>
      <body className="font-body antialiased flex flex-col min-h-screen">
        <CartProvider>
          <ClientLayout>{children}</ClientLayout>
        </CartProvider>
        <Agentation />
      </body>
    </html>
  );
}
