/** Tiny DOM helper: text only goes through textContent (no innerHTML anywhere). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string, ...kids: Node[]) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  e.append(...kids);
  return e;
}
