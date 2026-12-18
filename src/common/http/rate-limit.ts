const hits = new Map<string, number[]>();

export function clientKey(ip: string | undefined, path: string): string {
  const source = ip && ip.trim() ? ip.trim() : 'desconocido';
  return `${source}:${path}`;
}

export function allowRequest(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): boolean {
  const recent = (hits.get(key) ?? []).filter((at) => now - at < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function resetRateLimit(): void {
  hits.clear();
}
