// Build-time SVG sanitizer for the official logo files. It only removes active or external
// content; it never changes paths, colors or geometry (the logo must stay unchanged).
export function sanitizeSvg(svg: string): string {
  let out = svg;
  out = out.replace(/<\?xml[^>]*\?>/g, (m) => m); // keep the XML declaration if present
  // Repeat until nothing changes, so a removal can't join two halves into a new tag or attribute.
  for (let before = ''; before !== out; ) {
    before = out;
    out = out.replace(/<script\b[\s\S]*?<\/script\b[^>]*>/gi, '');
    out = out.replace(/<script\b[^>]*\/>/gi, '');
    out = out.replace(/<foreignObject\b[\s\S]*?<\/foreignObject\b[^>]*>/gi, '');
    out = out.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }
  // An official logo never has any of these; stop the build rather than ship one that does.
  if (/<script\b|<foreignObject\b|\son[a-z]+\s*=/i.test(out)) throw new Error('SVG still has active content after sanitizing');
  // href / xlink:href only to in-document fragments
  out = out.replace(/\s(xlink:)?href\s*=\s*("([^"]*)"|'([^']*)')/gi, (m, _x, _q, d, s) => {
    const v = (d ?? s ?? '').trim();
    return v.startsWith('#') ? m : '';
  });
  // url(...) only to in-document fragments
  out = out.replace(/url\(\s*(['"]?)([^)'"]*)\1\s*\)/gi, (m, _q, v: string) => (v.trim().startsWith('#') ? m : 'none'));
  out = out.replace(/@import[^;]*;/gi, '');
  return out;
}
