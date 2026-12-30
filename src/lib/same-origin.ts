/** Defesa contra CSRF (além do SameSite dos cookies): exige mesma origem. */
export function isCrossOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}
