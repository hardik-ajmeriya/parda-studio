// Shop details shown on the website.
// This is a portfolio demo: the shop is fictional, and the rating and reviews are samples (the site says so).
// For a real shop, replace these values and set VITE_DEMO=false.
export const DEMO = import.meta.env.VITE_DEMO !== 'false';

export const SITE = {
  name: 'Parda Studio',
  city: 'Rajkot',
  address: 'Kalawad Road, Rajkot, Gujarat 360005',
  hours: 'Mon–Sat 10 am – 8 pm · Sunday by appointment',
  phone: '+91 95742 55382',
  whatsapp: '919574255382', // digits only with country code; empty hides the WhatsApp links
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Kalawad+Road+Rajkot',
  reviewUrl: '', // the shop's Google review link (added to the "Ask for review" message)
  rating: '4.8',
  reviewCount: '120+',
  fabricsInStore: '500+',
  stitchDays: '5',
  reviews: [
    { text: 'They measured on Saturday and the curtains were up by Thursday. The quote matched the final bill to the rupee.', name: 'Anjali D.', area: 'Kalawad Road', room: 'Living room' },
    { text: 'The fitter brought real samples and helped us pick a blackout fabric for the baby’s room. Very neat work.', name: 'Kavita J.', area: 'Raiya Road' },
  ],
  // Who built this demo (shown in the demo banner).
  builtBy: { name: 'Hardik Ajmeriya', url: 'https://hardikajmeriya.com' },
};

export const whatsappLink = (text = 'Hi, I would like to know about curtains.') =>
  SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}` : '/visit';
export const telLink = () => (/\d/.test(SITE.phone) ? `tel:${SITE.phone.replace(/\s/g, '')}` : '/visit');
