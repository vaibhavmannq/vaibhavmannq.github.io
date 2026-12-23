import { describe, expect, it } from 'vitest';
import { projects } from '../../src/content/projects';

describe('projects content (spec §5.7)', () => {
  it('has unique, link-safe slugs', () => {
    const slugs = projects.map((project) => project.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9-]+$/);
  });

  it('fills every required field', () => {
    for (const project of projects) {
      expect(project.title.trim(), project.slug).not.toBe('');
      expect(project.role.trim(), project.slug).not.toBe('');
      expect(project.summary.trim(), project.slug).not.toBe('');
      expect(project.details.length, project.slug).toBeGreaterThan(0);
      expect(project.tools.length, project.slug).toBeGreaterThan(0);
      expect(Number.isInteger(project.year) && project.year >= 2020, project.slug).toBe(true);
    }
  });

  it('gives every cover alt text and every link https', () => {
    for (const project of projects) {
      if (project.cover) expect(project.cover.alt.trim(), project.slug).not.toBe('');
      for (const href of [project.links?.live, project.links?.repo]) {
        if (href !== undefined) expect(href, project.slug).toMatch(/^https:\/\//);
      }
    }
  });
});

describe('the case study (spec 2026-09-25 §4.8, storyboard F)', () => {
  it('gives every project a cover, the hard part, and only a measured number', () => {
    for (const project of projects) {
      expect(project.cover.src, project.slug).toMatch(/^\/projects\/.+\.jpg$/);
      expect(project.hardPart.trim(), project.slug).not.toBe('');
      if (project.metric) expect(project.metric.value, project.slug).toMatch(/\d/);
    }
  });

  it('no longer promises tonight’s real moon', () => {
    for (const project of projects) {
      expect([project.summary, ...project.details].join(' '), project.slug).not.toMatch(/tonight/i);
    }
  });
});

describe('the cards as Coast shows them', () => {
  it('never says the visitor is inside another project', () => {
    for (const p of projects) expect(`${p.aside} ${p.summary}`, p.slug).not.toMatch(/standing in it|you are on/i);
  });
  it('gives every project a live page to open', () => {
    for (const p of projects) expect(p.links?.live, p.slug).toMatch(/^https:\/\//);
  });
});
