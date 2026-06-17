'use client';

import { AnimatedCounter } from '@/components/landing/motion/animated-counter';
import { AuroraBackground } from '@/components/landing/motion/aurora-background';
import { FadeInWhenVisible } from '@/components/landing/motion/fade-in-when-visible';
import { Spotlight } from '@/components/landing/motion/spotlight';

const stats = [
  { value: 45, suffix: ' Yrs', label: 'Of Trust \u00B7 Since 1981' },
  { value: 52, suffix: '+', label: 'Projects Delivered' },
  { value: 2.3, suffix: ' Lakh+', label: 'Happy Families' },
  { value: 0, suffix: '%', label: 'Interest on EMI \u00B7 Always' },
];

export function StatsSection() {
  return (
    <section className="relative overflow-hidden bg-brand-navy-800 py-20">
      <AuroraBackground variant="cool" className="opacity-50" />
      <Spotlight color="rgba(245, 158, 11, 0.12)" />
      <div className="relative z-10 mx-auto max-w-7xl px-6">
        <FadeInWhenVisible>
          <h2 className="font-display text-center text-3xl font-bold tracking-tight text-white sm:text-4xl">
            A Legacy of Trust Across Telangana
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-center text-neutral-300">
            Real numbers from 45 years of serving the common man &mdash; not
            promises, but delivered projects.
          </p>
        </FadeInWhenVisible>

        <div className="mt-12 grid grid-cols-2 gap-8 md:grid-cols-4">
          {stats.map((stat, i) => (
            <FadeInWhenVisible key={stat.label} delay={i * 0.1}>
              <div className="text-center">
                <AnimatedCounter
                  target={stat.value}
                  suffix={stat.suffix}
                  className="font-display text-4xl font-bold text-white tabular-nums sm:text-5xl"
                />
                <p className="mt-2 text-sm text-neutral-400">{stat.label}</p>
              </div>
            </FadeInWhenVisible>
          ))}
        </div>
      </div>
    </section>
  );
}
