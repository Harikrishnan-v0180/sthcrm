import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Property Portal — P2',
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      {/* Minimal brand header */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/p2-logo.svg" alt="P2" className="h-8 w-8 rounded-lg object-cover" />
            <span className="text-sm font-semibold text-slate-800">P2</span>
          </div>
          <a
            href="#contact"
            className="rounded-full bg-slate-900 px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-700"
          >
            Contact Us
          </a>
        </div>
      </header>
      <main>{children}</main>
      <footer className="mt-16 border-t border-slate-100 py-8 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} P2 · RERA registered
      </footer>
    </div>
  );
}
