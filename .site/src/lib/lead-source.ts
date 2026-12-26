declare global {
  interface Window {
    leadSource?: Record<string, string>;
  }
}

export function leadSource() {
  return window.leadSource ?? {};
}
