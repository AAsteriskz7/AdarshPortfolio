import { Caveat, Fraunces, Hanken_Grotesk, Syne } from 'next/font/google';
import localFont from 'next/font/local';

/* Room-specific fonts. Geist, Geist Mono and Instrument Serif live in app/layout.tsx. */

// Press (writing)
export const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  axes: ['SOFT', 'WONK', 'opsz'],
  style: ['normal', 'italic'],
  preload: false,
});
export const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken', preload: false });

// Overdrive (advanced home) + setup screen
export const syne = Syne({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--font-syne' });

// Blueprint annotations + Darkroom grease pencil
export const caveat = Caveat({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-caveat', preload: false });

// Resume: Computer Modern (CMU Serif), the LaTeX resume's own typeface
export const cmu = localFont({
  src: [
    { path: '../node_modules/computer-modern/fonts/cmu-serif-500-roman.woff2', weight: '400', style: 'normal' },
    { path: '../node_modules/computer-modern/fonts/cmu-serif-500-italic.woff2', weight: '400', style: 'italic' },
    { path: '../node_modules/computer-modern/fonts/cmu-serif-700-roman.woff2', weight: '700', style: 'normal' },
    { path: '../node_modules/computer-modern/fonts/cmu-serif-700-italic.woff2', weight: '700', style: 'italic' },
  ],
  variable: '--font-cmu',
  preload: false,
});
