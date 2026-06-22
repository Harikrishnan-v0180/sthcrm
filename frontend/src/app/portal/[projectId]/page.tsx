'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  MapPin,
  Calendar,
  IndianRupee,
  ChevronLeft,
  ChevronRight,
  Play,
  Copy,
  Check,
  ExternalLink,
  Compass,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { ProjectResponse, UnitResponse, UnitType } from '@/lib/api/types';

// ── Types ──────────────────────────────────────────────────────────────────

interface GalleryItem {
  url: string;
  caption?: string;
}
interface PanoramaItem {
  url: string;
  label?: string;
}

interface PortalKnowledge {
  amenities?: string[];
  highlights?: string[];
  gallery?: GalleryItem[];
  panoramas?: PanoramaItem[];
  droneImageUrl?: string;
  videoUrl?: string;
  portalDescription?: string;
  contactPhone?: string;
  contactWhatsApp?: string;
}

interface PortalData {
  project: ProjectResponse;
  towers: { id: string; name: string }[];
  inventory: { totalUnits: number; countByStatus: Record<string, number> };
  knowledge: { knowledgeJson?: string } | null;
  units: UnitResponse[];
  error?: string;
}

// ── Status palette ─────────────────────────────────────────────────────────

const STATUS_COLOR: Record<string, string> = {
  available: 'bg-emerald-500',
  blocked: 'bg-amber-400',
  held: 'bg-yellow-400',
  booked: 'bg-red-500',
  registered: 'bg-slate-700',
  cancelled: 'bg-slate-300',
};
const STATUS_LABEL: Record<string, string> = {
  available: 'Available',
  blocked: 'Blocked',
  held: 'Held',
  booked: 'Booked',
  registered: 'Registered',
  cancelled: 'Cancelled',
};

// ── 360° Panorama viewer ───────────────────────────────────────────────────

