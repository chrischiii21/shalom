import {
  buildSlides,
  buildVerseSlides,
  isTranslationCode,
  parseChordPro,
  parseRef,
  type BibleData,
  type DeckSlide,
  type VerseSlide,
} from '@shalom/shared';
import type { CSSProperties } from 'react';
import type { ConsoleBehaviorSettings, ServiceBundle, SlideTheme, Song } from './bridge';

export type Slide =
  | { kind: 'lyrics'; label: string; lines: string[]; footer?: string }
  | { kind: 'verse'; verse: VerseSlide }
  | { kind: 'image'; src: string }
  | { kind: 'text'; title?: string; body?: string }
  | { kind: 'deck'; slide: DeckSlide }
  | { kind: 'logo' };

export interface SlideGroup {
  heading: string;
  slides: Slide[];
  /** Which entry's background these slides use: `song:<id>`, `sermon` or `announcements`. */
  themeKey?: string;
}

/** A background chosen for one entry (a song, the sermon or the announcements), saved on this laptop. */
export type EntryThemes = Record<string, Partial<SlideTheme>>;

/** The service-wide look with an entry's own background on top, if it has one. */
export function themeForEntry(theme: SlideTheme, entryThemes: EntryThemes, key: string | undefined): SlideTheme {
  const own = key ? entryThemes[key] : undefined;
  return own ? { ...theme, ...own } : theme;
}

/** One entry of the running order, with its slides. */
export interface OrderItem {
  /** 'song' is a song added on the console for a request: kept on this laptop only. */
  kind: 'lineup' | 'sermon' | 'announcement' | 'song';
  refId: string;
  title: string;
  groups: SlideGroup[];
}

/** What the projector shows. The output window draws only from this. */
export interface LiveState {
  mode: 'slide' | 'black' | 'clear' | 'logo';
  slide?: Slide;
  theme?: SlideTheme;
  logo?: string;
  transition?: 'cut' | 'fade';
  transitionMs?: number;
}

export const DEFAULT_THEME: SlideTheme = {
  presetId: 'midnight',
  backgroundType: 'gradient',
  background: 'radial-gradient(ellipse 90% 80% at 50% 10%, #16233b 0%, #090d16 70%, #05070b 100%)',
  textColor: '#f8fafc',
  fontFamily: 'Geist Variable',
  fontSize: 48,
  showCornerLogo: false,
  layout: 'center',
  textShadow: true,
  glassBackdrop: false,
  overlayOpacity: 0.35,
};

export const DEFAULT_BEHAVIOR: ConsoleBehaviorSettings = {
  previewFirst: false,
  transition: 'fade',
  fadeMs: 400,
};

export interface SlidePreset {
  id: string;
  name: string;
  desc: string;
  patch: Partial<SlideTheme>;
}

