import { describe, expect, it } from 'vitest';
import {
  autoFormatSongText,
  buildSlides,
  chordsOverLyricsToChordPro,
  defaultFlow,
  isChordLine,
  parseChordPro,
  parseLyricLine,
  toChordPro,
  toNumbersSheet,
  toPlainLyrics,
  transposeSheetToKey,
} from '../src';

// "Amazing Grace" (John Newton, 1779) is in the public domain.
const AMAZING_GRACE = `{title: Amazing Grace}
{artist: John Newton}
{key: G}
{tempo: 72}
{time: 3/4}

{start_of_verse: Verse 1}
A[G]mazing [G7]grace, how [C]sweet the [G]sound
That [G]saved a wretch like [D]me
{end_of_verse}

{start_of_verse}
'Twas [G]grace that [G7]taught my [C]heart to [G]fear
And [G]grace my fears re[D]lieved
{end_of_verse}

{comment: Soft, guitar only}
`;

describe('parseLyricLine', () => {
  it('splits chords and lyrics', () => {
    expect(parseLyricLine('A[G]mazing [G7]grace')).toEqual([
      { lyric: 'A' },
      { chord: 'G', lyric: 'mazing ' },
      { chord: 'G7', lyric: 'grace' },
    ]);
  });

  it('handles chord-only lines', () => {
    expect(parseLyricLine('[G] [C] [D]')).toEqual([
      { chord: 'G', lyric: ' ' },
      { chord: 'C', lyric: ' ' },
      { chord: 'D', lyric: '' },
    ]);
  });
});

describe('parseChordPro', () => {
  it('reads metadata and sections', () => {
    const sheet = parseChordPro(AMAZING_GRACE);
    expect(sheet.meta).toEqual({ title: 'Amazing Grace', artist: 'John Newton', key: 'G', tempo: 72, time: '3/4' });
    expect(sheet.sections.map((s) => [s.id, s.label, s.type])).toEqual([
      ['v1', 'Verse 1', 'verse'],
      ['v2', 'Verse 2', 'verse'],
      ['v3', 'Verse 3', 'verse'],
    ]);
    expect(sheet.sections[0]?.lines).toHaveLength(2);
    expect(sheet.sections[2]?.lines[0]).toEqual({ kind: 'comment', text: 'Soft, guitar only' });
  });

  it('understands plain headers and puts loose lyrics in Verse 1', () => {
    const sheet = parseChordPro(`[G]First line
Chorus:
[C]Sing it
Verse 2
[D]Second verse
[Bridge]
[Em]Bridge line
CHORUS
[C]Sing again`);
    expect(sheet.sections.map((s) => [s.id, s.label])).toEqual([
      ['v1', 'Verse 1'],
      ['c1', 'Chorus'],
      ['v2', 'Verse 2'],
      ['b1', 'Bridge'],
      ['c2', 'Chorus 2'],
    ]);
    expect(defaultFlow(sheet)).toEqual(['v1', 'c1', 'v2', 'b1', 'c2']);
  });

  it('round-trips through toChordPro', () => {
    const sheet = parseChordPro(AMAZING_GRACE);
    expect(parseChordPro(toChordPro(sheet))).toEqual(sheet);
  });
});

describe('transposition views', () => {
  it('transposes to the lineup key', () => {
    const sheet = transposeSheetToKey(parseChordPro(AMAZING_GRACE), 'G', 'A');
    const first = sheet.sections[0]?.lines[0];
    expect(first?.kind === 'lyrics' && first.segments.map((s) => s.chord)).toEqual([undefined, 'A', 'A7', 'D', 'A']);
    expect(sheet.meta.key).toBe('A');
  });

  it('spells flat keys with flats', () => {
    const sheet = transposeSheetToKey(parseChordPro(AMAZING_GRACE), 'G', 'F');
    const second = sheet.sections[0]?.lines[1];
    expect(second?.kind === 'lyrics' && second.segments.map((s) => s.chord)).toEqual([undefined, 'F', 'C']);
    const bb = transposeSheetToKey(parseChordPro('[C]Hi [D]there'), 'C', 'Bb');
    const line = bb.sections[0]?.lines[0];
    expect(line?.kind === 'lyrics' && line.segments.map((s) => s.chord)).toEqual(['Bb', 'C']);
  });

  it('shows Nashville numbers', () => {
    const sheet = toNumbersSheet(parseChordPro(AMAZING_GRACE), 'G');
    const first = sheet.sections[0]?.lines[0];
    expect(first?.kind === 'lyrics' && first.segments.map((s) => s.chord)).toEqual([undefined, '1', '17', '4', '1']);
  });
});

