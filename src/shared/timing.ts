export interface LoadTimings {
  pre: number;
  dns: number;
  tcp: number;
  tls: number;
  wait: number;
  dl: number;
  paint: number;
  total: number;
  bytes: number;
  bg: boolean;
}

/** This visit's Navigation Timing, split into the phases the request film plays. */
export const loadTimings = (): LoadTimings => {
  const n = (performance.getEntriesByType('navigation')[0] ?? {}) as Partial<PerformanceNavigationTiming>;
  const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime || n.domContentLoadedEventEnd || 0;
  // A tab opened in the background doesn't paint until someone looks at it, so first paint can land hours
  // after the page arrived. Then the honest end of "reaching you" is the document being ready, not the paint.
  const bg = performance.getEntriesByType('visibility-state').some((e) => e.name === 'hidden' && e.startTime < (fcp || 1e9));
  const ready = n.domContentLoadedEventEnd || n.responseEnd || 0;
  const shown = bg || fcp - ready > 10_000 ? ready : fcp;
  const gap = (a = 0, b = 0) => Math.max(0, b - a);
  const tlsStart = (n.secureConnectionStart ?? 0) > 0 ? n.secureConnectionStart : 0;
  const t = {
    dns: gap(n.domainLookupStart, n.domainLookupEnd),
    tcp: gap(n.connectStart, tlsStart || n.connectEnd),
    tls: tlsStart ? gap(tlsStart, n.connectEnd) : 0,
    wait: gap(n.requestStart, n.responseStart),
    dl: gap(n.responseStart, n.responseEnd),
    paint: gap(n.responseEnd, shown),
    total: shown || n.responseEnd || 0,
    bytes: n.transferSize || n.encodedBodySize || 0,
    bg,
  };
  return { ...t, pre: Math.max(0, t.total - (t.dns + t.tcp + t.tls + t.wait + t.dl + t.paint)) };
};
