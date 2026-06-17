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

      {/* Right: brand panel — animated navy + aurora + cursor spotlight */}
      <div className="bg-brand-navy-800 relative hidden items-center justify-center overflow-hidden lg:flex lg:w-1/2">
        <AuroraBackground variant="cool" className="opacity-60" />
        <Spotlight color="rgba(245, 158, 11, 0.18)" />

        {/* Noise texture overlay — gentler over the aurora */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E\")",
          }}
        />

        {/* Yellow + red rotated bands — softer + blurred so they blend
            with the aurora instead of fighting it. */}
        <div
          className="bg-brand-yellow-400 absolute -right-28 -bottom-28 h-72 w-72 rotate-45 opacity-60 blur-[2px]"
          aria-hidden="true"
        />
        <div
          className="bg-brand-red-600 absolute -right-36 -bottom-36 h-72 w-72 rotate-45 opacity-60 blur-[2px]"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col items-center text-center text-white">
          <div className="rounded-2xl bg-white/95 p-6 shadow-2xl shadow-black/50 ring-1 ring-white/10">
            <img
              src="/brand/sth-icon.jpg"
              alt="Sri Tirumala Housing"
              className="size-40 object-contain"
            />
          </div>
          <h1 className="font-display mt-6 text-3xl leading-tight font-semibold tracking-tight">
            <ShinyText>Sri Tirumala Housing</ShinyText>
          </h1>
          <p className="mt-3 max-w-xs text-lg leading-relaxed text-white/80">
            Sales Intelligence for Indian Real Estate
          </p>
          <p className="text-brand-yellow-400 mt-2 text-xs font-semibold tracking-[0.2em] uppercase">
            Estd. 1981
          </p>
        </div>
      </div>
      <Toaster position="top-right" richColors />
    </div>
  );
}
