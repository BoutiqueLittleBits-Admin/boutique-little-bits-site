import './globals.css'

import Header from './components/Header'
import Footer from './components/Footer'
import { CartProvider } from './components/CartContext'
import { Fraunces, Nunito_Sans, Pinyon_Script } from 'next/font/google'

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
})

const nunito = Nunito_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

const logoScript = Pinyon_Script({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-logo',
  display: 'swap',
})

export const metadata = {
  metadataBase: new URL('https://www.boutiquelittlebits.com'),
  alternates: {
    canonical: 'https://www.boutiquelittlebits.com',
  },
  title: {
    default: 'Boutique Little Bits | Curated Gifts & Joyful Surprises',
    template: '%s | Boutique Little Bits',
  },
  description: 'Shop curated gift sets, personalized friendship bracelets, spa kits, kids gifts, and unique accessories from Bella Vista, AR. Hand-picked gifts for every occasion. Free shipping over $50!',
  keywords: 'gifts, personalized gifts, curated gifts, spa kits, kids gifts, boutique, unique gifts, gift sets, personalized kids gifts, friendship bracelets, gift baskets, Bella Vista Arkansas',
  openGraph: {
    title: 'Boutique Little Bits | Curated Gifts & Joyful Surprises',
    description: 'Shop curated gift sets, personalized friendship bracelets, spa kits, kids gifts, and unique accessories. Hand-picked gifts for every occasion. Free shipping over $50!',
    url: 'https://www.boutiquelittlebits.com',
    siteName: 'Boutique Little Bits',
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Boutique Little Bits | Curated Gifts & Joyful Surprises',
    description: 'Shop curated gift sets, personalized friendship bracelets, spa kits, kids gifts, and unique accessories. Free shipping over $50!',
  },
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${nunito.variable} ${logoScript.variable}`}>
      <head><meta name="robots" content="noindex, nofollow, noarchive" /></head>
      <body>
        <CartProvider>
          <Header />
          {children}
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}

