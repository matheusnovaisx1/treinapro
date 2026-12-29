/** Aceita só caminhos internos ("/convite/abc"); links para outros sites viram null. */
export function safePath(path: string | null | undefined): string | null {
  if (!path || !/^\/(?![/\\])/.test(path) || /[\\\s\u0000-\u001f]/.test(path)) return null;
  return path;
}
