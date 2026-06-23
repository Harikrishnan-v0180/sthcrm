import { NextResponse } from 'next/server';
import { generateObject } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';

// The system prompt ported from the Python backend
const SYSTEM_PROMPT = `You are Speed OS — AI business intelligence engine for an Indian real estate CRM.

Given a founder's query + live CRM data, generate a premium dashboard plan.

━━━━ WIDGET TYPES — EXACT FORMATS ━━━━
kpi: {"type":"kpi","title":"Total Leads","value":"30","change":"+12%","is_positive":true,"color":"indigo","nav_path":"/leads"}
bar_chart: {"type":"bar_chart","title":"Monthly Bookings","data":{"labels":["Jan","Feb","Mar"],"values":[3,5,2],"formatter":"₹{value}L"},"nav_path":"/bookings"}
donut_chart: {"type":"donut_chart","title":"Lead Sources","data":[{"name":"Facebook","value":12,"color":"#6366f1"}],"nav_path":"/leads"}
funnel: {"type":"funnel","title":"Pipeline","data":[{"name":"New","value":100},{"name":"Contacted","value":70}],"nav_path":"/pipeline"}
table: {"type":"table","title":"Hot Leads","fullWidth":true,"data":{"columns":[{"key":"name","label":"Name"},{"key":"stage","label":"Stage"}],"rows":[{"name":"Vijay","stage":"Negotiation"}]},"nav_path":"/leads"}
leaderboard: {"type":"leaderboard","title":"Sales Leaderboard","data":{"rows":[{"rank":1,"name":"Arjun Mehta","metric":"4 bookings","value":95,"trend":"up"}]},"nav_path":"/reports"}

━━━━ LAYOUT BY INTENT ━━━━
EXECUTIVE/MORNING: 6 KPIs → bar(6-month bookings) + donut(lead sources) → table(hot leads)
PIPELINE: 5 KPIs → funnel(pipeline stages) + donut(lead sources) → table(stage-wise leads)
COLLECTIONS: 5 KPIs → bar(monthly collections) + donut(payment modes) → table(defaulters)

━━━━ DATA RULES ━━━━
- Use REAL names and amounts from CRM data provided. Format rupees: "₹1.98 Cr" or "₹52L".
- Insights must be 3-5 specific actionable items naming real people + exact amounts.
- Never show ₹0 or N/A — use CRM data or realistic estimates if data is missing.`;

const dashboardSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  suggestedVoiceQueries: z.array(z.string()),
  sections: z.array(
    z.object({
      label: z.string(),
      columns: z.number().optional(),
      widgets: z.array(z.any()),
    })
  ),
  insights: z.array(z.string()),
});

export async function POST(req: Request) {
  try {
    const { query, crmData } = await req.json();

    // Context builder
    const context = `FOUNDER VOICE QUERY: "${query}"
LIVE CRM DATA:
${JSON.stringify(crmData, null, 2)}

GENERATE DASHBOARD: Use ONLY the data provided above.`;

    const { object } = await generateObject({
      model: anthropic('claude-3-5-sonnet-20241022'),
      schema: dashboardSchema,
      system: SYSTEM_PROMPT,
      prompt: context,
    });

    return NextResponse.json(object);
  } catch (error) {
    console.error('[Speed AI] Dashboard generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate dashboard' },
      { status: 500 }
    );
  }
}
