import { Toaster } from '@/components/ui/sonner';
import { AuroraBackground } from '@/components/landing/motion/aurora-background';
import { Spotlight } from '@/components/landing/motion/spotlight';
import { ShinyText } from '@/components/landing/motion/shiny-text';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      {/* Left: form area */}
      <div className="flex w-full flex-col justify-center px-6 py-12 lg:w-1/2 lg:px-16">
        <div className="mx-auto w-full max-w-[420px]">{children}</div>
      </div>

      {/* Right: brand panel — deep navy + indigo aurora */}
      <div className="relative hidden items-center justify-center overflow-hidden bg-[#0b1120] lg:flex lg:w-1/2">
        <AuroraBackground variant="cool" className="opacity-40" />
        <Spotlight color="rgba(99, 102, 241, 0.25)" />

        {/* Noise texture overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E\")",
          }}
        />

        {/* Indigo + violet glow orbs */}
        <div
          className="absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-indigo-600 opacity-20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="absolute -top-16 -left-16 h-64 w-64 rounded-full bg-violet-600 opacity-15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col items-center text-center text-white">
          <div className="rounded-2xl bg-white/95 p-6 shadow-2xl ring-1 shadow-black/50 ring-white/10">
            <img src="/brand/p2-logo.svg" alt="P2" className="size-40 object-contain" />
          </div>
          <h1 className="font-display mt-6 text-3xl leading-tight font-semibold tracking-tight">
            <ShinyText>P2</ShinyText>
          </h1>
          <p className="mt-3 max-w-xs text-lg leading-relaxed text-white/75">
            Sales Intelligence for Indian Real Estate
          </p>
          <p className="mt-2 text-xs font-semibold tracking-[0.2em] text-indigo-400 uppercase">
            AI-Powered · Estd. 1981
          </p>
        </div>
      </div>
      <Toaster position="top-right" richColors />
    </div>
  );
}
