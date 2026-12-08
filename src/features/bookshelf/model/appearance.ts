import type { DisplayBook } from './book';

const palette = [
  { background: '#4f6258', ink: '#f7f0db' },
  { background: '#a2674c', ink: '#fff5df' },
  { background: '#d3c39e', ink: '#413e31' },
  { background: '#334d54', ink: '#f8ead2' },
  { background: '#8d7d58', ink: '#fff2d6' },
  { background: '#77768a', ink: '#fff1df' },
  { background: '#b58b76', ink: '#302f2a' },
  { background: '#6b7352', ink: '#fff1d9' },
];

export function getBookAppearance(book: DisplayBook) {
  const seed = Array.from(book.id).reduce((hash, char) => hash * 31 + char.charCodeAt(0), 0) >>> 0;
  const colors = palette[seed % palette.length] ?? { background: '#4f6258', ink: '#f7f0db' };
  return { ...colors, height: 0.72 + (seed % 5) * 0.035, width: 0.18 + (seed % 3) * 0.018 };
}
