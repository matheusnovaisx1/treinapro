import { describe, expect, it } from 'vitest';
import { centerSquare, isJpeg } from './photo';

describe('foto', () => {
  it('corta o quadrado do centro, em pé ou deitada', () => {
    expect(centerSquare(4000, 3000)).toEqual({ x: 500, y: 0, side: 3000 });
    expect(centerSquare(300, 400)).toEqual({ x: 0, y: 50, side: 300 });
  });
  it('reconhece JPEG pelo conteúdo', () => {
    expect(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(isJpeg(new TextEncoder().encode('<svg onload=alert(1)>'))).toBe(false);
    expect(isJpeg(new Uint8Array())).toBe(false);
  });
});
