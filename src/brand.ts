/**
 * Which edition this build is. `vite build` makes the Red Hat edition; `vite build --mode open`
 * makes the general edition, with no Red Hat logo and no Red Hat wording in the game's own
 * branding. Facts that name Red Hat products stay. Hatbot keeps its red fedora in both.
 * Vite replaces import.meta.env.MODE at build time, so the unused edition's code and the logo
 * files are left out of the bundle.
 */
export const OPEN_EDITION = import.meta.env.MODE === 'open';
