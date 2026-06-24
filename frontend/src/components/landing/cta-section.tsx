'use client';

import { useState } from 'react';
import { Shield, CheckCircle2, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FadeInWhenVisible } from '@/components/landing/motion/fade-in-when-visible';

export function CtaSection() {
  const [phone, setPhone] = useState('');
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!phone.trim()) return;
    setSubmitted(true);
  }

  if (submitted)
    return (
      <section className="from-brand-navy-700 to-brand-navy-900 relative overflow-hidden bg-gradient-to-br py-24">
        <div className="relative mx-auto max-w-3xl px-6 text-center">
          <FadeInWhenVisible>
            <p className="text-2xl font-bold text-white">Thanks! We&rsquo;ll call you back shortly.</p>
          </FadeInWhenVisible>
        </div>
      </section>
    );

  return (
    <section className="from-brand-navy-700 to-brand-navy-900 relative overflow-hidden bg-gradient-to-br py-24">
      {/* Noise texture overlay */}
      <div
        className="absolute inset-0 opacity-5"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E\")",
        }}
      />
      {/* Brand corner accents — yellow + red diagonal slashes */}
      <div
        className="bg-brand-yellow-400 absolute -top-24 -left-24 h-72 w-72 rotate-45 opacity-25"
        aria-hidden="true"
      />
      <div
        className="bg-rose-600 absolute -right-24 -bottom-24 h-72 w-72 rotate-45 opacity-30"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-3xl px-6 text-center">
        <FadeInWhenVisible>
          <h2 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Ready to Own a Plot? Let&rsquo;s Talk.
          </h2>
          <p className="mt-6 text-lg text-white/80">
            Free site visit · Free pickup from Hyderabad · No obligation. Our
            team responds within 30 minutes.
          </p>

          {/* Phone CTA */}
          <form onSubmit={handleSubmit} className="mx-auto mt-10 flex max-w-md flex-col gap-3 sm:flex-row">
            <Input
              type="tel"
              placeholder="Your mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-12 border-white/20 bg-white/10 text-white placeholder:text-white/50 focus-visible:border-white/50 focus-visible:ring-white/25"
            />
            <Button
              type="submit"
              size="lg"
              className="bg-brand-yellow-400 text-brand-navy-800 hover:bg-brand-yellow-300 h-12 shrink-0 px-8 font-semibold"
            >
              Request Callback
            </Button>
          </form>

          <p className="mt-4 text-sm text-white/70">
            or call us now —{' '}
            <a
              href="tel:+919582122999"
              className="text-brand-yellow-400 hover:text-brand-yellow-300 font-semibold"
            >
              +91 95821 22999
            </a>
          </p>

          {/* Trust badges */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-sm text-white/60">
            <span className="flex items-center gap-1.5">
              <Shield className="size-4" />
              HMDA / DTCP / TS-RERA Approved
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4" />
              45 Years · 52 Projects
            </span>
            <span className="flex items-center gap-1.5">
              <Zap className="size-4" />
              0% Interest EMI
            </span>
          </div>
        </FadeInWhenVisible>
      </div>
    </section>
  );
}
