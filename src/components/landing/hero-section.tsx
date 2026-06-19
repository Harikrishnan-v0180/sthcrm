'use client';

import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { AnimatedText } from '@/components/landing/motion/animated-text';
import { AuroraBackground } from '@/components/landing/motion/aurora-background';
import { DotGridBackground } from '@/components/landing/motion/dot-grid-background';
import { Users, Phone, MapPin, TrendingUp } from 'lucide-react';

export function HeroSection() {
  return (
    <section className="relative overflow-hidden pt-32 pb-20 lg:pt-40 lg:pb-28">
      <AuroraBackground variant="cool" className="opacity-60" />
      <DotGridBackground className="[mask-image:radial-gradient(ellipse_at_center,transparent_15%,black_70%)]" />
      <div className="from-brand-navy-50/40 absolute inset-0 bg-gradient-to-b to-transparent" />

      <div className="relative z-10 mx-auto max-w-7xl px-6 text-center">
        {/* Stunning glowing blur behind text */}
        <div className="pointer-events-none absolute top-0 left-1/2 -z-10 h-[400px] w-[800px] -translate-x-1/2 -translate-y-1/4 rounded-full bg-gradient-to-tr from-indigo-300/30 via-violet-200/20 to-cyan-200/30 blur-[80px] animate-pulse" />

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Badge variant="secondary" className="text-sm shadow-sm">
            Estd. 1981 · 45 Years of Trust
          </Badge>
        </motion.div>

        <AnimatedText
          text="Own a Plot With Zero Interest EMI."
          className="font-display mx-auto mt-6 max-w-4xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-7xl"
          delay={0.2}
        />

        <motion.p
          className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.6 }}
        >
          P2 has been serving 2.3 lakh+ families across Telangana since 1981 &mdash; the only
          company offering{' '}
          <span className="text-brand-navy-700 font-semibold">0% interest EMI</span> on HMDA &amp;
          RERA-approved plots. 52 projects delivered. Built for the common man.
        </motion.p>

        <motion.div
          className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 0.6 }}
        >
          <a
            href="tel:+919582122999"
            className={buttonVariants({
              size: 'lg',
              className: 'h-12 px-8 text-base shadow-lg shadow-indigo-600/25',
            })}
          >
            Talk to Sales · +91 95821 22999
          </a>
          <a
            href="#projects"
            className={buttonVariants({
              variant: 'outline',
              size: 'lg',
              className: 'h-12 px-8 text-base',
            })}
          >
            See Our Projects
          </a>
        </motion.div>

        {/* Dashboard mockup */}
        <motion.div
          className="mx-auto mt-16 max-w-5xl"
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.0, duration: 0.8, ease: 'easeOut' }}
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
            <div className="grid grid-cols-4 gap-3 rounded-xl bg-slate-50 p-6">
              {/* Mini KPI tiles — uses all three brand colors */}
              {[
                { icon: Users, label: 'Active Leads', value: '1,247', color: 'text-rose-600' },
                { icon: MapPin, label: 'Visits Today', value: '8', color: 'text-brand-navy-600' },
                { icon: Phone, label: 'Calls Made', value: '34', color: 'text-green-600' },
                {
                  icon: TrendingUp,
                  label: 'Conversion',
                  value: '12.4%',
                  color: 'text-brand-yellow-600',
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-lg border border-slate-200 bg-white p-3 text-center"
                >
                  <kpi.icon className={`mx-auto size-5 ${kpi.color}`} />
                  <p className="font-display mt-1 text-lg font-semibold text-slate-900">
                    {kpi.value}
                  </p>
                  <p className="text-[10px] text-slate-500">{kpi.label}</p>
                </div>
              ))}

              {/* Mini chart area — alternating brand red + navy bars */}
              <div className="col-span-2 flex items-end gap-1 rounded-lg border border-slate-200 bg-white p-3">
                {[40, 65, 45, 80, 55, 90, 70, 85, 60, 95, 75, 88].map((h, i) => (
                  <div
                    key={i}
                    className={`flex-1 rounded-t ${
                      i % 2 === 0 ? 'bg-rose-500/80' : 'bg-brand-navy-500/80'
                    }`}
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>

              {/* Mini pipeline — full brand spectrum */}
              <div className="col-span-2 space-y-1.5 rounded-lg border border-slate-200 bg-white p-3">
                {[
                  { label: 'New', w: '100%', color: 'bg-rose-500' },
                  { label: 'Contacted', w: '78%', color: 'bg-brand-yellow-400' },
                  { label: 'Site Visit', w: '45%', color: 'bg-brand-navy-500' },
                  { label: 'Negotiation', w: '28%', color: 'bg-brand-navy-600' },
                  { label: 'Booked', w: '12%', color: 'bg-green-600' },
                ].map((stage) => (
                  <div key={stage.label} className="flex items-center gap-2">
                    <span className="w-16 text-[9px] text-slate-500">{stage.label}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${stage.color}`}
                        style={{ width: stage.w }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
