/**
 * Projects, as data (spec §5.7). Adding a project is one new entry here: the list on the Projects
 * page, its dialog and its deep link (#/projects/<slug>) all come from this file.
 */
export interface Project {
  /** Unique and kebab-case; the deep link is #/projects/<slug>. */
  slug: string;
  title: string;
  /** A few words set in italics beside the title. */
  aside?: string;
  year: number;
  /** What kind of thing it is, in two or three words: the card's small line beside the year. */
  kind: string;
  role: string;
  tools: readonly string[];
  /** One line, shown in the list. */
  summary: string;
  /** The dialog's paragraphs: what it is. */
  details: readonly string[];
  /** One real difficulty, in a sentence or two (storyboard F). */
  hardPart: string;
  /** One measured number, never an estimate. */
  metric?: { value: string; label: string };
  /**
   * The case study's picture; the caption says what it shows (storyboard F). `narrow` is the same moment cut for a
   * phone's wide, short strip, where a laptop screenshot's text would be too small to read.
   */
  cover: { src: string; alt: string; caption?: string; narrow?: string };
  /**
   * The card's picture on the Projects page, when it is not the cover. `focus` is the CSS object-position that keeps
   * the subject in view when a phone's card crops it narrow.
   */
  thumb?: { src: string; focus?: string };
  /**
   * The two tiles under the picture on a laptop (storyboard F): a clip of the thing itself, and a before and after
   * of its hard part. Both rendered from the real scene (scripts/capture.mjs).
   */
  extras?: {
    clip?: { src: string; poster: string; label: string };
    compare?: { src: string; alt: string; before: string; after: string };
    /** Phone screens of an app, shown upright side by side. */
    screens?: readonly { src: string; alt: string; label: string }[];
  };
  /** `also`: a second version of the same thing, between the live site and its source. */
  links?: { live?: string; repo?: string; also?: { href: string; label: string } };
}

