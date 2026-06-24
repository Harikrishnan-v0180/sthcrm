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
      <h2 className="font-display mb-6 border-b border-border pb-3 text-2xl font-semibold text-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

function SubSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <p className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      {children}
    </div>
  );
}

export default function DesignSystemPage() {
  return (
    <div className="min-h-screen bg-background">
      <Toaster position="top-right" richColors />

      {/* Header */}
      <header className="border-b border-border bg-card px-8 py-6">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex items-center gap-3">
            <div className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: '#5B5CEB' }} />
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
              STH CRM Design System
            </h1>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Visual reference for all components and tokens. Satoshi for body, Clash Display for headings.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-8 py-10">
        {/* Color Palette */}
        <Section title="Brand Palette">
          <SubSection label="Primary — Purple Blue">
            <div className="flex flex-wrap gap-3">
              {[
                { name: 'primary', hex: '#5B5CEB' },
                { name: 'primary-foreground', hex: '#FFFFFF' },
                { name: 'accent', hex: '#FF8557' },
                { name: 'accent-foreground', hex: '#FFFFFF' },
                { name: 'success', hex: '#16A34A' },
                { name: 'warning', hex: '#D97706' },
                { name: 'info', hex: '#2563EB' },
                { name: 'destructive', hex: '#EF4444' },
              ].map((c) => (
                <div key={c.name} className="text-center">
                  <div
                    className="h-16 w-24 rounded-lg border border-border"
                    style={{ backgroundColor: c.hex }}
                  />
                  <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">{c.name}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">{c.hex}</p>
                </div>
              ))}
            </div>
          </SubSection>

          <SubSection label="Light Backgrounds">
            <div className="flex flex-wrap gap-3">
              {[
                { name: 'background', hex: '#F6F6F8' },
                { name: 'card', hex: '#FFFFFF' },
                { name: 'secondary', hex: '#F0F0F2' },
                { name: 'muted', hex: '#F0F0F2' },
              ].map((c) => (
                <div key={c.name} className="text-center">
                  <div
                    className="h-16 w-24 rounded-lg border border-border"
                    style={{ backgroundColor: c.hex }}
                  />
                  <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">{c.name}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">{c.hex}</p>
                </div>
              ))}
            </div>
          </SubSection>

          <SubSection label="Chart Colors">
            <div className="flex flex-wrap gap-3">
              {[
                { name: 'chart-1', hex: '#5B5CEB' },
                { name: 'chart-2', hex: '#FF8557' },
                { name: 'chart-3', hex: '#71D68B' },
                { name: 'chart-4', hex: '#FFD166' },
                { name: 'chart-5', hex: '#EF476F' },
              ].map((c) => (
                <div key={c.name} className="text-center">
                  <div
                    className="h-16 w-24 rounded-lg border border-border"
                    style={{ backgroundColor: c.hex }}
                  />
                  <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">{c.name}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">{c.hex}</p>
                </div>
              ))}
            </div>
          </SubSection>
        </Section>

        {/* Typography */}
        <Section title="Typography">
          <SubSection label="Display — Clash Display">
            <div className="space-y-4 rounded-lg border border-border bg-card p-6">
              <p className="font-display text-[56px] leading-[1.05] font-semibold tracking-tight text-foreground">
                display-1 — 56px
              </p>
              <p className="font-display text-[44px] leading-[1.1] font-semibold tracking-tight text-foreground">
                display-2 — 44px
              </p>
              <p className="font-display text-[32px] leading-[1.2] font-semibold tracking-tight text-foreground">
                h1 — 32px Page Title
              </p>
              <p className="font-display text-[24px] leading-[1.3] font-semibold tracking-tight text-foreground">
                h2 — 24px Section Header
              </p>
              <p className="font-display text-[20px] leading-[1.4] font-semibold tracking-tight text-foreground">
                h3 — 20px Card Title
              </p>
              <p className="font-display text-[16px] leading-[1.5] font-semibold text-foreground">
                h4 — 16px Subsection Label
              </p>
            </div>
          </SubSection>
          <SubSection label="Body — Satoshi">
            <div className="space-y-3 rounded-lg border border-border bg-card p-6">
              <p className="text-base leading-[1.6] text-foreground">body-lg — 16px Primary reading text</p>
              <p className="text-sm leading-[1.5] text-foreground">body — 14px Default UI text</p>
              <p className="text-[13px] leading-[1.45] text-muted-foreground">body-sm — 13px Secondary info</p>
              <p className="text-xs font-medium text-muted-foreground">caption — 12px Labels, badges</p>
              <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">caption-xs — 11px Uppercase tags, table headers</p>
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
          <div className="grid max-w-xl gap-6 rounded-lg border border-border bg-card p-6">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-[13px] font-medium text-foreground">Email Address</Label>
              <Input id="email" type="email" placeholder="you@example.com" />
              <p className="text-xs text-muted-foreground">Helper text goes here.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone" className="text-[13px] font-medium text-foreground">Phone Number</Label>
              <Input id="phone" type="tel" placeholder="+91 XXXXX-XXXXX" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="disabled" className="text-[13px] font-medium text-muted-foreground">Disabled Input</Label>
              <Input id="disabled" disabled placeholder="Cannot edit" />
            </div>
          </div>
        </Section>

        {/* Cards */}
        <Section title="Cards">
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Default Card</CardTitle>
                <CardDescription>Standard shadcn card</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">Card content goes here.</p>
              </CardContent>
            </Card>

            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Active Leads
              </p>
              <p className="font-display mt-3 text-[40px] leading-none font-semibold tracking-tight text-foreground tabular-nums">
                1,247
              </p>
              <div className="mt-2.5 flex items-center gap-1.5 text-[13px] font-medium text-success">
                <span>↑</span>
                <span>12.5%</span>
                <span className="font-normal text-muted-foreground">vs last month</span>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-gradient-to-br from-[#FF8557]/10 to-card p-6">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold tracking-wide text-accent uppercase">
                  Top Performer
                </p>
                <Badge variant="default">HOT</Badge>
              </div>
              <p className="font-display mt-3 text-[40px] leading-none font-semibold tracking-tight text-foreground tabular-nums">
                Ravi K.
              </p>
              <p className="mt-2 text-[13px] text-muted-foreground">8 bookings this month</p>
            </div>
          </div>
        </Section>

        {/* Badges */}
        <Section title="Badges">
          <SubSection label="Pipeline Stage Badges">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-sm bg-info/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-info uppercase">Fresh</span>
              <span className="rounded-sm bg-secondary px-2 py-0.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Contacted</span>
              <span className="rounded-sm bg-warning/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-warning uppercase">Qualified</span>
              <span className="rounded-sm bg-warning/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-warning uppercase">Site Visit Scheduled</span>
              <span className="rounded-sm bg-success/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-success uppercase">Booked</span>
              <span className="rounded-sm bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-destructive uppercase line-through">Lost</span>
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
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-success" />
              Active / Connected
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-destructive" />
              Failed / Error
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-warning" />
              Pending
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-muted-foreground" />
              Inactive
            </div>
          </div>
        </Section>

        {/* Avatars */}
        <Section title="Avatars">
          <div className="flex items-center gap-4">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">RK</AvatarFallback>
            </Avatar>
            <Avatar className="h-10 w-10">
              <AvatarFallback className="bg-primary text-sm font-semibold text-primary-foreground">AP</AvatarFallback>
            </Avatar>
            <Avatar className="h-12 w-12">
              <AvatarFallback className="bg-primary font-semibold text-primary-foreground">SM</AvatarFallback>
            </Avatar>
            <Avatar className="h-10 w-10">
              <AvatarFallback className="bg-accent text-sm font-semibold text-accent-foreground">TL</AvatarFallback>
            </Avatar>
          </div>
        </Section>

        {/* Toasts */}
        <Section title="Toasts">
          <div className="flex flex-wrap gap-3">
            <Button variant="default" onClick={() => toast.success('Lead assigned to Ravi Kumar')}>
              Success Toast
            </Button>
            <Button variant="destructive" onClick={() => toast.error('Failed to save lead. Please retry.')}>
              Error Toast
            </Button>
            <Button variant="secondary" onClick={() => toast.info('Site visit scheduled for tomorrow 10:00 AM')}>
              Info Toast
            </Button>
            <Button variant="ghost" onClick={() => toast.warning('Follow-up overdue for 3 leads')}>
              Warning Toast
            </Button>
          </div>
        </Section>

        {/* Shadows & Radius */}
        <Section title="Shadows & Radius">
          <div className="flex flex-wrap gap-6">
            {[
              { label: 'xs / sm 4px', cls: 'shadow-xs' },
              { label: 'sm / md 6px', cls: 'shadow-sm' },
              { label: 'md / lg 8px', cls: 'shadow-md' },
              { label: 'lg / xl 12px', cls: 'shadow-lg' },
              { label: 'xl / 2xl 16px', cls: 'shadow-xl' },
            ].map((s) => (
              <div
                key={s.label}
                className={`flex h-24 w-36 items-center justify-center rounded-xl border border-border bg-card ${s.cls}`}
              >
                <span className="text-xs text-muted-foreground">{s.label}</span>
              </div>
            ))}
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
                <span className="w-24 font-mono text-xs text-muted-foreground">{s.label}</span>
                <div className="h-3 rounded-sm bg-primary" style={{ width: s.w }} />
              </div>
            ))}
          </div>
        </Section>
      </main>
    </div>
  );
}
