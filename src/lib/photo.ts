export const PHOTO_BUCKET = 'profile-photos';

/** Lado da foto quadrada, em pixels. O maior uso é no perfil, com 96 px na tela. */
export const PHOTO_SIZE = 512;
export const PHOTO_MAX_BYTES = 1024 * 1024;

export function photoUrl(name: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${name}`;
}

/** Confere pelo conteúdo, porque o tipo informado pode ser qualquer um. */
export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** O maior quadrado no centro da imagem. */
export function centerSquare(width: number, height: number): { x: number; y: number; side: number } {
  const side = Math.min(width, height);
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side };
}
