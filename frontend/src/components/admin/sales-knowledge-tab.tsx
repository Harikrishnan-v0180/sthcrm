'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Save, ChevronDown, Loader2, CheckCircle2, Sparkles } from 'lucide-react';
import { projectsApi } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

/**
 * Each section maps 1:1 to docs/PROJECT_ONBOARDING_QUESTIONNAIRE.md. The
 * shape is intentionally flat — each section has one big textarea for now;
 * sub-fields land in v2 once the team uses it and tells us what structure
 * they actually need.
 */
type Knowledge = {
  projectDetails: string;
  customerProfile: string;
  salesProcess: string;
  commonQuestions: string;
  commonObjections: string;
  siteVisitConversion: string;
  competitorComparison: string;
  whatsappTemplates: string;
  aiMentorBehavior: string;
  trainingMaterials: string;
};

const EMPTY: Knowledge = {
  projectDetails: '',
  customerProfile: '',
  salesProcess: '',
  commonQuestions: '',
  commonObjections: '',
  siteVisitConversion: '',
  competitorComparison: '',
  whatsappTemplates: '',
  aiMentorBehavior: '',
  trainingMaterials: '',
};

const SECTIONS: Array<{
  key: keyof Knowledge;
  number: number;
  title: string;
  description: string;
  placeholder: string;
}> = [
  {
    key: 'projectDetails',
    number: 1,
    title: 'Project Details',
    description:
      'Name, location, property type, unit sizes, starting price, booking amount, payment plan, approvals (HMDA/DTCP/RERA #), possession timeline, top 5 amenities, top 5 selling points.',
    placeholder:
      '• Full name: ARKP Phase 2 (Adi Ramakrishna Puram Phase 2)\n• Location: Tangadpally Village, Chouttuppal, NH-65\n• Property type: Open plots in gated community\n• Sizes: 100, 150, 200 sq yd\n• Starting price: ₹X per sq yd\n• Booking amount: ₹1 Lakh\n• Payment plan: 0% interest EMI\n• Approvals: HMDA + TS-RERA P02000008165\n• Possession: Ready\n• Amenities: CC roads, security, water, …\n• USPs: 0% EMI, 45-yr trust, …',
  },
  {
    key: 'customerProfile',
    number: 2,
    title: 'Customer Profile',
    description:
      'Typical buyer, budget range, top source cities, what customers want, what makes a high-potential lead, hot/warm/cold criteria.',
    placeholder:
      '• Typical buyer: Middle-class salaried, small biz owners, NRIs\n• Budget: ₹20L–₹90L\n• Top cities: Hyderabad, Secunderabad, Gulf NRIs\n• Looking for: Legal plot + EMI + appreciation\n• Hot: Asked about booking/EMI/visit in 7 days\n• Warm: Asked for brochure, comparing\n• Cold: Just checking, no budget',
  },
  {
    key: 'salesProcess',
    number: 3,
    title: 'Sales Process',
    description:
      'End-to-end journey (lead → call → qualification → visit → booking → registration), first-call script, data to collect, when to push site visit, follow-up cadence, booking process, documents needed.',
    placeholder:
      '• Journey: Lead → Call within 30min → Qualify → Brochure on WhatsApp → Site visit → Token → Agreement → Registration\n• First-call script: "Hello sir, calling from P2. We are 45-year trusted with 2.3 lakh happy customers…"\n• Data to collect: Name, phone, city, purpose, budget, plot size, EMI preference\n• When to push visit: First or second call\n• Follow-up: Day 2, Day 4, Day 7\n• Documents: Aadhar, PAN, photo, booking amount',
  },
  {
    key: 'commonQuestions',
    number: 4,
    title: 'Common Customer Questions',
    description:
      'The 10 most-asked questions and the scripted answers your team uses (price, negotiable?, location, RERA?, bank loan?, possession, amenities, maintenance, why choose us, vs competitors).',
    placeholder:
      'Q: What is the price?\nA: "Starts at ₹X per sq yd. With our 0% EMI you pay only ₹Y/month."\n\nQ: Is the price negotiable?\nA: "Sir, our pricing is already the most competitive…"\n\nQ: Is it RERA approved?\nA: "Yes — HMDA approved + TS-RERA registered P02000008165."',
  },
  {
    key: 'commonObjections',
    number: 5,
    title: 'Common Customer Objections',
    description:
      'The 10 toughest objections and how to handle them: "price too high", "need to think", "discuss with family", "location far", "comparing", "not ready", "discount?", "call later", "send on WhatsApp", "just checking".',
    placeholder:
      'Objection: "Price is too high"\nResponse: "Sir, with our 0% EMI you pay ₹82,500/month. With bank loan elsewhere it\'s ₹1,15,869/month. You save ₹13,34,760 over the tenure."\n\nObjection: "I need time to think"\nResponse: "Absolutely. But plots are selling fast and current pricing valid only till [date]…"',
  },
  {
    key: 'siteVisitConversion',
    number: 6,
    title: 'Site Visit Conversion',
    description:
      'How to convince a customer to visit, what to explain on site, discovery questions, readiness signals, closing script after the visit.',
    placeholder:
      '• Convincing pitch: "Site visit takes half a day. Free pickup + drop from Hyderabad. Come see the CC roads, layout, surroundings — then decide."\n• On-site explain: Layout, plot numbers, road widths, physical HMDA/RERA docs, EMI table\n• Discovery: "Which plot size?" "Self-use or investment?"\n• Readiness signals: Walking around, taking photos, calling family from site\n• Closing: "We have few plots left in your size. Book today, lock today\'s price."',
  },
  {
    key: 'competitorComparison',
    number: 7,
    title: 'Competitor Comparison',
    description:
      'Main nearby competitors, where they\'re stronger (be honest), where you\'re stronger, what to say when customer compares price/location/amenities.',
    placeholder:
      '• Main competitors: [list]\n• Where competitors are stronger: [be honest — this helps the AI set expectations]\n• We are stronger at: 0% EMI · 45-year trust · HMDA/RERA · proven delivery\n• On price compare: "Compare total cost. Their ₹10L + 15% interest = ₹14-16L total. Our ₹10L stays ₹10L."\n• On location: "We are on NH-65 — government invests in highway widening + RRR. Today\'s ₹X = tomorrow\'s ₹3X."',
  },
  {
    key: 'whatsappTemplates',
    number: 8,
    title: 'WhatsApp & Follow-up Templates',
    description:
      'Which approved AiSensy template to use for each lifecycle moment: first contact, after first call, site visit confirm, visit reminder, post-visit, offer push, old lead reactivation, booking confirmation.',
    placeholder:
      '• Lead received → template: SRI_TIRUMALA_HOUSING with vars: {{lead.firstName}}\n• After first call → template: project_brochure with vars: {{lead.firstName}}, project link\n• Site visit confirm → template: visit_confirm with vars: {{lead.firstName}}, date, time\n• Reminder day before → template: visit_reminder with vars: {{lead.firstName}}, time\n• Post visit → template: post_visit_followup',
  },
  {
    key: 'aiMentorBehavior',
    number: 9,
    title: 'AI Mentor Behavior',
    description:
      'Per-project overrides for the AI: preferred language, tone, common mistakes the team makes, best practices from top performers, what AI should warn salesperson before each call.',
    placeholder:
      '• Language: English + Telugu primary, Hindi for non-Telugu leads\n• Tone: Friendly + professional, motivating for juniors\n• Common mistakes: Calling without knowing lead source · Quoting price too early · Not following up in 24-48h · Failing to push site visit\n• Best practices: Call within 30min · Open with company credibility · Build rapport before pitching · Focus on total 0% EMI savings, not plot price\n• Pre-call warning: "Don\'t quote price in first 2 minutes — build credibility first."',
  },
  {
    key: 'trainingMaterials',
    number: 10,
    title: 'Training Materials Status',
    description:
      'Status of materials for this project: brochure, price sheet, EMI table, layout map, FAQ doc, pitch script, WhatsApp templates, good/bad call recordings, competitor sheet. Mark Available / [PENDING — owner] / N/A.',
    placeholder:
      '• Brochure: Available (PDF)\n• Price sheet: [PENDING — Marketing]\n• EMI table: Available\n• Layout map: Available\n• FAQ doc: Partially covered, location-specific FAQ pending\n• Sales pitch script: Available + approved\n• WhatsApp templates: Available (10 approved)\n• Good call recordings: [PENDING — Sales Head]\n• Bad call recordings: [PENDING]\n• Competitor sheet: [PENDING]',
  },
];

