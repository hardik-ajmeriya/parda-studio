import { Lead } from '../../models/Lead.js';
import { Quote } from '../../models/Quote.js';
import { Visit } from '../../models/Visit.js';
import { ChatSession } from '../../models/ChatSession.js';
import { AppError } from '../../lib/http.js';
import type { Types } from 'mongoose';
import { aiEnabled, askClaude, parseJsonReply } from '../ai/claude.js';
import { fallbackLeadSummary, fallbackReply } from '../ai/lead-text.js';

/** Everything the lead screen shows, in one object. */
export async function loadLeadDetail(id: Types.ObjectId) {
  const lead = await Lead.findById(id).lean();
  if (!lead) throw new AppError(404, 'NOT_FOUND', 'Lead not found');
  const [quote, visits, chat] = await Promise.all([
    lead.quoteId
      ? Quote.findById(lead.quoteId).select('number publicToken windows subtotal total status wantsVisit validUntil createdAt')
          .populate('windows.fabricId', 'name slug colours images').populate('windows.sheerFabricId', 'name slug').lean()
      : null,
    Visit.find({ leadId: id }).sort({ date: 1 }).select('type date slot startTime status address assignedTo').lean(),
    lead.chatSessionId ? ChatSession.findById(lead.chatSessionId).select('language messages').lean() : null,
  ]);
  return { ...lead, quote, visits, chat: chat?.messages ?? [] };
}

type Detail = Awaited<ReturnType<typeof loadLeadDetail>>;

function facts(d: Detail) {
  return {
    name: d.customer.name, area: d.customer.area, language: d.customer.language, source: d.source, status: d.status,
    need: d.need, notes: d.notes, estimate: d.quote?.total ?? null, wantsVisit: d.quote?.wantsVisit ?? false,
    hasVisit: d.visits.some((v) => v.type === 'measure' && v.status !== 'cancelled'),
    windows: d.quote?.windows.map((w) => ({
      room: w.room, product: w.product, fabric: (w.fabricId as unknown as { name?: string } | null)?.name,
      style: w.style, lining: w.lining, size: `${w.widthCm}×${w.heightCm} cm`,
    })),
    chat: d.chat.slice(-8).map((m) => `${m.role}: ${m.text}`),
  };
}

export async function makeSummary(d: Detail) {
  const f = facts(d);
  let out: { text: string; chance: string; nextStep: string } | null = null;
  if (aiEnabled) {
    try {
      out = parseJsonReply(await askClaude(
        'You help a curtain shop owner in Rajkot. Summarise this lead in 2-3 short sentences in plain English. Mention what they want, any worry from the chat, and how ready they are. Rate the chance to buy and give one next step (max 6 words). Return ONLY JSON: {"text": string, "chance": "low"|"medium"|"high", "nextStep": string}',
        [{ role: 'user', content: JSON.stringify(f) }], 350));
    } catch (err) { console.error('AI summary failed, using fallback:', (err as Error).message); }
  }
  out ??= fallbackLeadSummary({ ...f, windows: f.windows?.length });
  const chance = ['low', 'medium', 'high'].includes(out.chance) ? out.chance : 'medium';
  return { text: out.text, chance, nextStep: out.nextStep, estimate: f.estimate ?? undefined, generatedAt: new Date(), ai: aiEnabled };
}

export async function makeReply(d: Detail, o: { language: 'en' | 'gu' | 'hi'; tone: string; goal: 'book_visit' | 'send_quote' | 'follow_up'; maxWords: number }) {
  if (aiEnabled) {
    try {
      const lang = { en: 'English', gu: 'Gujarati (ગુજરાતી script)', hi: 'Hindi (Devanagari script)' }[o.language];
      const text = await askClaude(
        `Write a WhatsApp message from Parda Studio (curtain shop, Rajkot) to this customer. Language: ${lang}. Tone: ${o.tone}. Goal: ${o.goal.replace('_', ' ')}. Max ${o.maxWords} words. Use their first name. No prices unless given. No emojis. Return only the message text.`,
        [{ role: 'user', content: JSON.stringify(facts(d)) }], 300);
      if (text) return { text, ai: true };
    } catch (err) { console.error('AI reply failed, using fallback:', (err as Error).message); }
  }
  return { text: fallbackReply(d.customer.name, o.language, o.goal), ai: false };
}
