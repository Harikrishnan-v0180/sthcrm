import { NextRequest, NextResponse } from 'next/server';

const CRM_BASE =
  process.env.CRM_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080/api/v1';
const SERVICE_TOKEN = process.env.CRM_SERVICE_TOKEN ?? '';

async function crmFetch(path: string): Promise<unknown> {
  if (!SERVICE_TOKEN) return null;
  const res = await fetch(`${CRM_BASE}${path}`, {
    headers: { Authorization: `Bearer ${SERVICE_TOKEN}` },
    next: { revalidate: 60 },
  });
  if (!res.ok) return null;
  return res.json();
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params;

  if (!SERVICE_TOKEN) {
    return NextResponse.json({ error: 'portal_not_configured' }, { status: 503 });
  }

  const [project, towers, inventory, knowledge] = await Promise.all([
    crmFetch(`/projects/${projectId}`),
    crmFetch(`/projects/${projectId}/towers`),
    crmFetch(`/projects/${projectId}/inventory-summary`),
    crmFetch(`/projects/${projectId}/knowledge`),
  ]);

  if (!project) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  // Fetch units (first 200 for the availability map)
  const units = await crmFetch(`/projects/${projectId}/units?size=200&page=0`);

  return NextResponse.json({
    project,
    towers: towers ?? [],
    inventory: inventory ?? { totalUnits: 0, countByStatus: {} },
    knowledge: knowledge ?? null,
    units: (units as { content?: unknown[] } | null)?.content ?? [],
  });
}
