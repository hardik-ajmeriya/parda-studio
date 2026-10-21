// Rule-based text used when no AI key is set, so the admin screens still work.

type Lang = 'en' | 'gu' | 'hi';
interface LeadFacts {
  name: string; source: string; status: string; need?: string | null; windows?: number; estimate?: number | null; wantsVisit?: boolean; hasVisit?: boolean;
}

export function fallbackLeadSummary(f: LeadFacts) {
  const parts = [`${f.name} came from ${f.source.replace('_', ' ')}${f.need ? ` and needs ${f.need}` : ''}.`];
  if (f.estimate) parts.push(`Website estimate: ₹${f.estimate.toLocaleString('en-IN')}.`);
  if (f.hasVisit) parts.push('A measurement visit is booked.');
  else if (f.wantsVisit) parts.push('Asked for a free measurement visit.');
  const chance = f.hasVisit || f.wantsVisit ? 'high' : f.estimate ? 'medium' : 'low';
  const nextStep = f.hasVisit ? 'Confirm visit time' : f.status === 'new' ? 'Call and book visit' : 'Send quote on WhatsApp';
  return { text: parts.join(' '), chance, nextStep };
}

const firstName = (n: string) => n.split(' ')[0];

const TEMPLATES: Record<string, Record<Lang, (n: string) => string>> = {
  book_visit: {
    en: (n) => `Hi ${n}, thank you for your curtain design. We can visit to measure and show real samples. Which day and time suits you?`,
    gu: (n) => `નમસ્તે ${n}, તમારી કર્ટન ડિઝાઇન મળી ગઈ. અમે માપ લેવા અને સેમ્પલ બતાવવા આવી શકીએ. તમને કયો દિવસ અને સમય ફાવશે?`,
    hi: (n) => `नमस्ते ${n}, आपका कर्टन डिज़ाइन मिल गया। हम नाप लेने और सैंपल दिखाने आ सकते हैं। आपको कौन सा दिन और समय ठीक रहेगा?`,
  },
  send_quote: {
    en: (n) => `Hi ${n}, your quote is ready. Every line is shown, stitching and fitting included. Reply here with any questions.`,
    gu: (n) => `નમસ્તે ${n}, તમારું ક્વોટેશન તૈયાર છે. સિલાઈ અને ફિટિંગ સાથે બધી વિગતો આપી છે. કોઈ પ્રશ્ન હોય તો અહીં જણાવજો.`,
    hi: (n) => `नमस्ते ${n}, आपका कोटेशन तैयार है। सिलाई और फिटिंग के साथ हर लाइन दिखाई गई है। कोई सवाल हो तो यहाँ बताइए।`,
  },
  follow_up: {
    en: (n) => `Hi ${n}, just checking in about your curtains. Would you like us to hold the fabric for you?`,
    gu: (n) => `નમસ્તે ${n}, તમારા કર્ટન વિશે પૂછવા માંગતા હતા. શું અમે તમારા માટે કાપડ રાખી મૂકીએ?`,
    hi: (n) => `नमस्ते ${n}, आपके पर्दों के बारे में पूछना था। क्या हम आपके लिए कपड़ा रख लें?`,
  },
};

export function fallbackReply(name: string, language: Lang, goal: keyof typeof TEMPLATES) {
  return (TEMPLATES[goal] ?? TEMPLATES.book_visit)[language](firstName(name));
}
