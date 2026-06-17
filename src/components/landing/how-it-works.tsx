'use client';

import { Badge } from '@/components/ui/badge';
import { FadeInWhenVisible } from '@/components/landing/motion/fade-in-when-visible';

const steps = [
  {
    title: 'Visit the Site',
    description:
      'Free pickup and drop from Hyderabad. Walk the layout, see the CC roads, verify approvals, and choose your preferred plot — no pressure, no obligation.',
  },
  {
    title: 'Pick Your Plot',
    description:
      'Plots in 100, 150, 200 sq yd and more. Pay just ₹1 Lakh to block your plot with a temporary allotment letter. Up to 25% as initial booking.',
  },
  {
    title: 'Pay 0% EMI · Register',
    description:
      'No bank loan, no interest, no hidden fees — direct company EMI with flexible tenure. Once your milestone is hit, we complete the registration. Plot in your name.',
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-neutral-50 py-20">
      <div className="mx-auto max-w-7xl px-6">
        <FadeInWhenVisible>
          <div className="text-center">
            <Badge variant="secondary" className="text-sm">
              How to Book
            </Badge>
            <h2 className="font-display mt-4 text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
              Three Steps to Owning Your Plot
            </h2>
          </div>
        </FadeInWhenVisible>

        <div className="relative mt-16">
          {/* Connecting horizontal line — full brand gradient */}
          <div className="from-brand-red-300 via-brand-yellow-400 to-brand-navy-500 absolute top-12 right-[16.67%] left-[16.67%] hidden h-0.5 bg-gradient-to-r md:block" />

          <div className="grid grid-cols-1 gap-12 md:grid-cols-3 md:gap-8">
            {steps.map((step, i) => {
              // Step 1 red, step 2 yellow, step 3 navy — visual journey through brand.
              const themes = [
                { ring: 'ring-brand-red-100', text: 'text-brand-red-600' },
                { ring: 'ring-brand-yellow-100', text: 'text-brand-yellow-700' },
                { ring: 'ring-brand-navy-100', text: 'text-brand-navy-600' },
              ];
              const t = themes[i % themes.length];
              return (
              <FadeInWhenVisible key={step.title} delay={i * 0.2}>
                <div className="relative flex flex-col items-center text-center">
                  <div className={`${t.ring} relative z-10 flex size-24 items-center justify-center rounded-full bg-white ring-4`}>
                    <span className={`font-display ${t.text} text-3xl font-bold`}>
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="font-display mt-6 text-xl font-semibold text-neutral-900">
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-neutral-600">
                    {step.description}
                  </p>
                </div>
              </FadeInWhenVisible>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
