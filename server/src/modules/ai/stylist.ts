import { Fabric } from '../../models/Fabric.js';
import { askClaude, aiEnabled, parseJsonReply } from './claude.js';

export interface StylistTurn { role: 'user' | 'assistant'; text: string }
export interface StylistContext { room?: string; facing?: string; fabricIds?: string[] }
type Lang = 'en' | 'gu' | 'hi';

const LANG: Record<Lang, string> = { en: 'English', gu: 'Gujarati (ગુજરાતી script)', hi: 'Hindi (Devanagari script)' };

async function catalogue() {
  // Only suggest what the shop can sell today.
  return Fabric.find({ isActive: true, category: { $in: ['curtain', 'sheer', 'blind'] }, $or: [{ category: 'blind' }, { stockMetres: { $gt: 0 } }] })
    .select('name slug category quality type lightControl colours.name pricePerMetre pricePerSqFt bestFor').lean();
}

/** Simple keyword rules used when no AI key is set (and as a safety net). */
export function fallbackStylist(message: string, cat: { slug: string; lightControl?: string | null; category: string }[]) {
  const m = message.toLowerCase();
  let want: string[] = ['filtering', 'dimout'];
  let reply = 'Tell me about the room: which way the window faces and how much light you want. Here are three popular choices.';
  if (/(hot|heat|sun|warm|afternoon|cool)/.test(m)) { want = ['dimout', 'blackout']; reply = 'For a hot room, a dim-out or blackout lining keeps it cooler. Keep a sheer for soft morning light.'; }
  else if (/(dark|sleep|bedroom|black|tv)/.test(m)) { want = ['blackout', 'dimout']; reply = 'For a dark room, choose a blackout fabric or add a blackout lining.'; }
  else if (/(light|bright|privacy|sheer|airy)/.test(m)) { want = ['sheer', 'filtering']; reply = 'A sheer keeps the room bright and still gives privacy in the day.'; }
  const picks = cat.filter((f) => f.category !== 'blind' && want.includes(f.lightControl ?? '')).slice(0, 3).map((f) => f.slug);
  return { reply, suggestions: picks.length ? picks : cat.slice(0, 3).map((f) => f.slug), followUps: ['Show cheaper options', 'Which is easiest to wash?'] };
}

export async function stylistReply(history: StylistTurn[], message: string, language: Lang, ctx: StylistContext) {
  const cat = await catalogue();
  const slugs = new Set(cat.map((f) => f.slug));
  let out: { reply: string; suggestions: string[]; followUps: string[] } | null = null;

  if (aiEnabled) {
    const list = cat.map((f) => `${f.slug} | ${f.name} | ${f.category} | ${f.quality} | light: ${f.lightControl} | colours: ${(f.colours ?? []).map((c) => c.name).join('/')} | ₹${f.pricePerMetre ?? f.pricePerSqFt}`).join('\n');
    const system = `You are the AI stylist for Parda Studio, a made-to-measure curtain shop in Rajkot, India.
Help the customer choose curtains, sheers, linings and blinds. Be warm, short (max 60 words) and practical.
Only suggest fabrics from this catalogue (slug | name | category | quality | light | colours | price):
${list}
Room: ${ctx.room ?? 'unknown'}. Window faces: ${ctx.facing ?? 'unknown'}.
Never promise a final price or delivery date; the shop confirms after a free measurement visit.
Reply in ${LANG[language]}.
Return ONLY JSON: {"reply": string, "suggestions": [up to 3 slugs], "followUps": [2 short questions the customer may ask next, same language]}`;
    try {
      const msgs = [...history.slice(-10).map((t) => ({ role: t.role, content: t.text })), { role: 'user' as const, content: message }];
      const parsed = parseJsonReply<{ reply?: string; suggestions?: string[]; followUps?: string[] }>(await askClaude(system, msgs));
      if (parsed?.reply) out = { reply: parsed.reply, suggestions: (parsed.suggestions ?? []).filter((s) => slugs.has(s)).slice(0, 3), followUps: (parsed.followUps ?? []).slice(0, 2) };
    } catch (err) {
      console.error('AI stylist failed, using fallback:', (err as Error).message);
    }
  }
  out ??= fallbackStylist(message, cat);
  const fabrics = cat.filter((f) => out!.suggestions.includes(f.slug))
    .map((f) => ({ _id: f._id, slug: f.slug, name: f.name, quality: f.quality, lightControl: f.lightControl, pricePerMetre: f.pricePerMetre }));
  return { ...out, suggestions: fabrics, aiEnabled };
}