export const SLIDE_PRESETS: SlidePreset[] = [
  {
    id: 'midnight',
    name: 'Midnight Sanctuary',
    desc: 'Deep navy glow with crisp white type',
    patch: {
      presetId: 'midnight',
      backgroundType: 'gradient',
      background: 'radial-gradient(ellipse 90% 80% at 50% 10%, #16233b 0%, #090d16 70%, #05070b 100%)',
      textColor: '#f8fafc',
      textShadow: true,
      glassBackdrop: false,
    },
  },
  {
    id: 'copper',
    name: 'Warm Copper Glow',
    desc: 'Subtle sanctuary amber radiance',
    patch: {
      presetId: 'copper',
      backgroundType: 'gradient',
      background: 'radial-gradient(ellipse 85% 70% at 50% 0%, #3f1f12 0%, #150c09 65%, #080606 100%)',
      textColor: '#fdf6ef',
      textShadow: true,
      glassBackdrop: false,
    },
  },
  {
    id: 'emerald',
    name: 'Emerald Chapel',
    desc: 'Calm deep teal-slate atmosphere',
    patch: {
      presetId: 'emerald',
      backgroundType: 'gradient',
      background: 'radial-gradient(ellipse 80% 75% at 75% 10%, #0d322c 0%, #081415 62%, #05080a 100%)',
      textColor: '#f3fbf8',
      textShadow: true,
      glassBackdrop: false,
    },
  },
  {
    id: 'velvet',
    name: 'Velvet Dusk',
    desc: 'Rich plum-indigo evening worship',
    patch: {
      presetId: 'velvet',
      backgroundType: 'gradient',
      background: 'linear-gradient(135deg, #160e26 0%, #271738 48%, #0c0914 100%)',
      textColor: '#faf7ff',
      textShadow: true,
      glassBackdrop: false,
    },
  },
  {
    id: 'glass-stage',
    name: 'Frosted Broadcast',
    desc: 'Sleek lower-third glass plate',
    patch: {
      presetId: 'glass-stage',
      backgroundType: 'gradient',
      background: 'linear-gradient(145deg, #0d1424 0%, #18283e 50%, #0b101b 100%)',
      textColor: '#ffffff',
      layout: 'lower-third',
      glassBackdrop: true,
      textShadow: true,
    },
  },
  {
    id: 'editorial',
    name: 'Editorial Stone',
    desc: 'Warm charcoal with left-aligned type',
    patch: {
      presetId: 'editorial',
      backgroundType: 'gradient',
      background: 'linear-gradient(160deg, #1d1b18 0%, #29241f 50%, #11100e 100%)',
      textColor: '#f7f3eb',
      layout: 'editorial',
      glassBackdrop: false,
      textShadow: true,
    },
  },
  {
    id: 'daylight',
    name: 'Daylight Paper',
    desc: 'Bright warm room or sunlit LED wall',
    patch: {
      presetId: 'daylight',
      backgroundType: 'gradient',
      background: 'linear-gradient(160deg, #f7f5f0 0%, #eae5dc 100%)',
      textColor: '#151412',
      layout: 'center',
      glassBackdrop: false,
      textShadow: false,
    },
  },
  {
    id: 'blackout',
    name: 'Pure Black',
    desc: 'Classic projector key / zero background',
    patch: {
      presetId: 'blackout',
      backgroundType: 'color',
      background: '#000000',
      textColor: '#ffffff',
      layout: 'center',
      glassBackdrop: false,
      textShadow: false,
    },
  },
];

function lineupGroups(bundle: ServiceBundle, library: Song[] = []): SlideGroup[] {
  const songs = new Map(bundle.songs.map((s) => [s.id, s]));
  for (const song of library) {
    if (songs.has(song.id)) songs.set(song.id, song);
  }
  return (bundle.lineup?.entries ?? []).flatMap((entry) => {
    const song = songs.get(entry.songId);
    return song ? [songGroup(song, entry.flow, bundle.church.ccliLicenseNumber)] : [];
  });
}

function sermonGroups(bundle: ServiceBundle, bibles: BibleData[]): SlideGroup[] {
  const sermon = bundle.sermon;
  if (!sermon) return [];
  const groups: SlideGroup[] = [];

  if (sermon.mode === 'deck' && sermon.deckSlides?.length) {
    const deckGroupSlides: Slide[] = [];
    for (const s of sermon.deckSlides) {
      if (s.layout === 'scripture') {
        const ref = s.verseRef ? parseRef(s.verseRef) : null;
        const chosen = (s.translations ?? ['ceb1917', 'kjv']).filter(isTranslationCode);
        const texts = chosen.map((code) => bibles.find((b) => b.translation === code)).filter((b): b is BibleData => Boolean(b));
        const verseSlides: Slide[] = ref ? buildVerseSlides(ref, texts).map((v) => ({ kind: 'verse', verse: v })) : [];
        if (verseSlides.length) {
          deckGroupSlides.push(...verseSlides);
        } else {
          deckGroupSlides.push({
            kind: 'deck',
            slide: {
              ...s,
              layout: 'quote',
              body: s.verseRef || s.body || 'Enter verse reference',
              subtitle: s.title,
            },
          });
        }
      } else {
        deckGroupSlides.push({ kind: 'deck', slide: s });
      }
    }
    return [{ heading: sermon.title || 'Presentation', slides: deckGroupSlides, themeKey: 'sermon' }];
  }

  if (sermon.title) groups.push({ heading: 'Title', slides: [{ kind: 'text', title: sermon.title, body: sermon.speaker }] });
  if (sermon.mode === 'slides') {
    groups.push({ heading: 'Slides', slides: sermon.slideImages.map((src) => ({ kind: 'image', src })) });
  } else {
    for (const verse of sermon.verses) {
      const ref = parseRef(verse.ref);
      const chosen = verse.translations.filter(isTranslationCode);
      const texts = chosen.map((code) => bibles.find((b) => b.translation === code)).filter((b): b is BibleData => Boolean(b));
      const slides: Slide[] = ref ? buildVerseSlides(ref, texts).map((v) => ({ kind: 'verse', verse: v })) : [];
      groups.push({
        heading: verse.ref,
        slides: slides.length ? slides : [{ kind: 'text', title: verse.ref, body: texts.length ? '' : 'Bible text not installed on this laptop' }],
      });
    }
  }
  if (sermon.mainPoints.length) {
    groups.push({ heading: 'Main points', slides: sermon.mainPoints.map((point) => ({ kind: 'text', body: point })) });
  }
  return groups.map((group) => ({ ...group, themeKey: 'sermon' }));
}