function safeParse(json: string | null | undefined): Knowledge {
  if (!json) return EMPTY;
  try {
    const parsed = JSON.parse(json);
    return { ...EMPTY, ...parsed };
  } catch {
    return EMPTY;
  }
}

export function SalesKnowledgeTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Knowledge>(EMPTY);
  const [openSections, setOpenSections] = useState<Set<number>>(new Set([1]));
  const [dirty, setDirty] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['project-knowledge', projectId],
    queryFn: () => projectsApi.getKnowledge(projectId).then((r) => r.data),
  });

  // Hydrate the form when data arrives.
  useEffect(() => {
    if (data) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setDraft(safeParse(data.knowledgeJson));
      setDirty(false);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [data]);

  const save = useMutation({
    mutationFn: () =>
      projectsApi.updateKnowledge(projectId, JSON.stringify(draft)).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-knowledge', projectId] });
      setDirty(false);
      toast.success('Sales Knowledge saved');
    },
    onError: () => toast.error('Could not save — please retry'),
  });

  function setField(key: keyof Knowledge, value: string) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  }

  function toggleSection(n: number) {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="size-5 animate-spin text-slate-400" />
      </div>
    );
  }

  const filledCount = Object.values(draft).filter((v) => v.trim().length > 0).length;

  return (
    <div className="space-y-4">
      {/* Header / progress */}
      <Card className="border-brand-yellow-200 bg-brand-yellow-50/40 p-4">
        <div className="flex items-start gap-3">
          <Sparkles className="text-brand-yellow-600 mt-0.5 size-5 shrink-0" />
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold">Sales Knowledge for this project</h3>
              <span className="text-xs text-slate-500">
                {filledCount}/{SECTIONS.length} sections filled
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Fill out these 10 sections so the AI Mentor can answer trainee
              questions about this specific project. Each section saves as part
              of the project — open one, type, then click <b>Save</b> at the
              bottom.
            </p>
            {data?.updatedAt && (
              <p className="text-brand-navy-700 mt-2 flex items-center gap-1 text-xs">
                <CheckCircle2 className="size-3.5" />
                Last saved {new Date(data.updatedAt).toLocaleString('en-IN')}
              </p>
            )}
          </div>
        </div>
      </Card>

      {/* Sections */}
      <div className="space-y-2">
        {SECTIONS.map((s) => {
          const filled = draft[s.key].trim().length > 0;
          const isOpen = openSections.has(s.number);
          return (
            <Card key={s.key} className="overflow-hidden p-0">
              <button
                type="button"
                onClick={() => toggleSection(s.number)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50"
              >
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
                    filled
                      ? 'bg-brand-navy-600 text-white'
                      : 'bg-slate-100 text-slate-500',
                  )}
                >
                  {filled ? '✓' : s.number}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{s.title}</div>
                  <div className="line-clamp-1 text-xs text-slate-500">
                    {s.description}
                  </div>
                </div>
                <ChevronDown
                  className={cn(
                    'size-4 shrink-0 text-slate-400 transition-transform',
                    isOpen && 'rotate-180',
                  )}
                />
              </button>
              {isOpen && (
                <div className="space-y-2 border-t border-slate-200 bg-slate-50/50 px-4 py-4">
                  <Label htmlFor={`section-${s.key}`} className="text-sm text-slate-700">
                    {s.description}
                  </Label>
                  <Textarea
                    id={`section-${s.key}`}
                    rows={10}
                    placeholder={s.placeholder}
                    value={draft[s.key]}
                    onChange={(e) => setField(s.key, e.target.value)}
                    className="font-mono text-xs"
                  />
                  <p className="text-[11px] text-slate-500">
                    Tip: free-form — bullets, paragraphs, scripts all work. The
                    AI Mentor reads this as-is.
                  </p>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Save bar — sticky bottom */}
      <div className="bg-background sticky bottom-0 -mx-4 flex items-center justify-between border-t border-slate-200 px-4 py-3">
        <span className="text-xs text-slate-500">
          {dirty ? 'Unsaved changes' : 'All changes saved'}
        </span>
        <Button onClick={() => save.mutate()} disabled={!dirty || save.isPending}>
          {save.isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving…
            </>
          ) : (
            <>
              <Save className="mr-2 size-4" />
              Save Sales Knowledge
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