function PanoramaViewer({ panoramas }: { panoramas: PanoramaItem[] }) {
  const [idx, setIdx] = useState(0);
  const [panOffset, setPanOffset] = useState(50); // percentage
  const [isDragging, setIsDragging] = useState(false);
  const dragging = useRef(false);
  const lastX = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const current = panoramas[idx];

  const onPointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    dragging.current = true;
    lastX.current = e.clientX;
    containerRef.current?.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const delta = e.clientX - lastX.current;
    lastX.current = e.clientX;
    setPanOffset((prev) => Math.max(0, Math.min(100, prev - delta * 0.05)));
  };

  const onPointerUp = () => {
    setIsDragging(false);
    dragging.current = false;
  };

  const prev = () => setIdx((i) => (i - 1 + panoramas.length) % panoramas.length);
  const next = () => setIdx((i) => (i + 1) % panoramas.length);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setPanOffset(50);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [idx]);

  return (
    <div className="relative overflow-hidden rounded-2xl" style={{ height: 420 }}>
      {/* Panorama image — CSS drag-to-pan */}
      <div
        ref={containerRef}
        className="h-full w-full cursor-grab select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        style={{
          backgroundImage: `url(${current.url})`,
          backgroundSize: '250% 100%',
          backgroundPositionX: `${panOffset}%`,
          backgroundRepeat: 'no-repeat',
          transition: isDragging ? 'none' : 'background-position 0.15s ease',
        }}
      />

      {/* Drag hint */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/50 px-3 py-1.5 text-xs text-white/80 backdrop-blur-sm">
        <Compass size={12} />
        Drag to explore
      </div>

      {/* Label */}
      {current.label && (
        <div className="pointer-events-none absolute top-4 left-4 rounded-full bg-black/50 px-3 py-1 text-xs text-white backdrop-blur-sm">
          {current.label}
        </div>
      )}

      {/* Arrows */}
      {panoramas.length > 1 && (
        <>
          <button
            onClick={prev}
            aria-label="Previous panorama"
            className="absolute top-1/2 left-3 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={next}
            aria-label="Next panorama"
            className="absolute top-1/2 right-3 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
          >
            <ChevronRight size={18} />
          </button>
          {/* Dot indicators */}
          <div className="absolute right-4 bottom-4 flex gap-1.5">
            {panoramas.map((_, i) => (
              <button
                key={i}
                onClick={() => setIdx(i)}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  i === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/50',
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ── Image gallery ──────────────────────────────────────────────────────────

function Gallery({ items }: { items: GalleryItem[] }) {
  const [active, setActive] = useState(0);
  if (!items.length) return null;
  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl" style={{ height: 380 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={items[active].url}
          alt={items[active].caption ?? 'Project image'}
          className="h-full w-full object-cover transition-opacity duration-300"
        />
      </div>
      {items.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {items.map((img, i) => (
            <button
              key={i}
              onClick={() => setActive(i)}
              className={cn(
                'h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-all',
                i === active
                  ? 'border-neutral-900'
                  : 'border-transparent opacity-60 hover:opacity-100',
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Unit type cards ────────────────────────────────────────────────────────

function UnitTypeCards({ units }: { units: UnitResponse[] }) {
  type TypeGroup = {
    type: UnitType;
    bhk: string;
    minArea: number;
    maxArea: number;
    minPrice: number;
    maxPrice: number;
    available: number;
    total: number;
  };

  const groups = units.reduce<Map<string, TypeGroup>>((acc, u) => {
    const key = u.bhkConfig ?? u.type;
    const g = acc.get(key) ?? {
      type: u.type,
      bhk: u.bhkConfig ?? u.type,
      minArea: Infinity,
      maxArea: 0,
      minPrice: Infinity,
      maxPrice: 0,
      available: 0,
      total: 0,
    };
    g.total++;
    if (u.status === 'available') g.available++;
    if (u.carpetAreaSqft) {
      g.minArea = Math.min(g.minArea, u.carpetAreaSqft);
      g.maxArea = Math.max(g.maxArea, u.carpetAreaSqft);
    }
    if (u.currentPrice) {
      g.minPrice = Math.min(g.minPrice, u.currentPrice);
      g.maxPrice = Math.max(g.maxPrice, u.currentPrice);
    }
    acc.set(key, g);
    return acc;
  }, new Map());

  if (!groups.size) return null;

  const fmt = (n: number) =>
    n >= 1e7
      ? `₹${(n / 1e7).toFixed(1)}Cr`
      : n >= 1e5
        ? `₹${(n / 1e5).toFixed(1)}L`
        : `₹${n.toLocaleString('en-IN')}`;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[...groups.values()].map((g) => (
        <div
          key={g.bhk}
          className="rounded-2xl border border-slate-100 bg-slate-50 p-5 transition-shadow hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <h3 className="text-base font-semibold text-slate-900">{g.bhk}</h3>
            <Badge variant={g.available > 0 ? 'default' : 'secondary'} className="text-xs">
              {g.available > 0 ? `${g.available} available` : 'Sold out'}
            </Badge>
          </div>
          <div className="mt-3 space-y-1.5 text-sm text-slate-600">
            {g.minArea !== Infinity && (
              <p>
                {g.minArea === g.maxArea ? `${g.minArea}` : `${g.minArea}–${g.maxArea}`} sq.ft
                carpet
              </p>
            )}
            {g.minPrice !== Infinity && (
              <p className="font-medium text-slate-900">
                {g.minPrice === g.maxPrice
                  ? fmt(g.minPrice)
                  : `${fmt(g.minPrice)} – ${fmt(g.maxPrice)}`}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Availability legend ────────────────────────────────────────────────────

function AvailabilityBar({ countByStatus }: { countByStatus: Record<string, number> }) {
  const total = Object.values(countByStatus).reduce((a, b) => a + b, 0);
  if (!total) return null;
  return (
    <div className="space-y-3">
      <div className="flex h-5 overflow-hidden rounded-full">
        {Object.entries(countByStatus)
          .filter(([, v]) => v > 0)
          .map(([status, count]) => (
            <div
              key={status}
              title={`${STATUS_LABEL[status] ?? status}: ${count}`}
              className={cn('transition-all', STATUS_COLOR[status] ?? 'bg-slate-300')}
              style={{ width: `${(count / total) * 100}%` }}
            />
          ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {Object.entries(countByStatus)
          .filter(([, v]) => v > 0)
          .map(([status, count]) => (
            <div key={status} className="flex items-center gap-1.5 text-xs text-slate-600">
              <span
                className={cn('h-2.5 w-2.5 rounded-full', STATUS_COLOR[status] ?? 'bg-slate-300')}
              />
              {STATUS_LABEL[status] ?? status} ({count})
            </div>
          ))}
      </div>
    </div>
  );
}

// ── Placeholder section ────────────────────────────────────────────────────

function ComingSoon({ label }: { label: string }) {
  return (
    <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 text-slate-400">
      <span className="text-3xl">🏗️</span>
      <p className="text-sm font-medium">{label} — coming soon</p>
    </div>
  );
}

// ── Main portal page ───────────────────────────────────────────────────────

export default function PortalPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/api/portal/${projectId}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ error: 'fetch_failed' } as PortalData))
      .finally(() => setLoading(false));
  }, [projectId]);

  const copyLink = useCallback(() => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, []);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-neutral-900" />
      </div>
    );
  }

  if (!data || data.error === 'portal_not_configured') {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-3 text-center">
        <span className="text-4xl">🔒</span>
        <h2 className="text-lg font-semibold text-slate-800">Portal not configured</h2>
        <p className="max-w-xs text-sm text-slate-500">
          Set <code className="rounded bg-slate-100 px-1 text-xs">CRM_SERVICE_TOKEN</code> in your
          environment to enable the public portal.
        </p>
      </div>
    );
  }

  if (data.error === 'not_found') {
    return (
      <div className="flex h-96 items-center justify-center">
        <p className="text-slate-500">Project not found.</p>
      </div>
    );
  }

  const { project, inventory, units } = data;

  // Parse knowledge JSON
  let knowledge: PortalKnowledge = {};
  try {
    if (data.knowledge?.knowledgeJson) {
      knowledge = JSON.parse(data.knowledge.knowledgeJson) as PortalKnowledge;
    }
  } catch {
    /* ignore */
  }

  // Build gallery from all available image sources
  const galleryItems: GalleryItem[] = [
    ...(project.masterPlanUrl ? [{ url: project.masterPlanUrl, caption: 'Master Plan' }] : []),
    ...(knowledge.gallery ?? []),
  ];
  const panoramas: PanoramaItem[] = knowledge.panoramas ?? [];
  const amenities: string[] = knowledge.amenities ?? [];

  const fmt = (n: number) =>
    n >= 1e7
      ? `₹${(n / 1e7).toFixed(1)} Cr`
      : n >= 1e5
        ? `₹${(n / 1e5).toFixed(1)} L`
        : `₹${n.toLocaleString('en-IN')}`;

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10">
      {/* ── Hero ────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs capitalize">
              {project.status.replace('_', ' ')}
            </Badge>
            {project.reraNumber && (
              <span className="text-xs text-slate-400">RERA: {project.reraNumber}</span>
            )}
          </div>
          <h1 className="font-display text-4xl font-bold tracking-tight text-slate-900">
            {project.name}
          </h1>
          {(project.address || project.city) && (
            <div className="flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin size={14} />
              {[project.address, project.city, project.state].filter(Boolean).join(', ')}
            </div>
          )}
          {(project.pricePerSqftMin || project.pricePerSqftMax) && (
            <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <IndianRupee size={14} />
              {project.pricePerSqftMin && project.pricePerSqftMax
                ? `${project.pricePerSqftMin.toLocaleString('en-IN')} – ${project.pricePerSqftMax.toLocaleString('en-IN')} / sq.ft`
                : `${(project.pricePerSqftMin ?? project.pricePerSqftMax)!.toLocaleString('en-IN')} / sq.ft`}
            </div>
          )}
          <div className="flex gap-3 pt-1 text-xs text-slate-400">
            {project.launchDate && (
              <span className="flex items-center gap-1">
                <Calendar size={12} /> Launch: {project.launchDate}
              </span>
            )}
            {project.possessionDate && (
              <span className="flex items-center gap-1">
                <Calendar size={12} /> Possession: {project.possessionDate}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 gap-2">
          {project.brochureUrl && (
            <a
              href={project.brochureUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <ExternalLink size={14} /> Brochure
            </a>
          )}
          <button
            onClick={copyLink}
            className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700"
          >
            {copied ? (
              <>
                <Check size={14} /> Copied
              </>
            ) : (
              <>
                <Copy size={14} /> Share link
              </>
            )}
          </button>
        </div>
      </section>

      {/* ── Description ─────────────────────────────────────────────── */}
      {knowledge.portalDescription && (
        <section>
          <p className="max-w-3xl text-base leading-relaxed text-slate-600">
            {knowledge.portalDescription}
          </p>
        </section>
      )}

      {/* ── Highlights ──────────────────────────────────────────────── */}
      {(knowledge.highlights ?? []).length > 0 && (
        <section className="flex flex-wrap gap-2">
          {knowledge.highlights!.map((h, i) => (
            <span
              key={i}
              className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
            >
              ✓ {h}
            </span>
          ))}
        </section>
      )}

      {/* ── Gallery ─────────────────────────────────────────────────── */}
      {galleryItems.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-900">Gallery</h2>
          <Gallery items={galleryItems} />
        </section>
      )}

      {/* ── Virtual Tour (360°) ──────────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-slate-900">Virtual Tour</h2>
        {panoramas.length > 0 ? (
          <PanoramaViewer panoramas={panoramas} />
        ) : (
          <ComingSoon label="360° Virtual Tour" />
        )}
      </section>

      {/* ── Drone View ──────────────────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-slate-900">Aerial View</h2>
        {knowledge.droneImageUrl ? (
          <div className="overflow-hidden rounded-2xl" style={{ height: 400 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={knowledge.droneImageUrl}
              alt="Drone view"
              className="h-full w-full object-cover"
            />
          </div>
        ) : knowledge.videoUrl ? (
          <div
            className="relative overflow-hidden rounded-2xl bg-slate-900"
            style={{ height: 400 }}
          >
            <a
              href={knowledge.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-full items-center justify-center gap-3 text-white"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
                <Play size={28} className="translate-x-0.5" />
              </div>
              <span className="text-sm">Watch Video Tour</span>
            </a>
          </div>
        ) : (
          <ComingSoon label="Drone / Aerial Footage" />
        )}
      </section>

      {/* ── Unit Types ──────────────────────────────────────────────── */}
      {units.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-900">Unit Types</h2>
          <UnitTypeCards units={units} />
        </section>
      )}

      {/* ── Availability ────────────────────────────────────────────── */}
      {inventory.totalUnits > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline gap-3">
            <h2 className="text-xl font-semibold text-slate-900">Availability</h2>
            <span className="text-sm text-slate-500">{inventory.totalUnits} total units</span>
          </div>
          <AvailabilityBar countByStatus={inventory.countByStatus} />
        </section>
      )}

      {/* ── Amenities ───────────────────────────────────────────────── */}
      {amenities.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-900">Amenities</h2>
          <div className="flex flex-wrap gap-2">
            {amenities.map((a, i) => (
              <span
                key={i}
                className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5 text-sm text-slate-700"
              >
                {a}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* ── CTA ─────────────────────────────────────────────────────── */}
      <section
        id="contact"
        className="rounded-3xl bg-slate-900 px-8 py-10 text-center text-white"
      >
        <h2 className="text-2xl font-bold">Interested in {project.name}?</h2>
        <p className="mt-2 text-sm text-slate-400">
          Schedule a site visit or speak to our team today.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {knowledge.contactPhone && (
            <a
              href={`tel:${knowledge.contactPhone}`}
              className="rounded-xl bg-white px-6 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100"
            >
              Call Us
            </a>
          )}
          {knowledge.contactWhatsApp && (
            <a
              href={`https://wa.me/${knowledge.contactWhatsApp.replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-white/20 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              WhatsApp
            </a>
          )}
          {!knowledge.contactPhone && !knowledge.contactWhatsApp && (
            <p className="text-sm text-slate-400">
              Contact details will appear here once configured in the project knowledge base.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
