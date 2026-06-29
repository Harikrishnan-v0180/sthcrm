import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { Providers } from '@/components/providers';
import './globals.css';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
});

const SITE_URL = 'https://app.sritirumalahousing.co.in';
const SITE_NAME = 'P2-CRM';
const SITE_TAGLINE =
  'AI-powered sales CRM for P2 — leads, site visits, channel partners, telephony & WhatsApp in one workspace.';
const OG_IMAGE = '/brand/sth-banner.jpg';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'P2-CRM — P2',
    template: '%s · P2-CRM',
  },
  description: SITE_TAGLINE,
  applicationName: SITE_NAME,
  authors: [{ name: 'The Bot Company' }],
  keywords: [
    'P2-CRM',
    'P2',
    'real estate CRM',
    'plot booking CRM',
    'Hyderabad real estate sales',
    'AiSensy CRM',
  ],
  alternates: { canonical: SITE_URL },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: 'P2-CRM — P2',
    description: SITE_TAGLINE,
    url: SITE_URL,
    locale: 'en_IN',
    images: [
      {
        url: OG_IMAGE,
        width: 1201,
        height: 286,
        alt: 'P2 — Sales CRM',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'P2-CRM — P2',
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

// Runs synchronously before React hydrates — prevents a flash of incorrect
// theme class on the <html> element. Rendered inside a Server Component so
// React 19 never warns about "script tag while rendering". The script is
// inlined to the SSR HTML and executed by the browser's HTML parser before
// any React code runs.
const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem('theme')||'light';document.documentElement.classList.remove('light','dark');document.documentElement.classList.add(t==='dark'?'dark':'light')}catch(e){}`;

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
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="bg-[#F6F6F8] text-[#1d1d1f] flex min-h-full flex-col">
        {/* Theme FOUC prevention — server component <script>, no React 19 warning */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
