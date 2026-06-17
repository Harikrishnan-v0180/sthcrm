'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { toast, Toaster } from 'sonner';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="font-display mb-6 border-b border-neutral-200 pb-3 text-2xl font-semibold text-neutral-800">
        {title}
      </h2>
      {children}
    </section>
  );
}

function SubSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <p className="mb-3 text-xs font-semibold tracking-wide text-neutral-500 uppercase">{label}</p>
      {children}
    </div>
  );
}

export default function DesignSystemPage() {
  return (
    <div className="min-h-screen bg-neutral-50">
      <Toaster position="top-right" richColors />

      {/* Header */}
      <header className="border-b border-neutral-200 bg-white px-8 py-6">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex items-center gap-3">
            <div className="bg-brand-red-600 h-3.5 w-3.5 rounded-full" />
            <h1 className="font-display text-3xl font-bold tracking-tight text-neutral-900">
              STH-CRM Design System
            </h1>
          </div>
          <p className="mt-2 text-sm text-neutral-600">
            Visual reference for all components and tokens. Bricolage Grotesque for headings, Geist
            for body.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-8 py-10">
        {/* Color Palette */}
        <Section title="Brand Palette">
          <SubSection label="Primary — Brand Red">
            <div className="flex flex-wrap gap-3">
              {[
                { name: 'red-50', bg: 'bg-brand-red-50', hex: '#FEF2F2' },
                { name: 'red-100', bg: 'bg-brand-red-100', hex: '#FEE2E2' },
                { name: 'red-200', bg: 'bg-brand-red-200', hex: '#FECACA' },
                { name: 'red-500', bg: 'bg-brand-red-500', hex: '#EF4444' },
                { name: 'red-600', bg: 'bg-brand-red-600', hex: '#DC2626' },
                { name: 'red-700', bg: 'bg-brand-red-700', hex: '#B91C1C' },
                { name: 'red-800', bg: 'bg-brand-red-800', hex: '#991B1B' },
                { name: 'red-900', bg: 'bg-brand-red-900', hex: '#7F1D1D' },
              ].map((c) => (
                <div key={c.name} className="text-center">
                  <div className={`h-16 w-24 rounded-lg border border-neutral-200 ${c.bg}`} />
                  <p className="mt-1.5 font-mono text-[11px] text-neutral-600">{c.name}</p>
                  <p className="font-mono text-[10px] text-neutral-400">{c.hex}</p>
                </div>
              ))}
            </div>
          </SubSection>

          <SubSection label="Accent — Brand Yellow">
            <div className="flex flex-wrap gap-3">
              {[
                { name: 'yellow-50', bg: 'bg-brand-yellow-50', hex: '#FEFCE8' },
                { name: 'yellow-100', bg: 'bg-brand-yellow-100', hex: '#FEF9C3' },
                { name: 'yellow-300', bg: 'bg-brand-yellow-300', hex: '#FDE047' },
                { name: 'yellow-400', bg: 'bg-brand-yellow-400', hex: '#FACC15' },
                { name: 'yellow-500', bg: 'bg-brand-yellow-500', hex: '#EAB308' },
                { name: 'yellow-600', bg: 'bg-brand-yellow-600', hex: '#CA8A04' },
                { name: 'yellow-700', bg: 'bg-brand-yellow-700', hex: '#A16207' },
              ].map((c) => (
                <div key={c.name} className="text-center">
                  <div className={`h-16 w-24 rounded-lg border border-neutral-200 ${c.bg}`} />
                  <p className="mt-1.5 font-mono text-[11px] text-neutral-600">{c.name}</p>
                  <p className="font-mono text-[10px] text-neutral-400">{c.hex}</p>
                </div>
              ))}
            </div>
          </SubSection>

          <SubSection label="Neutrals (Stone)">
            <div className="flex flex-wrap gap-3">
              {[
                { name: 'neutral-50', bg: 'bg-neutral-50', hex: '#FAFAF9' },
                { name: 'neutral-100', bg: 'bg-neutral-100', hex: '#F5F5F4' },
                { name: 'neutral-200', bg: 'bg-neutral-200', hex: '#E7E5E4' },
                { name: 'neutral-300', bg: 'bg-neutral-300', hex: '#D6D3D1' },
                { name: 'neutral-400', bg: 'bg-neutral-400', hex: '#A8A29E' },
                { name: 'neutral-500', bg: 'bg-neutral-500', hex: '#78716C' },
                { name: 'neutral-600', bg: 'bg-neutral-600', hex: '#57534E' },
                { name: 'neutral-700', bg: 'bg-neutral-700', hex: '#44403C' },
                { name: 'neutral-800', bg: 'bg-neutral-800', hex: '#292524' },
                { name: 'neutral-900', bg: 'bg-neutral-900', hex: '#1C1917' },
              ].map((c) => (
                <div key={c.name} className="text-center">
                  <div className={`h-16 w-24 rounded-lg border border-neutral-200 ${c.bg}`} />
                  <p className="mt-1.5 font-mono text-[11px] text-neutral-600">{c.name}</p>
                  <p className="font-mono text-[10px] text-neutral-400">{c.hex}</p>
                </div>
              ))}
            </div>
          </SubSection>

          <SubSection label="Semantic">
            <div className="flex flex-wrap gap-3">
              {[
                { name: 'success-50', bg: 'bg-success-50', hex: '#F0FDF4' },
                { name: 'success-600', bg: 'bg-success-600', hex: '#16A34A' },
                { name: 'success-700', bg: 'bg-success-700', hex: '#15803D' },
                { name: 'warning-50', bg: 'bg-warning-50', hex: '#FFFBEB' },
                { name: 'warning-600', bg: 'bg-warning-600', hex: '#D97706' },
                { name: 'info-50', bg: 'bg-info-50', hex: '#EFF6FF' },
                { name: 'info-600', bg: 'bg-info-600', hex: '#2563EB' },
              ].map((c) => (
                <div key={c.name} className="text-center">
                  <div className={`h-16 w-24 rounded-lg border border-neutral-200 ${c.bg}`} />
                  <p className="mt-1.5 font-mono text-[11px] text-neutral-600">{c.name}</p>
                  <p className="font-mono text-[10px] text-neutral-400">{c.hex}</p>
                </div>
              ))}
            </div>
          </SubSection>
        </Section>

        {/* Typography */}
        <Section title="Typography">
          <SubSection label="Display — Bricolage Grotesque">
            <div className="space-y-4 rounded-lg border border-neutral-200 bg-white p-6">
              <p className="font-display text-[56px] leading-[1.05] font-semibold tracking-tight text-neutral-900">
                display-1 — 56px
              </p>
              <p className="font-display text-[44px] leading-[1.1] font-semibold tracking-tight text-neutral-900">
                display-2 — 44px
              </p>
              <p className="font-display text-[32px] leading-[1.2] font-semibold tracking-tight text-neutral-900">
                h1 — 32px Page Title
              </p>
              <p className="font-display text-[24px] leading-[1.3] font-semibold tracking-tight text-neutral-900">
                h2 — 24px Section Header
              </p>
              <p className="font-display text-[20px] leading-[1.4] font-semibold tracking-tight text-neutral-900">
                h3 — 20px Card Title
              </p>
              <p className="font-display text-[16px] leading-[1.5] font-semibold text-neutral-900">
                h4 — 16px Subsection Label
              </p>
            </div>
          </SubSection>
          <SubSection label="Body — Geist">
            <div className="space-y-3 rounded-lg border border-neutral-200 bg-white p-6">
              <p className="text-base leading-[1.6] text-neutral-900">
                body-lg — 16px Primary reading text
              </p>
              <p className="text-sm leading-[1.5] text-neutral-900">body — 14px Default UI text</p>
              <p className="text-[13px] leading-[1.45] text-neutral-600">
                body-sm — 13px Secondary info
              </p>
              <p className="text-xs font-medium text-neutral-600">caption — 12px Labels, badges</p>
              <p className="text-[11px] font-semibold tracking-wide text-neutral-500 uppercase">
                caption-xs — 11px Uppercase tags, table headers
              </p>
            </div>
          </SubSection>
          <SubSection label="Monospace — Geist Mono">
            <div className="rounded-lg border border-neutral-200 bg-white p-6">
              <p className="font-mono text-sm text-neutral-700 tabular-nums">
                LEAD-2026-00001 &nbsp; ₹45,00,000 &nbsp; 12:45:30 IST
              </p>
            </div>
          </SubSection>
        </Section>

        {/* Buttons */}
        <Section title="Buttons">
          <SubSection label="Variants">
            <div className="flex flex-wrap items-center gap-4">
              <Button variant="default">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="link">Link</Button>
              <Button disabled>Disabled</Button>
            </div>
          </SubSection>
          <SubSection label="Sizes">
            <div className="flex flex-wrap items-center gap-4">
              <Button size="sm">Small (h-8)</Button>
              <Button size="default">Default (h-10)</Button>
              <Button size="lg">Large (h-12)</Button>
            </div>
          </SubSection>
        </Section>

        {/* Inputs */}
        <Section title="Inputs">
          <div className="grid max-w-xl gap-6 rounded-lg border border-neutral-200 bg-white p-6">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-[13px] font-medium text-neutral-700">
                Email Address
              </Label>
              <Input id="email" type="email" placeholder="you@example.com" />
              <p className="text-xs text-neutral-500">Helper text goes here.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone" className="text-[13px] font-medium text-neutral-700">
                Phone Number
              </Label>
              <Input id="phone" type="tel" placeholder="+91 XXXXX-XXXXX" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="disabled" className="text-[13px] font-medium text-neutral-400">
                Disabled Input
              </Label>
              <Input id="disabled" disabled placeholder="Cannot edit" />
            </div>
          </div>
        </Section>

        {/* Cards */}
        <Section title="Cards">
          <div className="grid grid-cols-3 gap-4">
            {/* Default Card */}
            <Card>
              <CardHeader>
                <CardTitle>Default Card</CardTitle>
                <CardDescription>Standard card with neutral border</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-neutral-600">Card content goes here.</p>
              </CardContent>
            </Card>

            {/* KPI Tile */}
            <div className="rounded-xl border border-neutral-200 bg-white p-6">
              <p className="text-[11px] font-semibold tracking-wide text-neutral-500 uppercase">
                Active Leads
              </p>
              <p className="font-display mt-3 text-[40px] leading-none font-semibold tracking-tight text-neutral-900 tabular-nums">
                1,247
              </p>
              <div className="text-success-600 mt-2.5 flex items-center gap-1.5 text-[13px] font-medium">
                <span>↑</span>
                <span>12.5%</span>
                <span className="font-normal text-neutral-400">vs last month</span>
              </div>
            </div>

            {/* Hot Lead Card (Yellow Accent) */}
            <div className="border-brand-yellow-300 from-brand-yellow-50 rounded-xl border bg-gradient-to-br to-white p-6">
              <div className="flex items-center justify-between">
                <p className="text-brand-yellow-700 text-[11px] font-semibold tracking-wide uppercase">
                  Top Performer
                </p>
                <span className="bg-brand-yellow-400 text-brand-yellow-700 rounded-sm px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                  HOT
                </span>
              </div>
              <p className="font-display mt-3 text-[40px] leading-none font-semibold tracking-tight text-neutral-900 tabular-nums">
                Ravi K.
              </p>
              <p className="mt-2 text-[13px] text-neutral-600">8 bookings this month</p>
            </div>
          </div>
        </Section>

        {/* Badges */}
        <Section title="Badges">
          <SubSection label="Pipeline Stage Badges">
            <div className="flex flex-wrap gap-2">
              <span className="bg-info-50 text-info-600 rounded-sm px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                Fresh
              </span>
              <span className="rounded-sm bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-neutral-700 uppercase">
                Contacted
              </span>
              <span className="bg-brand-yellow-100 text-brand-yellow-700 rounded-sm px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                Qualified
              </span>
              <span className="bg-brand-yellow-100 text-brand-yellow-700 rounded-sm px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                Site Visit Scheduled
              </span>
              <span className="bg-brand-yellow-100 text-brand-yellow-700 rounded-sm px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                Site Visited ✓
              </span>
              <span className="bg-brand-red-100 text-brand-red-700 rounded-sm px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                Negotiation
              </span>
              <span className="bg-success-50 text-success-700 rounded-sm px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                Booked
              </span>
              <span className="rounded-sm bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-neutral-500 uppercase line-through">
                Lost
              </span>
            </div>
          </SubSection>

          <SubSection label="Temperature Badges">
            <div className="flex flex-wrap gap-2">
              <span className="bg-brand-red-100 text-brand-red-700 rounded-sm px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                🔥 Hot
              </span>
              <span className="bg-brand-yellow-100 text-brand-yellow-700 rounded-sm px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                Warm
              </span>
              <span className="bg-info-50 text-info-600 rounded-sm px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                Cold
              </span>
            </div>
          </SubSection>

          <SubSection label="shadcn Badge Variants">
            <div className="flex flex-wrap gap-2">
              <Badge variant="default">Default</Badge>
              <Badge variant="secondary">Secondary</Badge>
              <Badge variant="destructive">Destructive</Badge>
              <Badge variant="outline">Outline</Badge>
            </div>
          </SubSection>
        </Section>

        {/* Status Indicators */}
        <Section title="Status Indicators">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2 text-sm">
              <span className="bg-success-600 inline-block h-1.5 w-1.5 rounded-full" />
              Active / Connected
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="bg-brand-red-700 inline-block h-1.5 w-1.5 rounded-full" />
              Failed / Error
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="bg-brand-yellow-500 inline-block h-1.5 w-1.5 rounded-full" />
              Pending
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-neutral-400" />
              Inactive
            </div>
          </div>
        </Section>

        {/* Avatars */}
        <Section title="Avatars">
          <div className="flex items-center gap-4">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-brand-red-600 text-xs font-semibold text-white">
                RK
              </AvatarFallback>
            </Avatar>
            <Avatar className="h-10 w-10">
              <AvatarFallback className="bg-brand-red-600 text-sm font-semibold text-white">
                AP
              </AvatarFallback>
            </Avatar>
            <Avatar className="h-12 w-12">
              <AvatarFallback className="bg-brand-red-600 font-semibold text-white">
                SM
              </AvatarFallback>
            </Avatar>
            <Avatar className="h-10 w-10">
              <AvatarFallback className="bg-brand-yellow-400 text-brand-yellow-700 text-sm font-semibold">
                TL
              </AvatarFallback>
            </Avatar>
          </div>
        </Section>

        {/* Toasts */}
        <Section title="Toasts">
          <div className="flex flex-wrap gap-3">
            <Button variant="default" onClick={() => toast.success('Lead assigned to Ravi Kumar')}>
              Success Toast
            </Button>
            <Button
              variant="destructive"
              onClick={() => toast.error('Failed to save lead. Please retry.')}
            >
              Error Toast
            </Button>
            <Button
              variant="secondary"
              onClick={() => toast.info('Site visit scheduled for tomorrow 10:00 AM')}
            >
              Info Toast
            </Button>
            <Button variant="ghost" onClick={() => toast.warning('Follow-up overdue for 3 leads')}>
              Warning Toast
            </Button>
          </div>
        </Section>

        {/* Shadows */}
        <Section title="Shadows & Radius">
          <div className="flex flex-wrap gap-6">
            <div className="flex h-24 w-36 items-center justify-center rounded-sm border border-neutral-200 bg-white shadow-xs">
              <span className="text-xs text-neutral-500">radius-sm 4px</span>
            </div>
            <div className="flex h-24 w-36 items-center justify-center rounded-md border border-neutral-200 bg-white shadow-sm">
              <span className="text-xs text-neutral-500">radius-md 6px</span>
            </div>
            <div className="flex h-24 w-36 items-center justify-center rounded-lg border border-neutral-200 bg-white shadow-md">
              <span className="text-xs text-neutral-500">radius-lg 8px</span>
            </div>
            <div className="flex h-24 w-36 items-center justify-center rounded-xl border border-neutral-200 bg-white shadow-lg">
              <span className="text-xs text-neutral-500">radius-xl 12px</span>
            </div>
            <div className="flex h-24 w-36 items-center justify-center rounded-2xl border border-neutral-200 bg-white shadow-lg">
              <span className="text-xs text-neutral-500">radius-2xl 16px</span>
            </div>
          </div>
        </Section>

        {/* Spacing Reference */}
        <Section title="Spacing Scale">
          <div className="space-y-2">
            {[
              { label: '0.5 = 2px', w: 'w-[2px]' },
              { label: '1 = 4px', w: 'w-1' },
              { label: '2 = 8px', w: 'w-2' },
              { label: '3 = 12px', w: 'w-3' },
              { label: '4 = 16px', w: 'w-4' },
              { label: '6 = 24px', w: 'w-6' },
              { label: '8 = 32px', w: 'w-8' },
              { label: '12 = 48px', w: 'w-12' },
              { label: '16 = 64px', w: 'w-16' },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-4">
                <span className="w-24 font-mono text-xs text-neutral-500">{s.label}</span>
                <div className={`bg-brand-red-600 h-3 rounded-sm ${s.w}`} />
              </div>
            ))}
          </div>
        </Section>
      </main>
    </div>
  );
}
