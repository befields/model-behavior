// Small SVG icons built with createElementNS (no markup strings). Original shapes.
const NS = 'http://www.w3.org/2000/svg';

export function svg(viewBox: string, cls: string, ...kids: SVGElement[]): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', viewBox); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true');
  s.append(...kids);
  return s;
}
export function node(tag: string, attrs: Record<string, string | number>): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/** Hatbot's red fedora (a life). */
export const fedora = (cls = 'ico ico-life') => svg('0 0 32 20', cls,
  node('path', { d: 'M2 15c4 3 24 3 28 0c-2-1.6-5-2.2-7-2.4L22 5c-.3-2-2-3-6-3s-5.7 1-6 3l-1 7.6C7 12.8 4 13.4 2 15z', fill: 'currentColor' }),
  node('path', { d: 'M9.6 10.6c4 1 8.8 1 12.8 0l.3 2c-4.4 1-9 1-13.4 0z', fill: 'rgba(0,0,0,.45)' }));

/** Commit hex. */
export const hex = (cls = 'ico ico-hex') => svg('0 0 20 22', cls,
  node('path', { d: 'M10 1l8.5 5v10L10 21 1.5 16V6z', fill: 'currentColor', stroke: 'rgba(255,255,255,.5)', 'stroke-width': 1.2 }));

/** Container ray pip (lightning). */
export const bolt = (cls = 'ico ico-ray') => svg('0 0 16 22', cls,
  node('path', { d: 'M10 1L2 13h5l-2 8 9-12H9l2-8z', fill: 'currentColor' }));

export const star = (cls = 'ico ico-star') => svg('0 0 24 24', cls,
  node('path', { d: 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.7 7-6.3-3.8-6.3 3.8 1.7-7L2 9.2l7.1-.6z', fill: 'currentColor' }));

/** Power icons. */
export const powerIcon = (type: string, cls = 'ico ico-power') => {
  if (type === 'bridge') return svg('0 0 24 24', cls, node('path', { d: 'M2 16h20v2H2zM4 10c3-4 13-4 16 0v6h-2v-5c-3-3-9-3-12 0v5H4z', fill: 'currentColor' }));
  if (type === 'hammer') return svg('0 0 24 24', cls, node('path', { d: 'M3 6l6-4 4 3-2 2 9 10-3 3-10-9-2 2z', fill: 'currentColor' }));
  return svg('0 0 24 24', cls, node('path', { d: 'M4 8h11V4l6 6-6 6v-4H4zM20 16H9v4l-6-6', fill: 'currentColor' }));
};
