import { CanvasTexture, SRGBColorSpace } from 'three';
import type { DisplayBook } from '../model/book';
import { getBookAppearance } from '../model/appearance';

/** 로컬 캔버스로 생성한다. 호출자가 Texture.dispose()로 수명을 관리한다. */
export function createBookTexture(book: DisplayBook, kind: 'spine' | 'cover'): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = kind === 'spine' ? 128 : 256;
  canvas.height = kind === 'spine' ? 512 : 384;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('책 표지를 그릴 수 없습니다.');
  const appearance = getBookAppearance(book);
  context.fillStyle = appearance.background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = appearance.ink;
  context.strokeStyle = appearance.ink;
  context.textAlign = 'center';

  if (kind === 'spine') {
    context.globalAlpha = 0.5;
    context.fillRect(14, 37, 100, 2);
    context.fillRect(14, 472, 100, 2);
    context.globalAlpha = 1;
    context.font = '600 25px "Malgun Gothic", sans-serif';
    Array.from(book.title).slice(0, 12).forEach((char, index) => context.fillText(char, 64, 89 + index * 27));
    context.font = '20px "Malgun Gothic", sans-serif';
    context.fillText(book.author, 64, 449, 108);
  } else {
    context.strokeRect(18, 18, 220, 348);
    context.font = '11px Georgia, serif';
    context.fillText('THE SMALL FOREST LIBRARY', 128, 54);
    context.font = '600 28px "Malgun Gothic", sans-serif';
    const characters = Array.from(book.title);
    for (let start = 0; start < characters.length; start += 6) {
      context.fillText(characters.slice(start, start + 6).join(''), 128, 133 + (start / 6) * 42);
    }
    context.fillRect(110, 255, 36, 2);
    context.font = '17px "Malgun Gothic", sans-serif';
    context.fillText(book.author, 128, 295);
    context.font = '12px "Malgun Gothic", sans-serif';
    context.fillText(book.publisher, 128, 339);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
