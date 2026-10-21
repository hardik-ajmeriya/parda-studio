import type { SVGProps } from 'react';

const base = (size: number, stroke = 1.8): SVGProps<SVGSVGElement> => ({
  'aria-hidden': true, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: stroke, strokeLinecap: 'round', strokeLinejoin: 'round',
});
export const Chevron = ({ size = 14, dir = 'right' }: { size?: number; dir?: 'right' | 'left' }) => (
  <svg {...base(size, 2.4)}><path d={dir === 'right' ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} /></svg>
);
export const Spark = ({ size = 16 }: { size?: number }) => (
  <svg {...base(size)}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /></svg>
);
export const Chat = ({ size = 17 }: { size?: number }) => (
  <svg {...base(size)}><path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z" /></svg>
);
export const ArrowUp = ({ size = 18 }: { size?: number }) => (
  <svg {...base(size, 2.2)}><path d="M12 19V5M6 11l6-6 6 6" /></svg>
);
