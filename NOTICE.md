# Notices

## Red Hat fonts

`signed-and-sealed.html` embeds **Red Hat Display** (Bold, Black), **Red Hat Text** (Medium) and
**Red Hat Mono** (Bold), unchanged, as published by Red Hat (WOFF2 files as shipped in Fedora). They
are licensed under the SIL Open Font License 1.1, with Reserved Font Name "Red Hat"; see
[`licenses/Red-Hat-fonts-OFL.txt`](licenses/Red-Hat-fonts-OFL.txt).

## Red Hat logo

The game shows the official Red Hat logo, unchanged, as a flat 2D overlay: the reverse version on
dark backgrounds and the standard version on light. It is a trademark of Red Hat, Inc., used under
Red Hat's brand standards, and isn't covered by any license of this repository. The general
edition, `signed-and-sealed-open.html`, leaves the logo out.

## Third-party code

- **three.js** 0.187.0, MIT License, bundled into the game.

## Music and sound

All music and sound effects are synthesized live in the browser by the game's own code
(`src/audio/`): the seven hip-hop tracks, the stingers and the effects are original patterns and
voices. No samples or recordings are bundled. An optional music pack (`assets/music/`) may be added
later; the build refuses any track without an entry in `assets/music/LICENSES.json`, and each
track's license and attribution must then be listed here. No pack is bundled now.

## Everything else

The game code, the 3D models (built from primitives in code), the interface and the textures
(drawn in code) are original work made for this game. Hatbot's red fedora is an original prop, not
the Red Hat logo. The mechanics are inspired by classic room-clearing puzzle games; no characters,
names, music, art or room layouts from any existing game are used.

## Licence

The code, original art, music, sound effects, levels and text in this repository are licensed under the Apache License 2.0 (see `LICENSE`). These are not covered by it and keep their own terms:
- the official Red Hat logo in `assets/brand/` (a Red Hat trademark);
- the Red Hat fonts (SIL Open Font License 1.1);
- three.js (MIT License).
