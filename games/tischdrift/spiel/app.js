// Alles, was in der Android-App anders ist als im Browser. Die Hülle liegt in apps/tischdrift-android.
import { VERSION } from '../shared/version.js?v=0.7.1';
export const inApp = !!window.Capacitor?.isNativePlatform?.();
export const SEITE = 'https://soyandsoul.github.io/Soy-Soul/games/tischdrift/', APK = 'https://github.com/SoyandSoul/Soy-Soul/releases/download/tischdrift-latest/Tischdrift.apk';
const ANDROID = /Android/.test(navigator.userAgent) && !inApp;
if (inApp) document.body.classList.add('in-app');

/** Teilen-Menü des Handys, sonst Zwischenablage. → 'geteilt' | 'kopiert' | '' */
export async function teile({ title = 'Tischdrift', text, url }) {
  if (inApp) { try { await window.Capacitor.nativePromise('Teilen', 'text', { title, text: `${text}\n${url}` }); return 'geteilt'; } catch { /* weiter mit Kopieren */ } }
  else if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title, text, url }); return 'geteilt'; } catch (e) { if (e.name === 'AbortError') return ''; } }
  return kopiere(url);
}
export async function kopiere(t) { try { await navigator.clipboard.writeText(t); return 'kopiert'; } catch { return ''; } }
/** Basis für Links zum Weitergeben: aus der App heraus immer die Website, die App selbst hat keine Adresse */
export const adresse = () => inApp ? SEITE : location.origin + location.pathname.replace(/index\.html$/, '');

/** Gibt es auf der Website eine neuere Fassung als diese App? → Versionsnummer oder '' */
export async function neuere() {
  if (!inApp) return ''; try { const t = await (await fetch(SEITE + 'shared/version.js?t=' + Date.now(), { cache: 'no-store' })).text(), v = t.match(/VERSION = '([\d.]+)'/)?.[1], z = s => s.split('.').reduce((a, n) => a * 1000 + +n, 0) * (s.split('.').length < 3 ? 1000 : 1); return v && z(v) > z(VERSION) ? v : ''; } catch { return ''; }
}
/** Im Browser auf Android: Link, der den Raum oder die Strecke in der installierten App öffnet. Ohne App geht es zum Download. */
export const appLink = (art, code) => ANDROID ? `intent://${art}/${code}#Intent;scheme=tischdrift;package=de.soyandsoul.tischdrift;S.browser_fallback_url=${encodeURIComponent(APK)};end` : '';
export { VERSION, ANDROID };