export const projects: readonly Project[] = [
  {
    slug: 'coast',
    title: 'Coast',
    aside: 'from golden hour to sunrise',
    year: 2026,
    kind: 'WebGPU world',
    role: 'Design, code and art direction',
    tools: ['TypeScript', 'Three.js', 'WebGPU and TSL shaders', 'Blender', 'Python', 'Vite'],
    summary:
      'A coast you fly through from golden hour to sunrise: four scenes, drawn live in the browser, at your pace. And once more in 256 colours.',
    details: [
      'A real-time world on WebGPU in four scenes, each showing one craft: the cove (light on water), the arch in the flats (composition), the falls under the aurora (effects) and the inlet at sunrise (time of day). Each flight ends at rest; you choose Go on, Back or Pause. The land was built and its light baked in Blender and Python; the sky, sea, grass and light are drawn live each frame by shaders written in three.js’s TSL.',
      'The same coast exists a second time, as four pixel paintings in 256 colours, after the colour cycling of Mark Ferrari. Nothing in those pictures moves: water, wind and a whole day and night are only the colours changing.',
    ],
    hardPart:
      'Making it run on the laptop it was built on. Its Intel graphics took 1 to 7 seconds to compile each shader, and the page froze whenever one was needed mid-frame. Now every shader is built off the frame while the loading screen is up, and the sea and the waterfall only work out the noise a pixel can actually show.',
    // Measured 2026-12-07 (world s51, production builds, two rides each): move 1, the slowest flight, before (280cb80)
    // 31.6 / 31.5 fps and after (5e49754) 41.3 / 42.5 fps; the plants drawn only where the camera can see them.
    metric: { value: '32 → 42 fps', label: 'the slowest flight, on an Intel UHD laptop' },
    cover: {
      src: '/projects/coast-cover.jpg',
      alt: 'Night at the lagoon: a waterfall under a green aurora, two paper lanterns glowing on the dark water',
      caption: 'Frame from the live world · Night, the lagoon',
    },
    // Cover reshot 2026-12-07 from the shipped build (world 6aac80b, rest 4, ultra tier, controls hidden).
    thumb: { src: '/projects/coast-cover.jpg', focus: '67% 50%' },
    links: {
      live: 'https://vaibhavmannq.github.io/coast/',
      also: { href: 'https://vaibhavmannq.github.io/coast-256/', label: 'See it in 256 colours' },
      repo: 'https://github.com/vaibhavmannq/vaibhavmannq.github.io/tree/world',
    },
  },
  {
    slug: 'moonlit',
    title: 'Moonlit',
    aside: 'you’re standing in it',
    year: 2026,
    kind: 'WebGPU website',
    role: 'Design and code',
    tools: ['TypeScript', 'Three.js', 'WebGPU and WebGL2', 'Lenis', 'Vite'],
    summary: 'The journey you are on: a moonlit sea whose moon fills as you travel.',
    details: [
      'My first project, built from scratch. The sea is drawn by a shader that follows every pixel’s ray down to the water, each frame, and the moon waxes from crescent to full as you travel.',
    ],
    hardPart:
      'Keeping it smooth on an ordinary laptop. Almost all of the sea’s cost turned out to be rays creeping through empty air above the waves, so each ray now starts at the highest surface it could meet; and the frame rate follows the screen, so 90 and 144 Hz displays no longer read as slow.',
    // Measured 2026-09-26, plan 1 Task 7 (docs/superpowers/specs/2026-09-13-moonlit-portfolio-design.md S39).
    metric: { value: '31.6 → 58 fps', label: 'the sea at 80% sharpness on an Intel UHD laptop' },
    cover: {
      src: '/projects/moonlit-cover.jpg',
      alt: 'The full moon on wet black sand, rendered by the site',
      caption: 'Frame from the live shader · full moon',
    },
    extras: {
      clip: {
        src: '/projects/moonlit-voyage.mp4',
        poster: '/projects/moonlit-voyage-poster.jpg',
        label: 'Sea to shore · six seconds of the live scene',
      },
      compare: {
        src: '/projects/moonlit-tiers.jpg',
        alt: 'The same full-moon moment at the lowest tier and at tier 3, side by side: the left is softer, with no glow',
        before: 'Tier 0 · 40% sharpness, no glow',
        after: 'Tier 3 · 80% sharpness, with glow',
      },
    },
    links: { repo: 'https://github.com/vaibhavmannq/vaibhavmannq.github.io' },
  },
  {
    slug: 'eventide',
    title: 'Eventide',
    aside: 'everyone’s even by nightfall',
    year: 2026,
    kind: 'Full-stack app',
    role: 'Design, code and infrastructure',
    tools: ['TypeScript', 'PostgreSQL', 'Cloudflare Workers', 'Hono', 'Preact', 'Tauri', 'Playwright'],
    summary: 'Split costs with a flat, a trip or a dinner, and settle up in as few payments as possible.',
    details: [
      'A Splitwise-style app that runs in the browser and as Android, Windows and Linux apps, and keeps working offline. Every expense is double-entry bookkeeping: its postings must sum to zero or Postgres refuses the commit, and nothing is ever edited, only reversed, so the history can always be audited.',
      'It runs entirely on free tiers: one Cloudflare Worker serves the app and the API, in front of Postgres on Neon. Each person can only ever read their own groups, and that is enforced by the database itself, not just the code.',
    ],
    hardPart:
      'Saving exactly once over a bad connection. A phone often loses the answer to a request that did succeed, then sends it again. Every change carries a key that the server remembers along with its answer, so a retry gets back the same reply and never a second expense; and two people editing the same expense at once can’t overwrite each other.',
    // Measured 2026-10-25: npm run crash in the eventide repo (docs/PERFORMANCE.md).
    metric: { value: '800 sent → 800 saved', label: 'server killed 15 times mid-write, none lost or doubled' },
    // Captured 2026-11-08 from the real app (the eventide repo's build) with invented demo data: no real names or money.
    cover: {
      src: '/projects/eventide-cover.jpg',
      narrow: '/projects/eventide-card.jpg',
      alt: 'Eventide on a laptop: the Goa trip group, “You’re owed ₹12,234.87” beside a half moon, the three payments that settle it, and the activity by day',
      caption: 'The app on a laptop · a trip’s balances (demo data)',
    },
    thumb: { src: '/projects/eventide-card.jpg', focus: '98% 40%' },
    extras: {
      screens: [
        {
          src: '/projects/eventide-groups.jpg',
          alt: 'The groups screen on a phone: each group has a moon that fills as its debts are settled; Friday dinner is full and reads “Everyone’s even”',
          label: 'Each moon fills as a group settles',
        },
        {
          src: '/projects/eventide-split.jpg',
          alt: 'Adding an expense on a phone: ₹3,860.50 split by percentage, 40, 20, 20 and 20, with each share worked out to the paisa',
          label: 'Split equally, exactly, by percent or by shares',
        },
      ],
    },
    links: {
      live: 'https://eventide.vaibhavmann-10.workers.dev',
      repo: 'https://github.com/vaibhavmannq/eventide',
    },
  },
];

/**
 * Projects on the way. Each is one quiet line under the cards, not a card of its own (2026-11-08: with two real
 * projects, a third "Coming soon" card pushed Eventide behind a sideways scroll on a phone). When a project is ready,
 * it moves into `projects` above and its line here goes.
 */
export const upcoming: readonly string[] = ['Another project is on its way.'];
