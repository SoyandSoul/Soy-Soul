// Angelspiel – Vibration. In der App über Android (native/VibrationPlugin.java), im Browser über navigator.vibrate.
const cap = () => { const c = window.Capacitor; return c && c.isNativePlatform && c.isNativePlatform() && c.nativePromise ? c : null; };
const MIN = 22; // kürzere Impulse spürt man auf den meisten Handys nicht
/* p: Millisekunden oder [an, aus, an, …], strength 0–1. Ergebnis: true, wenn das Gerät vibrieren kann */
export async function vibrate(p, strength = 1) {
  const pattern = (Array.isArray(p) ? p : [p]).map((x, i) => Math.round(i % 2 ? x : Math.max(MIN, x))), c = cap();
  if (c) try { return !!(await c.nativePromise('Vibration', 'play', { pattern, strength })).vibrator; } catch (e) { /* ältere App: Browser-Weg */ }
  try { return !!navigator.vibrate && navigator.vibrate(pattern); } catch (e) { return false; }
}
