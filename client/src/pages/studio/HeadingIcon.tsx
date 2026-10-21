const PATHS: Record<string, string[]> = {
  eyelet: ['M2 6h60', 'M7 13c3 6 3 22 0 29M18 12c-3 8-3 22 0 30M23 13c3 6 3 22 0 29M34 12c-3 8-3 22 0 30M39 13c3 6 3 22 0 29M50 12c-3 8-3 22 0 30M55 13c3 6 3 22 0 29'],
  pinch_pleat: ['M2 4h60', 'M6 8h52', 'M12 8l2 7 2-7M30 8l2 7 2-7M48 8l2 7 2-7', 'M14 15v27M32 15v27M50 15v27M6 8v34M58 8v34M23 16c1 8 1 18 0 26M41 16c1 8 1 18 0 26'],
  ripple_fold: ['M2 5h60', 'M4 10q7 8 14 0t14 0 14 0 14 0', 'M4 10v32M18 10q-3 16 0 32M32 10v32M46 10q3 16 0 32M60 10v32'],
};

/** Line drawing of how the curtain hangs from the top. */
export function HeadingIcon({ style }: { style: string }) {
  return (
    <svg aria-hidden="true" width="64" height="44" viewBox="0 0 64 44" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {style === 'eyelet' && [10, 26, 42, 58].map((x) => <circle key={x} cx={x} cy="10" r="3" />)}
      {PATHS[style]?.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
