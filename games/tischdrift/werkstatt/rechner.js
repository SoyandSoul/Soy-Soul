// Rechnet im Hintergrund, damit das Bild nicht stockt: Vergleichszeit für Medaillen und die Spur des Vorfahrers
import { bezugszeit, vorfahrer } from '../shared/bezug.js?v=0.12';
onmessage = ({ data: { nr, was, k, w, h, runden } }) => { let r = null; try { r = was === 'zeit' ? bezugszeit(k, w, h) : vorfahrer(k, w, runden); } catch (e) { console.error(e); } postMessage({ nr, r }); };
