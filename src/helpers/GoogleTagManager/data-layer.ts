declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

export function pushToDataLayer(payload: Record<string, unknown>): void {
  if (globalThis.window !== undefined) {
    const dataLayer = (globalThis.window.dataLayer ??= []);
    dataLayer.push(payload);
  }
}
