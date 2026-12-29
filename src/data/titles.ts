import type { TextItem } from '../model';
export const FONTS: { id: string; css: string; weight: number; sub: string; subW: number; ar?: string; label?: string }[] = [
  { id: 'Playfair Display', css: '"Playfair Display","Amiri"', weight: 600, sub: '"Josefin Sans","Tajawal"', subW: 400 },
  { id: 'Cormorant Garamond', css: '"Cormorant Garamond","Amiri"', weight: 500, sub: '"Cormorant Garamond","Amiri"', subW: 500 },
  { id: 'Bodoni Moda', css: '"Bodoni Moda","Aref Ruqaa"', weight: 500, sub: '"Josefin Sans","Tajawal"', subW: 400 },
  { id: 'Josefin Sans', css: '"Josefin Sans","Tajawal"', weight: 400, sub: '"Josefin Sans","Tajawal"', subW: 400 },
  { id: 'Syne', css: '"Syne","Tajawal"', weight: 700, sub: '"Syne","Tajawal"', subW: 700 },
  { id: 'Anton', css: '"Anton","Tajawal"', weight: 400, sub: '"Josefin Sans","Tajawal"', subW: 400 },
  { id: 'Great Vibes', css: '"Great Vibes","Aref Ruqaa"', weight: 400, sub: '"Cormorant Garamond","Amiri"', subW: 500 },
  { id: 'Caveat', css: '"Caveat","Aref Ruqaa"', weight: 600, sub: '"Caveat","Aref Ruqaa"', subW: 600 },
  { id: 'Amiri', css: '"Amiri"', weight: 700, sub: '"Amiri"', subW: 400, label: 'أميري' },
  { id: 'Aref Ruqaa', css: '"Aref Ruqaa"', weight: 400, sub: '"Amiri"', subW: 400, label: 'رقعة' },
  { id: 'Rakkas', css: '"Rakkas"', weight: 400, sub: '"Tajawal"', subW: 400, label: 'رقاص' },
];
export const font = (id: string) => FONTS.find(f => f.id === id) || FONTS[0];
export const ANIM_IN = [['none', 'None'], ['fade', 'Fade'], ['rise', 'Rise'], ['letters', 'Letters'], ['type', 'Typewriter'], ['track', 'Unfold'], ['wipe', 'Reveal'], ['focus', 'Settle'], ['pop', 'Pop'], ['slide', 'Slide']] as const;
export const ANIM_OUT = [['none', 'None'], ['fade', 'Fade'], ['drop', 'Sink'], ['letters', 'Letters'], ['wipe', 'Wipe away'], ['focus', 'Drift off']] as const;
type P = Partial<TextItem> & { name: string; id: string };
/** Ready-made titles. The words are placeholders for her to replace. */
export const TITLES: P[] = [
  { id: 'feature', name: 'Feature', text: 'Our story', sub: 'A short film', font: 'Bodoni Moda', size: .13, animIn: 'track', animOut: 'fade', look: 'shadow', rule: true },
  { id: 'classic', name: 'Classic', text: 'Remember this', sub: '', font: 'Playfair Display', size: .11, animIn: 'letters', animOut: 'fade', look: 'shadow' },
  { id: 'signature', name: 'Signature', text: 'With love', sub: '', font: 'Great Vibes', size: .17, animIn: 'wipe', animOut: 'fade', look: 'shadow' },
  { id: 'chapter', name: 'Chapter', text: 'The beginning', sub: 'Chapter one', font: 'Cormorant Garamond', size: .12, animIn: 'rise', animOut: 'fade', look: 'shadow', rule: true },
  { id: 'poster', name: 'Poster', text: 'SUMMER', sub: '', font: 'Anton', size: .24, spacing: .02, animIn: 'focus', animOut: 'focus', look: 'plain', caps: true },
  { id: 'wide', name: 'Wide', text: 'Horizon', sub: '', font: 'Josefin Sans', size: .075, spacing: .42, caps: true, animIn: 'track', animOut: 'fade', look: 'shadow' },
  { id: 'bold', name: 'Bold', text: 'Let’s go', sub: '', font: 'Syne', size: .12, animIn: 'pop', animOut: 'fade', look: 'plain' },
  { id: 'note', name: 'Note', text: 'best day ever', sub: '', font: 'Caveat', size: .11, animIn: 'type', animOut: 'fade', look: 'shadow', rot: -4 },
  { id: 'place', name: 'Place and date', text: 'Name of the place', sub: 'Date', font: 'Josefin Sans', size: .05, x: .06, y: .84, align: 'left', animIn: 'slide', animOut: 'fade', look: 'shadow', rule: true },
  { id: 'caption', name: 'Caption', text: 'Write a caption', sub: '', font: 'Josefin Sans', size: .045, y: .87, animIn: 'fade', animOut: 'fade', look: 'box', accent: '#17131c' },
  { id: 'glow', name: 'Neon', text: 'Tonight', sub: '', font: 'Caveat', size: .16, color: '#fff3ea', accent: '#ff7a8a', animIn: 'fade', animOut: 'fade', look: 'glow' },
  { id: 'outline', name: 'Outline', text: 'MOMENTS', sub: '', font: 'Syne', size: .15, caps: true, animIn: 'letters', animOut: 'letters', look: 'outline' },
  { id: 'arabic', name: 'عنوان', text: 'أجمل اللحظات', sub: '', font: 'Aref Ruqaa', size: .13, animIn: 'wipe', animOut: 'fade', look: 'shadow' },
  { id: 'arabic2', name: 'ذكرى', text: 'ذكرياتنا', sub: 'لحظات لا تُنسى', font: 'Amiri', size: .13, animIn: 'rise', animOut: 'fade', look: 'shadow' },
];
export const STICKERS = ['✨', '❤️', '🤍', '💛', '😍', '🥰', '😂', '🥹', '😘', '🎉', '🎂', '🎈', '🌸', '🌷', '🌹', '🌻', '🍃', '🌙', '⭐', '☀️', '🌈', '☁️', '🌊', '🏝️', '✈️', '🚗', '📍', '📸', '🎬', '🎵', '👶', '🧸', '🍼', '👑', '💍', '💐', '☕', '🍰', '🐱', '🦋', '👋', '👏', '🙌', '💫', '🔥', '💯', '⬅️', '➡️'];
export const LOOPS = [['none', 'Still'], ['float', 'Float'], ['beat', 'Beat'], ['wiggle', 'Wiggle'], ['spin', 'Spin'], ['twinkle', 'Twinkle']] as const;
