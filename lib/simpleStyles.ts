/** Candidate looks for the Simple (Monograph) home. Same layout and motion, different type + colour. */
export interface SimpleStyle {
  id: string;
  name: string;
  note: string;
  fontName: string;
  /** CSS font-family for display/serif text. */
  display: string;
  /** Upright display (no italic accent words) for grotesk options. */
  upright?: boolean;
  paper: string;
  ink: string;
  accent: string;
  accent2: string;
  /** Light tint used behind some artwork. */
  tint: string;
}

export const SIMPLE_STYLES: SimpleStyle[] = [
  {
    id: 'gallery',
    name: 'Gallery (current)',
    note: 'Warm paper, ink and blue-violet. Quiet exhibition catalogue.',
    fontName: 'Instrument Serif',
    display: 'var(--font-serif), Georgia, serif',
    paper: '#F1ECE2',
    ink: '#16141C',
    accent: '#4A3AC8',
    accent2: '#2F6B4F',
    tint: '#E4DDF7',
  },
  {
    id: 'lilac',
    name: 'Lilac Room',
    note: 'Lavender paper, deep plum ink, violet. Soft, warm, a little playful.',
    fontName: 'Fraunces',
    display: 'var(--font-fraunces), Georgia, serif',
    paper: '#EFEBF7',
    ink: '#1E1631',
    accent: '#6A4DD6',
    accent2: '#2F7A57',
    tint: '#DCD2F4',
  },
  {
    id: 'sage',
    name: 'Sage Folio',
    note: 'Sage paper, forest ink, violet. Calm and literary (Press palette).',
    fontName: 'Cormorant Garamond',
    display: 'var(--font-cormorant), Georgia, serif',
    paper: '#E9EEE4',
    ink: '#1D3328',
    accent: '#6A4DD6',
    accent2: '#3E7A57',
    tint: '#D9CCF5',
  },
  {
    id: 'bluehour',
    name: 'Blue Hour',
    note: 'Cool paper, navy ink, cobalt + green. Crisp, technical, confident.',
    fontName: 'Newsreader',
    display: 'var(--font-newsreader), Georgia, serif',
    paper: '#EEF1F6',
    ink: '#0F1B33',
    accent: '#2F5BEA',
    accent2: '#19A974',
    tint: '#D8E2F7',
  },
  {
    id: 'mint',
    name: 'Mint Ledger',
    note: 'Off-white, near-black, emerald + violet. Bold, high-contrast headlines.',
    fontName: 'DM Serif Display',
    display: 'var(--font-dmserif), Georgia, serif',
    paper: '#F3F6F0',
    ink: '#131815',
    accent: '#0F8A5F',
    accent2: '#4A3AC8',
    tint: '#D7EEDF',
  },
  {
    id: 'swiss',
    name: 'Swiss Grotesk',
    note: 'No serif at all: tight bold grotesk, cool white, ink + violet.',
    fontName: 'Familjen Grotesk',
    display: 'var(--font-familjen), system-ui, sans-serif',
    upright: true,
    paper: '#F2F2EE',
    ink: '#111111',
    accent: '#3B2FC9',
    accent2: '#12A36B',
    tint: '#E1E0F5',
  },
];

export const DEFAULT_SIMPLE_STYLE = SIMPLE_STYLES[0];
