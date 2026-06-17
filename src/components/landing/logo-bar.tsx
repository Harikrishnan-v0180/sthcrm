'use client';

import { Building2, ShieldCheck, Award, BadgeCheck, MapPin } from 'lucide-react';
import { Marquee } from '@/components/landing/motion/marquee';

// Trust badges — what gives Sri Tirumala its 45-year credibility.
// Pulled together in a marquee with a mirrored reflection so it reads
// like a polished partner strip without needing real logos.
const badges: { icon: typeof Building2; label: string; sub: string }[] = [
  { icon: ShieldCheck, label: 'HMDA Approved', sub: 'All Projects' },
  { icon: BadgeCheck, label: 'TS-RERA Registered', sub: 'Fully Compliant' },
  { icon: Award, label: '45 Years of Trust', sub: 'Estd. 1981' },
  { icon: Building2, label: '52 Projects Delivered', sub: 'Across Telangana' },
  { icon: MapPin, label: 'Highway Corridors', sub: 'NH 65 / Nagarjunasagar / Yadagirigutta' },
  { icon: ShieldCheck, label: 'DTCP Approved', sub: 'Layout-Plan Certified' },
  { icon: Award, label: '2.3 Lakh+ Families', sub: 'Served & Trusted' },
];

function Pill({ b }: { b: (typeof badges)[number] }) {
  const Icon = b.icon;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-5 py-3 shadow-sm">
      <div className="bg-brand-navy-50 text-brand-navy-700 flex size-9 items-center justify-center rounded-xl">
        <Icon className="size-5" />
      </div>
      <div>
        <p className="text-[13px] font-semibold whitespace-nowrap text-neutral-900">
          {b.label}
        </p>
        <p className="text-[11px] whitespace-nowrap text-neutral-500">
          {b.sub}
        </p>
      </div>
    </div>
  );
}

export function LogoBar() {
  return (
    <section className="border-y border-neutral-100 bg-neutral-50 py-12">
      <div className="mx-auto max-w-7xl px-6">
        <p className="text-center text-sm font-medium tracking-wide text-neutral-500 uppercase">
          Built on trust · Approved by every authority that matters
        </p>
      </div>

      {/* Real marquee */}
      <Marquee className="mt-8" speed={28}>
        {badges.map((b) => (
          <div key={b.label} className="px-3">
            <Pill b={b} />
          </div>
        ))}
      </Marquee>

      {/* Reflection — same marquee in reverse, scaled-Y -1, and faded with
          a top→transparent mask so it reads as a glossy floor under the
          actual badges. */}
      <div
        className="relative -mt-1 h-12 overflow-hidden opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]"
        aria-hidden="true"
      >
        <div className="-scale-y-100">
          <Marquee speed={28} reverse pauseOnHover={false}>
            {badges.map((b) => (
              <div key={`r-${b.label}`} className="px-3">
                <Pill b={b} />
              </div>
            ))}
          </Marquee>
        </div>
      </div>
    </section>
  );
}
