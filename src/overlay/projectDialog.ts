import type { Project } from '../content/projects';

export interface ProjectDialog {
  /** Fills the dialog with a project and opens it. False for a slug that is not in the data. */
  open(slug: string): boolean;
  close(): void;
  readonly isOpen: boolean;
}

/**
 * The project details dialog (spec §3.2, §10.2): a native modal <dialog>, so the page behind it is
 * inert, focus moves in, and Esc closes it. `onClosed` runs however it closes: Esc, the Close
 * button, a click on the dimmed backdrop, or the address changing.
 */
export function createProjectDialog(
  dialog: HTMLDialogElement,
  projects: readonly Project[],
  onClosed: () => void,
): ProjectDialog {
  const part = <T extends HTMLElement>(selector: string): T => {
    const element = dialog.querySelector<T>(selector);
    if (element === null) throw new Error(`${selector} is missing from #${dialog.id}`);
    return element;
  };
  const meta = part('[data-project-meta]');
  const crumb = part('[data-project-crumb]');
  const title = part('[data-project-title]');
  const aside = part('[data-project-aside]');
  const facts = part('[data-project-facts]');
  const caption = part('[data-project-caption]');
  const text = part('[data-project-text]');
  const links = part('[data-project-links]');
  const cover = part<HTMLImageElement>('[data-project-cover]');
  const coverNarrow = part<HTMLSourceElement>('[data-project-cover-narrow]');
  const hard = part('[data-project-hard]');
  const metric = part('[data-project-metric]');
  const metricValue = part('[data-project-metric-value]');
  const metricLabel = part('[data-project-metric-label]');
  const extras = part('[data-project-extras]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let clip: HTMLVideoElement | null = null;

  const tile = (media: HTMLElement, ...captions: string[]) => {
    const figure = document.createElement('figure');
    figure.className = 'project-dialog__tile';
    if (media instanceof HTMLImageElement && media.dataset.screen !== undefined)
      figure.classList.add('project-dialog__tile--screen');
    const label = document.createElement('figcaption');
    label.className = 'project-dialog__caption';
    for (const text of captions) {
      const span = document.createElement('span');
      span.textContent = text;
      label.append(span);
    }
    figure.append(media, label);
    return figure;
  };

  part<HTMLButtonElement>('[data-project-close]').addEventListener('click', () => dialog.close());
  // The body fills the dialog, so a click that lands on the dialog element itself is on the backdrop.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    clip?.pause();
    onClosed();
  });

  const link = (href: string, label: string) => {
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.target = '_blank';
    anchor.rel = 'noopener';
    anchor.textContent = label;
    const note = document.createElement('span');
    note.className = 'visually-hidden';
    note.textContent = ' (opens in a new tab)';
    anchor.append(note);
    return anchor;
  };

  const fill = (project: Project) => {
    meta.textContent = `${project.year} · ${project.role}`;
    crumb.textContent = project.title;
    title.textContent = project.title;
    aside.textContent = project.aside ?? '';
    aside.hidden = project.aside === undefined;
    facts.replaceChildren(
      ...(
        [
          ['Year', String(project.year)],
          ['Role', project.role],
          ['Stack', project.tools.join(', ')],
        ] as const
      ).flatMap(([term, value]) => {
        const dt = document.createElement('dt');
        dt.textContent = term;
        const dd = document.createElement('dd');
        dd.textContent = value;
        return [dt, dd];
      }),
    );
    // A phone gets the narrow cut when there is one; the <source> must be emptied otherwise, or the last project's
    // narrow picture would stay.
    if (project.cover.narrow) coverNarrow.srcset = project.cover.narrow;
    else coverNarrow.removeAttribute('srcset');
    cover.src = project.cover.src;
    cover.alt = project.cover.alt;
    caption.textContent = project.cover.caption ?? '';
    caption.hidden = project.cover.caption === undefined;

    const tiles: HTMLElement[] = [];
    clip = null;
    if (project.extras?.clip) {
      // Muted and looping, with its controls showing: moving pictures that last longer than five seconds must be
      // possible to pause (WCAG 2.2.2). It plays by itself only without reduced motion (open() below).
      const video = document.createElement('video');
      video.src = project.extras.clip.src;
      video.poster = project.extras.clip.poster;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'none';
      video.controls = true;
      video.setAttribute('aria-label', project.extras.clip.label);
      tiles.push(tile(video, project.extras.clip.label));
      clip = video;
    }
    if (project.extras?.compare) {
      const image = document.createElement('img');
      image.src = project.extras.compare.src;
      image.alt = project.extras.compare.alt;
      image.loading = 'lazy';
      tiles.push(tile(image, project.extras.compare.before, project.extras.compare.after));
    }
    for (const screen of project.extras?.screens ?? []) {
      const image = document.createElement('img');
      image.src = screen.src;
      image.alt = screen.alt;
      image.loading = 'lazy';
      image.dataset.screen = '';
      tiles.push(tile(image, screen.label));
    }
    extras.replaceChildren(...tiles);
    // Upright phone screens want a different sheet on a laptop: the picture at its own shape, the screens below it.
    dialog.classList.toggle('project-dialog--screens', (project.extras?.screens?.length ?? 0) > 0);
    hard.textContent = project.hardPart;
    metricValue.textContent = project.metric?.value ?? '';
    metricLabel.textContent = project.metric?.label ?? '';
    metric.hidden = project.metric === undefined;
    text.replaceChildren(
      ...project.details.map((paragraph) => {
        const element = document.createElement('p');
        element.textContent = paragraph;
        return element;
      }),
    );
    const anchors: HTMLAnchorElement[] = [];
    if (project.links?.live) anchors.push(link(project.links.live, 'Visit the live site'));
    if (project.links?.also) anchors.push(link(project.links.also.href, project.links.also.label));
    if (project.links?.repo) anchors.push(link(project.links.repo, 'Source code on GitHub'));
    links.replaceChildren(...anchors);
    links.hidden = anchors.length === 0;
  };

  return {
    open(slug) {
      const project = projects.find((candidate) => candidate.slug === slug);
      if (project === undefined) return false;
      fill(project);
      if (!dialog.open) dialog.showModal();
      // A swap from another case study starts at the top, not where the last one was scrolled to.
      dialog.scrollTop = 0;
      if (clip && !reducedMotion.matches) {
        // A browser may refuse to play; the poster and the controls are still there.
        clip.play().catch(() => {});
      }
      return true;
    },
    close() {
      if (dialog.open) dialog.close();
    },
    get isOpen() {
      return dialog.open;
    },
  };
}
