import type { TranslationCode } from './bible';

export type DeckSlideLayout = 'title' | 'content' | 'two-column' | 'scripture' | 'quote' | 'image';

export interface DeckSlide {
  id: string;
  layout: DeckSlideLayout;
  title?: string;
  subtitle?: string;
  body?: string;
  bullets?: string[];
  secondaryTitle?: string;
  secondaryBody?: string;
  verseRef?: string;
  translations?: TranslationCode[];
  imageUrl?: string;
  /** Optional slide-level background CSS color/gradient; omit to inherit the console's active theme. */
  background?: string;
  textColor?: string;
  align?: 'left' | 'center';
  notes?: string;
}

export const DECK_LAYOUT_META: { id: DeckSlideLayout; label: string; desc: string }[] = [
  { id: 'title', label: 'Title slide', desc: 'Opening sermon title & speaker' },
  { id: 'content', label: 'Title & points', desc: 'Heading, paragraph or bullet list' },
  { id: 'two-column', label: 'Two columns', desc: 'Compare two passages or ideas' },
  { id: 'scripture', label: 'Scripture', desc: 'Auto-formatted Bible passage slides' },
  { id: 'quote', label: 'Quote', desc: 'Highlighted pull quote & citation' },
  { id: 'image', label: 'Image slide', desc: 'Full-width graphic or photo' },
];

export interface DeckThemeOption {
  id: string;
  label: string;
  background?: string;
  textColor?: string;
  swatch: string;
}

export const DECK_BACKGROUNDS: DeckThemeOption[] = [
  {
    id: 'inherit',
    label: 'Console theme',
    swatch: 'linear-gradient(135deg, #ff7324 0%, #1e293b 100%)',
  },
  {
    id: 'midnight',
    label: 'Midnight Slate',
    background: 'radial-gradient(ellipse 90% 80% at 50% 10%, #172542 0%, #090e18 75%)',
    textColor: '#f8fafc',
    swatch: 'linear-gradient(135deg, #172542 0%, #090e18 100%)',
  },
  {
    id: 'dusk',
    label: 'Warm Dusk',
    background: 'linear-gradient(145deg, #3a190d 0%, #7c2d12 52%, #180c08 100%)',
    textColor: '#fff7ed',
    swatch: 'linear-gradient(135deg, #9a3412 0%, #2a120a 100%)',
  },
  {
    id: 'sanctuary',
    label: 'Deep Sanctuary',
    background: 'radial-gradient(circle at 80% 15%, #115e59 0%, #0f172a 70%, #070b14 100%)',
    textColor: '#ecfdf5',
    swatch: 'linear-gradient(135deg, #0f766e 0%, #0b1322 100%)',
  },
  {
    id: 'editorial',
    label: 'Editorial Stone',
    background: 'linear-gradient(160deg, #1d1b18 0%, #2b251f 55%, #11100e 100%)',
    textColor: '#f7f3eb',
    swatch: 'linear-gradient(135deg, #2b251f 0%, #11100e 100%)',
  },
  {
    id: 'daylight',
    label: 'Warm Paper',
    background: 'linear-gradient(160deg, #faf8f5 0%, #ece6dc 100%)',
    textColor: '#171512',
    swatch: 'linear-gradient(135deg, #faf8f5 0%, #dfd6c7 100%)',
  },
  {
    id: 'black',
    label: 'Pure Black',
    background: '#000000',
    textColor: '#ffffff',
    swatch: '#000000',
  },
];
