// Shop details shown on the website. Values in [brackets] must come from the shop before launch.
export const SITE = {
  name: 'Parda Studio',
  city: 'Rajkot',
  address: '[Shop address], Rajkot',
  hours: '[Opening hours]',
  phone: '[PHONE]', // e.g. +91 98xxxxxxxx
  whatsapp: '', // digits only with country code, e.g. 9198xxxxxxxx; empty hides the WhatsApp links
  mapsUrl: '', // Google Maps link to the shop
  reviewUrl: '', // Google review link for the shop (used in the "Ask for review" message)
  rating: '[x.x]',
  reviewCount: '[n]',
  fabricsInStore: '[500+]',
  stitchDays: '[n]',
  reviews: [
    { text: '[Real customer review, quoted with permission]', name: '[Name]', area: '[Area]', room: 'Living room' },
    { text: '[Real customer review, quoted with permission]', name: '[Name]', area: '[Area]' },
  ],
};

export const whatsappLink = (text = 'Hi, I would like to know about curtains.') =>
  SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}` : '/visit';
export const telLink = () => (/\d/.test(SITE.phone) ? `tel:${SITE.phone.replace(/\s/g, '')}` : '/visit');
