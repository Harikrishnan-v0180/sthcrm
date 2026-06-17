'use client';

import { MapPin, ShieldCheck, Wallet, Trees } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { FadeInWhenVisible } from '@/components/landing/motion/fade-in-when-visible';
import { MagicCard } from '@/components/landing/motion/magic-card';

// Featured projects \u2014 currently active inventory across Telangana.
// Each card opens up to show approvals + a contact link.
const features = [
  {
    icon: MapPin,
    title: 'ARKP Phase 2 \u00b7 Hyderabad-Vijayawada Highway (NH 65)',
    description:
      'Adi Ramakrishna Puram Phase 2 \u2014 HMDA approved + TS-RERA registered gated community at Tangadpally Village, Chouttuppal. Plots in 100, 150, 200 sq yd. CC roads, 24/7 security, ready for possession.',
    large: true,
  },
  {
    icon: MapPin,
    title: 'AM Nagar 3 \u00b7 Nagarjunasagar Highway',
    description:
      'Adi Madhava Nagar Phase III at Tirugandlapally Village, Nalgonda. DTCP approved + TS-RERA registered. Premier residential layout near the upcoming Mall Town area.',
    large: false,
  },
  {
    icon: MapPin,
    title: 'ALNE Ext-1 \u00b7 Yadagirigutta corridor',
    description:
      'Adi Lakshmi Narasimha Estates Extension 1. DTCP approved + TS-RERA registered. Plotted development in one of Telangana\u2019s fastest-growing belts.',
    large: false,
  },
  {
    icon: ShieldCheck,
    title: '100% Legal Safety',
    description:
      'Every project is HMDA or DTCP approved AND TS-RERA registered. Your investment is fully protected under Telangana RERA. No surprises, no disputes \u2014 ever.',
    large: false,
  },
  {
    icon: Wallet,
    title: '0% Interest EMI \u2014 Our Flagship',
    description:
      'The only company in Telangana offering 0% interest EMI for 45 years. No bank loan, no processing fees, no hidden charges. Direct company EMI with flexible tenure \u2014 that\u2019s the Sri Tirumala promise.',
    large: false,
  },
  {
    icon: Trees,
    title: 'Fully Gated Community',
    description:
      'CC roads, avenue plantation, children\u2019s play area, water supply with overhead tank, drainage, street lights, 24/7 security, jogging park, yoga zone. Everything ready, nothing pending.',
    large: true,
  },
];

export function FeatureBentoGrid() {
  return (
    <section id="projects" className="bg-white py-20">
      <div className="mx-auto max-w-7xl px-6">
        <FadeInWhenVisible>
          <div className="text-center">
            <Badge variant="secondary" className="text-sm">
              Current Projects
            </Badge>
            <h2 className="font-display mt-4 text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
              Plots Ready for Possession Across Telangana
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-neutral-600">
              Three premier developments on prime highway corridors &mdash; all
              fully approved, all on 0% interest EMI.
            </p>
          </div>
        </FadeInWhenVisible>

        <div className="mt-16 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature, i) => {
            const palettes = [
              { bg: 'bg-brand-red-50', text: 'text-brand-red-600', glow: 'rgba(220, 38, 38, 0.16)' },
              { bg: 'bg-brand-navy-50', text: 'text-brand-navy-600', glow: 'rgba(30, 64, 175, 0.16)' },
              { bg: 'bg-brand-yellow-50', text: 'text-brand-yellow-700', glow: 'rgba(245, 158, 11, 0.18)' },
            ];
            const p = palettes[i % palettes.length];
            return (
              <FadeInWhenVisible key={feature.title} delay={i * 0.08}>
                <MagicCard
                  gradientColor={p.glow}
                  gradientSize={320}
                  className={cn(
                    'h-full p-8',
                    feature.large && 'md:col-span-2 lg:col-span-2',
                  )}
                >
                  <div className="relative">
                    <div className={cn('flex size-12 items-center justify-center rounded-xl', p.bg)}>
                      <feature.icon className={cn('size-6', p.text)} />
                    </div>
                    <h3 className="font-display mt-4 text-xl font-semibold text-neutral-900">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                      {feature.description}
                    </p>
                  </div>
                </MagicCard>
              </FadeInWhenVisible>
            );
          })}
        </div>
      </div>
    </section>
  );
}
