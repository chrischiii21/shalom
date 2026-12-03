export const SECTION_TYPES = [
  'verse',
  'pre-chorus',
  'chorus',
  'bridge',
  'intro',
  'outro',
  'tag',
  'instrumental',
  'other',
] as const;

export type SectionType = (typeof SECTION_TYPES)[number];

export const SECTION_INFO: Record<SectionType, { label: string; idPrefix: string }> = {
  verse: { label: 'Verse', idPrefix: 'v' },
  'pre-chorus': { label: 'Pre-chorus', idPrefix: 'pc' },
  chorus: { label: 'Chorus', idPrefix: 'c' },
  bridge: { label: 'Bridge', idPrefix: 'b' },
  intro: { label: 'Intro', idPrefix: 'i' },
  outro: { label: 'Outro', idPrefix: 'o' },
  tag: { label: 'Tag', idPrefix: 't' },
  instrumental: { label: 'Instrumental', idPrefix: 'inst' },
  other: { label: 'Section', idPrefix: 'x' },
};

/** A piece of a lyric line: the chord played at that point (if any) and the words that follow it. */
export interface Segment {
  chord?: string;
  lyric: string;
}

export type Line = { kind: 'lyrics'; segments: Segment[] } | { kind: 'comment'; text: string };

export interface Section {
  /** Stable id used in song flows: v1, v2, c1, b1… */
  id: string;
  label: string;
  type: SectionType;
  lines: Line[];
}

export interface SongMeta {
  title?: string;
  artist?: string;
  key?: string;
  tempo?: number;
  time?: string;
  ccli?: string;
}

export interface ChordSheet {
  meta: SongMeta;
  sections: Section[];
}

/** A section reduced to plain lyric lines, for singers and the projector. */
export interface LyricSection {
  id: string;
  label: string;
  type: SectionType;
  lines: string[];
}

export interface Slide {
  sectionId: string;
  label: string;
  lines: string[];
}
