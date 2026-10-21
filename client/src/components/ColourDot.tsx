import { SWATCHES, swatch } from '../lib/photos';

/** A colour circle: the real swatch photo when we have one, else the colour's hex. */
export function ColourDot({ name, hex, size = 16, ring = false }: { name: string; hex?: string; size?: number; ring?: boolean }) {
  const style = { width: size, height: size, boxShadow: ring ? '0 0 0 2px #fff, 0 0 0 4px #0071e3' : 'inset 0 0 0 1px rgba(0,0,0,0.08)' };
  return SWATCHES.includes(name)
    ? <img className="cdot" src={swatch(name)} alt="" style={style} />
    : <span className="cdot" style={{ ...style, background: hex ?? '#ccc' }} aria-hidden="true" />;
}
