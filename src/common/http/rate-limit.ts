const hits = new Map<string, number[]>();
const SWEEP_THRESHOLD = 256;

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
  if (hits.size >= SWEEP_THRESHOLD) sweepExpired(windowMs, now);
  const recent = (hits.get(key) ?? []).filter((at) => now - at < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function sweepExpired(windowMs: number, now = Date.now()): void {
  for (const [key, timestamps] of hits) {
    const recent = timestamps.filter((at) => now - at < windowMs);
    if (recent.length === 0) hits.delete(key);
    else hits.set(key, recent);
  }
}

export function trackedKeyCount(): number {
  return hits.size;
}

export function resetRateLimit(): void {
  hits.clear();
}
