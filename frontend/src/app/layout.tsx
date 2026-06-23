import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { Bricolage_Grotesque } from 'next/font/google';
import { Providers } from '@/components/providers';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const bricolage = Bricolage_Grotesque({
  variable: '--font-bricolage',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const SITE_URL = 'https://app.sritirumalahousing.co.in';
const SITE_NAME = 'STH-CRM';
const SITE_TAGLINE =
  'AI-powered sales CRM for Sri Tirumala Housing — leads, site visits, channel partners, telephony & WhatsApp in one workspace.';
const OG_IMAGE = '/brand/sth-banner.jpg';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'STH-CRM — Sri Tirumala Housing',
    template: '%s · STH-CRM',
  },
  description: SITE_TAGLINE,
  applicationName: SITE_NAME,
  authors: [{ name: 'The Bot Company' }],
  keywords: [
    'STH-CRM',
    'Sri Tirumala Housing',
    'real estate CRM',
    'plot booking CRM',
    'Hyderabad real estate sales',
    'AiSensy CRM',
  ],
  alternates: { canonical: SITE_URL },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: 'STH-CRM — Sri Tirumala Housing',
    description: SITE_TAGLINE,
    url: SITE_URL,
    locale: 'en_IN',
    images: [
      {
        url: OG_IMAGE,
        width: 1201,
        height: 286,
        alt: 'Sri Tirumala Housing — Sales CRM',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'STH-CRM — Sri Tirumala Housing',
    description: SITE_TAGLINE,
    images: [OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F5C518' },
    { media: '(prefers-color-scheme: dark)', color: '#0A2540' },
  ],
  colorScheme: 'light',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
