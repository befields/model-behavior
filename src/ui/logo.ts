import logoReverse from '../../assets/brand/redhat-logo-reverse.svg?logo';
import logoStandard from '../../assets/brand/redhat-logo.svg?logo';
import { OPEN_EDITION } from '../brand';

/**
 * The official Red Hat logo as a flat 2D overlay. Files are inlined unchanged (sanitized at build
 * time) and shown in an <img>: never redrawn, recolored, stretched, rotated, cropped, animated or
 * put in the 3D scene. The wrapper's padding is the clear space (the hat is the full logo height,
 * so clear space = logo height); CSS keeps the logo at least 24 px tall.
 */
export function createLogo(variant: 'reverse' | 'standard', cls: string): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = `logo ${cls}`;
  if (OPEN_EDITION) {
    // General edition: the arcade's name in type, same box and tap target, no logo.
    wrap.classList.add('logo-open');
    const word = document.createElement('span');
    word.className = 'logo-word';
    word.textContent = 'Open Source Arcade';
    wrap.append(word);
    return wrap;
  }
  const img = document.createElement('img');
  img.src = variant === 'reverse' ? logoReverse : logoStandard;
  img.alt = 'Red Hat';
  img.draggable = false;
  img.decoding = 'sync';
  wrap.append(img);
  return wrap;
}