describe('lyrics and slides', () => {
  it('strips chords and comments for singers', () => {
    const lyrics = toPlainLyrics(parseChordPro(AMAZING_GRACE));
    expect(lyrics[0]?.lines).toEqual(['Amazing grace, how sweet the sound', 'That saved a wretch like me']);
    expect(lyrics[2]?.lines).toEqual([]);
  });

  it('builds projector slides in flow order', () => {
    const sheet = parseChordPro(`Verse 1
[G]Line one
[C]Line two
[D]Line three
Chorus
[G]Chorus line`);
    const slides = buildSlides(sheet, ['v1', 'c1', 'c1'], { linesPerSlide: 2 });
    expect(slides).toEqual([
      { sectionId: 'v1', label: 'Verse 1', lines: ['Line one', 'Line two'] },
      { sectionId: 'v1', label: 'Verse 1', lines: ['Line three'] },
      { sectionId: 'c1', label: 'Chorus', lines: ['Chorus line'] },
      { sectionId: 'c1', label: 'Chorus', lines: ['Chorus line'] },
    ]);
  });
});

describe('chords-over-lyrics import', () => {
  it('detects chord lines', () => {
    expect(isChordLine('G      C    D/F#  Em')).toBe(true);
    expect(isChordLine('| G  /  C  | x2')).toBe(true);
    expect(isChordLine('A mighty fortress')).toBe(false);
    expect(isChordLine('')).toBe(false);
  });

  it('merges chords into the lyric below at the same columns', () => {
    const chords1 = 'G' + ' '.repeat(7) + 'G7' + ' '.repeat(9) + 'C' + ' '.repeat(9) + 'G';
    const chords2 = 'G' + ' '.repeat(24) + 'D';
    const pasted = `Verse 1
${chords1}
Amazing grace, how sweet the sound
${chords2}
That saved a wretch like me

Intro
G  C  D`;
    const chordPro = chordsOverLyricsToChordPro(pasted);
    expect(chordPro).toBe(`Verse 1
[G]Amazing [G7]grace, how [C]sweet the [G]sound
[G]That saved a wretch like [D]me

Intro
[G] [C] [D]
`);
    const sheet = parseChordPro(chordPro);
    expect(sheet.sections.map((s) => s.label)).toEqual(['Verse 1', 'Intro']);
    expect(toPlainLyrics(sheet)[0]?.lines[0]).toBe('Amazing grace, how sweet the sound');
  });

  it('auto-formats Google / web pastes with messy headers, blank chord gaps, and multi-stanza lyrics', () => {
    const pasted = `Title: Goodness of God
Artist: Bethel Music
Key: G
Tempo: 63

[V1:]
[ch]G[/ch]       [ch]C[/ch]

I love You, Lord
[Chorus]
All my life You have been faithful`;
    const formatted = autoFormatSongText(pasted);
    expect(formatted.meta).toEqual({ title: 'Goodness of God', artist: 'Bethel Music', key: 'G', tempo: 63 });
    expect(formatted.chordPro).toBe(`Verse 1
[G]I love Y[C]ou, Lord

Chorus
All my life You have been faithful`);

    const plainGoogleLyrics = `Amazing grace how sweet the sound
That saved a wretch like me

I once was lost but now am found
Was blind but now I see`;
    const split = autoFormatSongText(plainGoogleLyrics);
    expect(split.chordPro).toBe(`Verse 1
Amazing grace how sweet the sound
That saved a wretch like me

Verse 2
I once was lost but now am found
Was blind but now I see`);

    const keylessSheet = `C      G       Am     F
Praise God from whom all blessings flow
C      G       C
Praise Him all creatures here below`;
    const detected = autoFormatSongText(keylessSheet);
    expect(detected.meta.key).toBe('C');
    expect(detected.chordPro).toContain('[C]Praise [G]God');
  });
});
