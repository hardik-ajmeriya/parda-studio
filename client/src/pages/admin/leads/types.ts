export type LeadStatus = 'new' | 'called' | 'visit_booked' | 'quote_sent' | 'won' | 'lost';
export type Source = 'website' | 'ai_chat' | 'whatsapp' | 'walk_in' | 'call';
export interface Customer { name: string; phone: string; area?: string; city?: string; language?: 'en' | 'gu' | 'hi' }
export interface AiSummary { text: string; chance: 'low' | 'medium' | 'high'; nextStep: string; estimate?: number; generatedAt: string; ai?: boolean }
export interface LeadRow {
  _id: string; customer: Customer; source: Source; status: LeadStatus; need?: string; createdAt: string;
  quoteId?: { _id: string; number: string; total: number } | null; aiSummary?: Partial<AiSummary>;
}
export interface LeadList { items: LeadRow[]; total: number; counts: Record<LeadStatus, number>; stats: { newToday: number; visitsToday: number; quotesWaiting: number } }
export interface LeadDetail extends Omit<LeadRow, 'quoteId'> {
  notes?: string; aiSummary?: AiSummary;
  quote: null | { _id: string; number: string; publicToken: string; total: number; status: string; wantsVisit: boolean;
    windows: { room: string; product: string; style: string; lining: string; widthCm: number; heightCm: number; total: number;
      fabricId?: { name: string; slug: string; images?: { url: string }[]; colours?: { name: string }[] }; sheerFabricId?: { name: string } }[] };
  visits: { _id: string; type: string; date: string; slot?: string; startTime?: string; status: string }[];
  chat: { role: 'user' | 'assistant'; text: string }[];
}

export const STATUS: Record<LeadStatus, { label: string; tone: string }> = {
  new: { label: 'New', tone: 'blue' }, called: { label: 'Called', tone: 'grey' }, visit_booked: { label: 'Visit booked', tone: 'orange' },
  quote_sent: { label: 'Quote sent', tone: 'purple' }, won: { label: 'Won', tone: 'green' }, lost: { label: 'Lost', tone: 'red' },
};
export const SOURCE: Record<Source, { label: string; tone: string }> = {
  website: { label: 'Website quote', tone: 'blue' }, ai_chat: { label: 'AI stylist chat', tone: 'purple' },
  whatsapp: { label: 'WhatsApp', tone: 'green' }, walk_in: { label: 'Walk-in', tone: 'orange' }, call: { label: 'Phone call', tone: 'grey' },
};

export function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'now';
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'Yesterday' : `${d} days`;
}
export const initials = (n: string) => n.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
