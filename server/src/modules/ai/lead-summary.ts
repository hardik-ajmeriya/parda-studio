import { Lead } from '../../models/Lead.js';
import { Quote } from '../../models/Quote.js';
import { aiEnabled, askClaude, parseJsonReply } from './claude.js';

/** Fire-and-forget: writes lead.aiSummary. Never throws to the caller. */
export function summariseLeadInBackground(leadId: string): void {
  if (!aiEnabled) return;
  void summariseLead(leadId).catch((err) => console.error('Lead summary failed:', err.message));
}

export async function summariseLead(leadId: string) {
  const lead = await Lead.findById(leadId).lean();
  if (!lead) return null;
  const quote = lead.quoteId ? await Quote.findById(lead.quoteId).populate('windows.fabricId', 'name').lean() : null;
  const facts = {
    customer: { area: lead.customer.area, language: lead.customer.language },
    source: lead.source, need: lead.need, notes: lead.notes,
    windows: quote?.windows.map((w) => ({ room: w.room, product: w.product, fabric: (w.fabricId as unknown as { name?: string })?.name, style: w.style, lining: w.lining, size: `${w.widthCm}×${w.heightCm} cm` })),
    estimate: quote?.total, wantsVisit: quote?.wantsVisit,
  };
  const text = await askClaude(
    'You help a curtain shop owner. Summarise this lead in 2-3 short sentences in English for the owner. Then rate the chance to buy and suggest one next step. Return ONLY JSON: {"text": string, "chance": "low"|"medium"|"high", "nextStep": string (max 6 words)}',
    [{ role: 'user', content: JSON.stringify(facts) }], 300,
  );
  const parsed = parseJsonReply<{ text: string; chance: string; nextStep: string }>(text);
  if (!parsed) return null;
  const aiSummary = { text: parsed.text, chance: ['low', 'medium', 'high'].includes(parsed.chance) ? parsed.chance : 'medium', nextStep: parsed.nextStep, estimate: quote?.total, generatedAt: new Date() };
  await Lead.updateOne({ _id: leadId }, { aiSummary });
  return aiSummary;
}
