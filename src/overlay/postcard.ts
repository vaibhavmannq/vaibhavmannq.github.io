/**
 * The postcard (s66, Stage 3 spec §4.10, T14): a shutter left of the hour bar. The world draws a few frames at full size
 * behind a short flash (`app/boot.ts`, only sizes change), the last one goes on a 2D canvas over a caption strip, and it
 * leaves by the phone's share sheet, or as a download with the link copied. The link opens the same place at the same
 * named hour (`?rest=N&hour=<name>`). Its preview card on social sites stays the static share card (Pages has no server).
 */
import { HOUR_WORDS, REST_PLACES } from '../journey/scenes';
import { STOP_IDS } from '../journey/types';

export interface PostcardAt {
  rest: number;
  /** the named hour nearest the one shown (0 Golden … 8 Sunrise) */
  hour: number;
}

/** the postcard's width at most, px */
export const POSTCARD_MAX_W = 1920;

/** Pure: "Coast · The arch · Blue hour". */
export function postcardWords({ rest, hour }: PostcardAt): string {
  const place = REST_PLACES[rest] ?? 'the coast';
  return `Coast · ${place.charAt(0).toUpperCase()}${place.slice(1)} · ${HOUR_WORDS[hour] ?? ''}`;
}

/** Pure: the link that opens this place at this hour. */
export function postcardUrl(page: string, { rest, hour }: PostcardAt): string {
  return `${page}?rest=${rest}&hour=${STOP_IDS[hour] ?? 'golden'}`;
}

/** Pure: "coast-the-arch-blue-hour.jpg". */
export function postcardFile(at: PostcardAt): string {
  return `${postcardWords(at)
    .toLowerCase()
    .replace(/[^a-z]+/g, '-')}.jpg`;
}

/** Pure: the drawing scale of the shot: full size, the width capped. */
export function postcardScale(cssWidth: number, devicePixelRatio: number): number {
  return Math.min(1, POSTCARD_MAX_W / Math.max(1, cssWidth * devicePixelRatio));
}

/** The strip's words, in the italic the places' names are set in. */
const wordsFont = (px: number) => `italic 400 ${px}px Fraunces, Georgia, serif`;
/** ms the postcard waits for that italic (a canvas draws at once, in whatever font is there) */
const FONT_WAIT_MS = 1500;

/** The picture over its strip: the words left, the page's short address right. */
export function composePostcard(shot: HTMLCanvasElement, words: string, address: string): HTMLCanvasElement {
  const w = Math.min(POSTCARD_MAX_W, shot.width);
  const h = Math.round((shot.height * w) / shot.width);
  const strip = Math.round(w * (h > w ? 0.1 : 0.06));
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h + strip;
  const c = out.getContext('2d') as CanvasRenderingContext2D;
  c.fillStyle = 'rgb(14 15 22)';
  c.fillRect(0, 0, out.width, out.height);
  c.imageSmoothingQuality = 'high';
  c.drawImage(shot, 0, 0, w, h);
  const pad = Math.round(strip * 0.45);
  const body = getComputedStyle(document.body).fontFamily;
  let size = strip * (h > w ? 0.38 : 0.4);
  const left = () => wordsFont(size);
  const right = () => `400 ${size * 0.72}px ${body}`;
  const widthAt = () => {
    c.font = left();
    const a = c.measureText(words).width;
    c.font = right();
    return a + c.measureText(address).width + pad * 3;
  };
  while (widthAt() > w && size > 10) size -= 1; // a narrow phone: both on one line
  c.textBaseline = 'middle';
  c.font = left();
  c.fillStyle = 'rgb(255 252 246)';
  c.fillText(words, pad, h + strip / 2);
  c.font = right();
  c.textAlign = 'right';
  c.fillStyle = 'rgb(255 252 246 / 0.7)';
  c.fillText(address, w - pad, h + strip / 2);
  return out;
}

const NOTE_MS = 2600;

export function mountPostcard(
  parent: HTMLElement,
  host: {
    at(): PostcardAt | null;
    /** draws the world at full size and hands back a copy of the frame (null: the flight left) */
    shoot(): Promise<HTMLCanvasElement | null>;
  },
): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'postcard';
  button.setAttribute('aria-label', 'Save a postcard');
  button.innerHTML =
    '<span>Postcard</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5h2.2l1-1.6h4.6l1 1.6h2.2v7.6h-11z"/><circle cx="8" cy="8.6" r="2.3"/></svg>';
  const flash = document.createElement('div');
  flash.className = 'pc-flash';
  flash.setAttribute('aria-hidden', 'true');
  const note = document.createElement('p');
  note.className = 'pc-note';
  note.setAttribute('role', 'status');
  parent.prepend(flash);
  (parent.querySelector('.hour-stay') ?? parent.lastElementChild)?.after(button);
  parent.append(note);

  let noteTimer = 0;
  const say = (text: string) => {
    note.textContent = text;
    note.classList.add('is-on');
    clearTimeout(noteTimer);
    noteTimer = window.setTimeout(() => note.classList.remove('is-on'), NOTE_MS);
  };

  const save = async (blob: Blob, at: PostcardAt) => {
    const page = location.origin + location.pathname;
    const url = postcardUrl(page, at);
    const file = new File([blob], postcardFile(at), { type: blob.type });
    // the share sheet on touch devices; a laptop's is a detour from the file
    const touch = window.matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.canShare?.({ files: [file], url })) {
      try {
        await navigator.share({ files: [file], url });
        return;
      } catch (error) {
        if ((error as DOMException).name === 'AbortError') return; // closed by the visitor
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    const copied = await (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(
      () => true,
      () => false,
    );
    say(copied ? 'Postcard saved, link copied' : 'Postcard saved');
  };

  let busy = false;
  button.addEventListener('click', async () => {
    const at = host.at();
    if (busy || !at) return;
    busy = true;
    flash.classList.add('is-on');
    try {
      const shot = await host.shoot();
      flash.classList.remove('is-on');
      if (!shot) return;
      const address = (location.host + location.pathname).replace(/\/$/, '');
      const words = postcardWords(at);
      await Promise.race([
        document.fonts.load(wordsFont(40), words).catch(() => undefined),
        new Promise((r) => setTimeout(r, FONT_WAIT_MS)),
      ]);
      const card = composePostcard(shot, words, address);
      const blob = await new Promise<Blob | null>((r) => card.toBlob(r, 'image/jpeg', 0.92));
      if (blob) await save(blob, at);
      else say('The postcard could not be saved');
    } finally {
      flash.classList.remove('is-on');
      busy = false;
    }
  });
}