/** Slides for one song in its default flow, with the CCLI line on the first slide. */
function songGroup(song: Song, flow: string[] | undefined, ccliLicense?: string): SlideGroup {
  const ccli = song.ccliNumber && ccliLicense ? `CCLI Song #${song.ccliNumber} · CCLI Licence #${ccliLicense}` : undefined;
  const sheet = parseChordPro(song.chordPro);
  const slides: Slide[] = buildSlides(sheet, flow?.length ? flow : sheet.sections.map((s) => s.id)).map((s, i) => ({
    kind: 'lyrics',
    label: s.label,
    lines: s.lines,
    ...(i === 0 && ccli ? { footer: `${song.title}${song.artist ? ` · ${song.artist}` : ''} · ${ccli}` } : {}),
  }));
  return { heading: song.title, slides, themeKey: `song:${song.id}` };
}

/** The running order with every item's slides, ready to click through. */
export function buildOrder(bundle: ServiceBundle, bibles: BibleData[], library: Song[] = []): OrderItem[] {
  return bundle.service.order.map((item) => {
    if (item.kind === 'song') {
      const song = library.find((s) => s.id === item.refId) ?? bundle.songs.find((s) => s.id === item.refId);
      return { ...item, title: song?.title ?? 'Song', groups: song ? [songGroup(song, song.defaultFlow, bundle.church.ccliLicenseNumber)] : [] };
    }
    if (item.kind === 'lineup') return { ...item, title: 'Worship', groups: lineupGroups(bundle, library) };
    if (item.kind === 'sermon') return { ...item, title: bundle.sermon?.title || 'Sermon', groups: sermonGroups(bundle, bibles) };
    return {
      ...item,
      title: 'Announcements',
      groups: [
        {
          heading: 'Announcements',
          slides: (bundle.announcement?.slides ?? []).map((s) => ({ kind: 'text' as const, ...s })),
          themeKey: 'announcements',
        },
      ],
    };
  });
}

/** Font size given in pixels at 1080p, as container units so it scales to any slide size. */
const size = (px: number) => `${(px / 1080) * 100}cqh`;

function isLightText(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 128;
}

