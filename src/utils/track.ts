// Fire a GA4 event only when gtag is present (Analytics.tsx loads it when
// VITE_GA4_MEASUREMENT_ID is set). Never throws — tracking must not break navigation.
export function trackEvent(name: string, params: Record<string, string | number> = {}) {
  try {
    const g = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
    if (typeof g === 'function') g('event', name, params);
  } catch { /* ignore */ }
}

export const trackBottomNav = (label: string) => trackEvent('bottom_nav_tap', { item_label: label });
