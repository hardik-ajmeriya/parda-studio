// Template descriptions used when no AI key is set.
interface F { name: string; type?: string | null; lightControl?: string | null; quality?: string | null; bestFor?: string[] | null; category?: string | null }

const light = { sheer: 'lets soft daylight in and keeps privacy', filtering: 'softens the light without making the room dark', dimout: 'cuts most of the light and keeps the room cooler', blackout: 'blocks the light for a dark, cool room' } as const;
const lightGu = { sheer: 'હળવો પ્રકાશ અંદર આવવા દે છે અને પ્રાઇવસી રાખે છે', filtering: 'રૂમ અંધારો કર્યા વગર પ્રકાશ નરમ કરે છે', dimout: 'મોટાભાગનો પ્રકાશ રોકે છે અને રૂમ ઠંડો રાખે છે', blackout: 'પ્રકાશ પૂરો રોકે છે, રૂમ અંધારો અને ઠંડો રહે છે' } as const;
const lightHi = { sheer: 'हल्की रोशनी आने देता है और प्राइवेसी रखता है', filtering: 'कमरे को अंधेरा किए बिना रोशनी को नरम करता है', dimout: 'ज़्यादातर रोशनी रोकता है और कमरा ठंडा रखता है', blackout: 'रोशनी पूरी रोकता है, कमरा अंधेरा और ठंडा रहता है' } as const;

export function templateDescription(f: F) {
  const lc = (f.lightControl ?? 'filtering') as keyof typeof light;
  const rooms = (f.bestFor?.length ? f.bestFor : ['living rooms', 'bedrooms']).join(' and ');
  return {
    en: `${f.name} is a ${f.quality ?? 'quality'} ${String(f.type ?? 'plain').replace('_', ' ')} fabric that ${light[lc]}. Made to measure for ${rooms}.`,
    gu: `${f.name} એક સરસ કાપડ છે જે ${lightGu[lc]}. તમારી બારીના માપ પ્રમાણે સીવીને આપીએ છીએ.`,
    hi: `${f.name} एक बढ़िया कपड़ा है जो ${lightHi[lc]}। आपकी खिड़की के नाप से सिलकर देते हैं।`,
  };
}