export function SlideView({
  slide,
  theme = DEFAULT_THEME,
  logo,
  animateVideo = true,
}: {
  slide?: Slide;
  theme?: SlideTheme;
  logo?: string;
  animateVideo?: boolean;
}) {
  const deckOverride = slide?.kind === 'deck' ? slide.slide : undefined;
  const customBg = deckOverride?.background;
  const effectiveTextColor = deckOverride?.textColor || theme.textColor;
  const isMedia = !customBg && (theme.backgroundType === 'image' || theme.backgroundType === 'video');
  const background: CSSProperties = customBg
    ? { background: customBg }
    : theme.backgroundType === 'image'
      ? { backgroundImage: `url("${theme.background}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
      : theme.backgroundType === 'video'
        ? { background: '#000000' }
        : { background: theme.background };

  const lightInk = isLightText(effectiveTextColor);
  const shadow = theme.textShadow
    ? { textShadow: lightInk ? '0 3px 18px rgb(0 0 0 / 0.6)' : '0 2px 10px rgb(255 255 255 / 0.4)' }
    : {};

  const text: CSSProperties = {
    color: effectiveTextColor,
    fontFamily: `"${theme.fontFamily}", "Geist Variable", system-ui, sans-serif`,
    ...shadow,
  };

  const layout = theme.layout ?? 'center';
  const corner = theme.showCornerLogo && logo && (slide?.kind === 'lyrics' || slide?.kind === 'verse');
  const overlayOpacity = isMedia ? (theme.overlayOpacity ?? 0.35) : 0;
  const glassPlateStyle: CSSProperties = theme.glassBackdrop
    ? {
        background: lightInk ? 'rgb(8 10 16 / 0.48)' : 'rgb(255 255 255 / 0.72)',
        backdropFilter: 'blur(18px) saturate(160%)',
        WebkitBackdropFilter: 'blur(18px) saturate(160%)',
        border: lightInk ? '1px solid rgb(255 255 255 / 0.16)' : '1px solid rgb(0 0 0 / 0.10)',
        boxShadow: '0 8px 32px rgb(0 0 0 / 0.25)',
      }
    : {};

  const layoutPosition =
    layout === 'lower-third'
      ? 'justify-end items-stretch pb-[6cqh] px-[5cqw]'
      : layout === 'editorial'
        ? 'justify-center items-start px-[8cqw] text-left'
        : 'justify-center items-center p-[5cqw] text-center';

  const contentAlign =
    layout === 'lower-third' ? 'text-left px-[3.5cqw] py-[3cqh] rounded-[2cqh]' : layout === 'editorial' ? 'text-left' : 'text-center';

  return (
    <div className="slide w-full" style={{ ...background, ...text }}>
      {!customBg && theme.backgroundType === 'video' && theme.background && (
        <video
          key={`${theme.background}-${animateVideo ? 'play' : 'thumb'}`}
          src={animateVideo ? theme.background : `${theme.background}#t=0.1`}
          autoPlay={animateVideo}
          loop={animateVideo}
          muted
          playsInline
          preload={animateVideo ? 'auto' : 'metadata'}
          className="pointer-events-none absolute inset-0 size-full object-cover"
        />
      )}

      {overlayOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ backgroundColor: lightInk ? `rgb(0 0 0 / ${overlayOpacity})` : `rgb(255 255 255 / ${overlayOpacity})` }}
        />
      )}

      {slide?.kind === 'lyrics' && (
        <div className={`absolute inset-0 flex flex-col ${layoutPosition}`}>
          <div
            className={`${contentAlign} ${theme.glassBackdrop && layout !== 'lower-third' ? 'rounded-[2.4cqh] px-[4cqw] py-[3.5cqh]' : ''}`}
            style={{
              ...glassPlateStyle,
              fontSize: size(theme.fontSize * (layout === 'lower-third' ? 1.25 : 1.5)),
              lineHeight: 1.32,
            }}
          >
            {slide.lines.map((line, i) => (
              <p key={i} className="font-medium tracking-[-0.01em]">
                {line}
              </p>
            ))}
          </div>
          {slide.footer && (
            <p className="absolute right-[4cqw] bottom-[2.5cqh] left-[4cqw] text-center opacity-65" style={{ fontSize: size(21) }}>
              {slide.footer}
            </p>
          )}
        </div>
      )}

      {slide?.kind === 'verse' && (
        <VerseView verse={slide.verse} fontSize={theme.fontSize} layout={layout} glassPlateStyle={theme.glassBackdrop ? glassPlateStyle : undefined} />
      )}

      {slide?.kind === 'image' && <img src={slide.src} alt="" className="absolute inset-0 size-full object-contain" />}

      {slide?.kind === 'text' && (
        <div className={`absolute inset-0 flex flex-col ${layout === 'editorial' ? 'items-start px-[8cqw] text-left' : 'items-center p-[7cqw] text-center'} justify-center`}>
          <div
            className={`flex flex-col gap-[2.5cqh] ${theme.glassBackdrop ? 'rounded-[2.4cqh] px-[4.5cqw] py-[4cqh]' : ''}`}
            style={glassPlateStyle}
          >
            {slide.title && (
              <p className="font-bold leading-[1.06] tracking-[-0.025em]" style={{ fontSize: size(theme.fontSize * 1.75) }}>
                {slide.title}
              </p>
            )}
            {slide.body && (
              <p className="whitespace-pre-line opacity-90" style={{ fontSize: size(theme.fontSize * 1.05) }}>
                {slide.body}
              </p>
            )}
          </div>
        </div>
      )}

      {slide?.kind === 'deck' && (
        <DeckSlideCanvas
          s={slide.slide}
          fontSize={theme.fontSize}
          lightInk={lightInk}
          glassPlateStyle={theme.glassBackdrop ? glassPlateStyle : undefined}
        />
      )}

      {slide?.kind === 'logo' && logo && (
        <img src={logo} alt="" className="absolute inset-0 m-auto max-h-[50%] max-w-[60%] object-contain" />
      )}

      {corner && <img src={logo} alt="" className="absolute right-[2.5cqw] bottom-[3cqh] h-[7.5cqh] opacity-80" />}
    </div>
  );
}

