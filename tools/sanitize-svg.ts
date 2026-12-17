// Build-time SVG check and sanitizer for the official logo files. It refuses active content and removes
// external references; it never changes paths, colors or geometry (the logo must stay unchanged).
export function sanitizeSvg(svg: string): string {
  let out = svg;
  out = out.replace(/<\?xml[^>]*\?>/g, (m) => m); // keep the XML declaration if present
  // An official logo never has scripts, embedded HTML or event handlers. Stripping them with patterns can be
  // fooled, and a logo must not be altered anyway, so the build refuses such a file instead.
  if (/<script\b|<\/script\b|<foreignObject\b|\son[a-z]+\s*=/i.test(out)) throw new Error('SVG has active content (script, foreignObject or an on* handler): use the official file');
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
