/**
 * Where the site's files are served from (s44: the world goes live at vaibhavmannq.github.io/coast/, the moonlit
 * portfolio keeps the root). Vite's base: '/' in dev and tests, `BASE=/coast/ npm run build` for the live copy.
 */
export const BASE: string = import.meta.env?.BASE_URL ?? '/';
/** The world's assets (manifest, sets, skies, sound, stills). */
export const WORLD = `${BASE}world/`;