function VerseView({
  verse,
  fontSize,
  layout,
  glassPlateStyle,
}: {
  verse: VerseSlide;
  fontSize: number;
  layout: 'center' | 'lower-third' | 'editorial';
  glassPlateStyle?: CSSProperties;
}) {
  const longest = Math.max(...verse.texts.map((t) => t.text.length), 1);
  const scale = Math.min(1, Math.sqrt(220 / longest)) * (verse.texts.length > 1 ? 0.8 : 1) * (layout === 'lower-third' ? 0.86 : 1);
  return (
    <div className={`absolute inset-0 flex flex-col p-[5cqw] ${layout === 'lower-third' ? 'justify-end pb-[6cqh]' : 'justify-center'}`}>
      <div
        className={`flex gap-[4cqw] ${glassPlateStyle ? 'rounded-[2.4cqh] px-[3.5cqw] py-[3.5cqh]' : ''}`}
        style={glassPlateStyle}
      >
        {verse.texts.map((t) => (
          <div key={t.translation} className="flex flex-1 flex-col justify-center">
            <p className="mb-[1.8cqh] font-bold tracking-tight opacity-80" style={{ fontSize: size(fontSize * 0.78) }}>
              {t.ref}
            </p>
            <p style={{ fontSize: size(fontSize * 1.18 * scale), lineHeight: 1.36 }}>{t.text}</p>
          </div>
        ))}
        {verse.texts.length === 0 && (
          <p className="m-auto" style={{ fontSize: size(fontSize) }}>
            {verse.ref}
          </p>
        )}
      </div>
    </div>
  );
}

