// Gefahren wird nur im Querformat. In der App dreht das Handy von selbst (native/AusrichtungPlugin.java), im Browser geht das nur im Vollbild
// und nicht auf dem iPhone. Klappt es nicht, bittet fahren.js darum, das Handy zu drehen.
export const FINGER = matchMedia('(pointer: coarse)').matches;
const inApp = !!window.Capacitor?.isNativePlatform?.(); let voll = false;
/** Kann diese Seite das Handy selbst quer stellen? */
export const KANN = FINGER && (inApp || !!(document.documentElement.requestFullscreen && screen.orientation?.lock));
/** an: quer halten, sonst wieder frei drehen */
export async function quer(an) {
  if (!FINGER) return;
  if (inApp) { try { await window.Capacitor.nativePromise('Ausrichtung', 'quer', { an }); } catch { /* alte App-Hülle: dann eben selbst drehen */ } return; }
  try {
    if (an) { if (!KANN) return; if (!document.fullscreenElement) { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); voll = true; } await screen.orientation.lock('landscape'); }
    else { screen.orientation?.unlock?.(); if (voll && document.fullscreenElement) await document.exitFullscreen(); voll = false; }
  } catch { /* nicht erlaubt: Hinweis zum Drehen */ }
}