function DeckSlideCanvas({
  s,
  fontSize,
  lightInk,
  glassPlateStyle,
}: {
  s: DeckSlide;
  fontSize: number;
  lightInk: boolean;
  glassPlateStyle?: CSSProperties;
}) {
  if (s.layout === 'image') {
    return (
      <div className="absolute inset-0">
        {s.imageUrl && <img src={s.imageUrl} alt="" className="absolute inset-0 size-full object-contain" />}
        {(s.title || s.subtitle) && (
          <div className="absolute inset-x-[4cqw] bottom-[4cqh] flex justify-start">
            <div
              className="rounded-[1.6cqh] px-[3cqw] py-[2cqh]"
              style={{
                background: lightInk ? 'rgb(8 10 16 / 0.68)' : 'rgb(255 255 255 / 0.84)',
                backdropFilter: 'blur(12px)',
              }}
            >
              {s.title && (
                <p className="font-bold leading-tight" style={{ fontSize: size(fontSize * 0.92) }}>
                  {s.title}
                </p>
              )}
              {s.subtitle && (
                <p className="mt-[0.5cqh] opacity-85" style={{ fontSize: size(fontSize * 0.62) }}>
                  {s.subtitle}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  const centered = (s.align ?? (s.layout === 'title' || s.layout === 'quote' ? 'center' : 'left')) === 'center';
  const cardSurface: CSSProperties = glassPlateStyle ?? {
    background: lightInk ? 'rgb(255 255 255 / 0.08)' : 'rgb(0 0 0 / 0.06)',
    border: lightInk ? '1px solid rgb(255 255 255 / 0.14)' : '1px solid rgb(0 0 0 / 0.1)',
  };

  if (s.layout === 'title') {
    return (
      <div className={`absolute inset-0 flex flex-col justify-center px-[8cqw] py-[6cqh] ${centered ? 'items-center text-center' : 'items-start text-left'}`}>
        <div className={`max-w-[84cqw] space-y-[2.5cqh] ${glassPlateStyle ? 'rounded-[2.4cqh] px-[4.5cqw] py-[4cqh]' : ''}`} style={glassPlateStyle}>
          {s.subtitle && (
            <p className="font-mono font-semibold tracking-[0.16em] uppercase opacity-75" style={{ fontSize: size(fontSize * 0.56) }}>
              {s.subtitle}
            </p>
          )}
          {s.title && (
            <h1 className="font-bold leading-[1.06] tracking-[-0.025em]" style={{ fontSize: size(fontSize * 1.9) }}>
              {s.title}
            </h1>
          )}
          {s.body && (
            <p className="whitespace-pre-line opacity-85" style={{ fontSize: size(fontSize * 0.9) }}>
              {s.body}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (s.layout === 'quote') {
    return (
      <div className={`absolute inset-0 flex flex-col justify-center px-[9cqw] py-[7cqh] ${centered ? 'items-center text-center' : 'items-start text-left'}`}>
        <div className={`max-w-[82cqw] space-y-[3cqh] ${glassPlateStyle ? 'rounded-[2.4cqh] px-[4.5cqw] py-[4cqh]' : ''}`} style={glassPlateStyle}>
          {s.title && (
            <p className="font-mono font-semibold tracking-[0.14em] uppercase opacity-75" style={{ fontSize: size(fontSize * 0.52) }}>
              {s.title}
            </p>
          )}
          <blockquote className="font-semibold italic leading-[1.28] tracking-[-0.01em]" style={{ fontSize: size(fontSize * 1.28) }}>
            &ldquo;{s.body || ''}&rdquo;
          </blockquote>
          {s.subtitle && (
            <p className="font-semibold opacity-80" style={{ fontSize: size(fontSize * 0.72), color: 'var(--sf-accent-ink)' }}>
              — {s.subtitle}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (s.layout === 'two-column') {
    return (
      <div className="absolute inset-0 flex flex-col justify-center gap-[3.5cqh] px-[6cqw] py-[6cqh]">
        {s.subtitle && (
          <h2 className="font-bold leading-tight tracking-[-0.02em]" style={{ fontSize: size(fontSize * 1.15) }}>
            {s.subtitle}
          </h2>
        )}
        <div className="grid grid-cols-2 gap-[3cqw]">
          <div className="flex flex-col gap-[1.8cqh] rounded-[2cqh] p-[3.2cqw]" style={cardSurface}>
            {s.title && (
              <h3 className="font-bold leading-snug" style={{ fontSize: size(fontSize * 0.98), color: 'var(--sf-accent)' }}>
                {s.title}
              </h3>
            )}
            {s.body && (
              <p className="whitespace-pre-line leading-[1.38] opacity-90" style={{ fontSize: size(fontSize * 0.8) }}>
                {s.body}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-[1.8cqh] rounded-[2cqh] p-[3.2cqw]" style={cardSurface}>
            {s.secondaryTitle && (
              <h3 className="font-bold leading-snug" style={{ fontSize: size(fontSize * 0.98), color: 'var(--sf-accent)' }}>
                {s.secondaryTitle}
              </h3>
            )}
            {s.secondaryBody && (
              <p className="whitespace-pre-line leading-[1.38] opacity-90" style={{ fontSize: size(fontSize * 0.8) }}>
                {s.secondaryBody}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Default: content (title + paragraph and/or bullets)
  const bullets = (s.bullets ?? []).filter((b) => b.trim().length > 0);
  return (
    <div className={`absolute inset-0 flex flex-col justify-center px-[7cqw] py-[6cqh] ${centered ? 'items-center text-center' : 'items-start text-left'}`}>
      <div className={`w-full max-w-[86cqw] space-y-[2.6cqh] ${glassPlateStyle ? 'rounded-[2.4cqh] px-[4cqw] py-[3.6cqh]' : ''}`} style={glassPlateStyle}>
        {s.title && (
          <h2 className="font-bold leading-[1.12] tracking-[-0.02em]" style={{ fontSize: size(fontSize * 1.32) }}>
            {s.title}
          </h2>
        )}
        {s.body && (
          <p className="whitespace-pre-line leading-[1.38] opacity-90" style={{ fontSize: size(fontSize * 0.92) }}>
            {s.body}
          </p>
        )}
        {bullets.length > 0 && (
          <ul className="space-y-[1.8cqh]">
            {bullets.map((b, i) => (
              <li key={i} className={`flex items-baseline gap-[1.6cqw] ${centered ? 'justify-center' : ''}`}>
                <span className="inline-block size-[1.3cqh] shrink-0 rounded-full bg-accent" aria-hidden="true" />
                <span className="leading-[1.34]" style={{ fontSize: size(fontSize * 0.92) }}>
                  {b}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
