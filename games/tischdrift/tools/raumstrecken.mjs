// Schreibt die eingebauten 3D-Strecken auf dem Beispieltisch (shared/raeume/eingebaut.js). Tore: [x, z, Drehung, Breite] in cm. Kachelbilder bleiben erhalten.
// Aufruf: node games/tischdrift/tools/raumstrecken.mjs
import {readFileSync,writeFileSync,existsSync} from 'fs';import {fileURLToPath} from 'url';import * as R from '../shared/raumkarte.js';
const G=fileURLToPath(new URL('../shared/raeume/',import.meta.url)),alt=existsSync(G+'eingebaut.js')?(await import('../shared/raeume/eingebaut.js')).RAEUME:[];const {info}=await R.liesDatei(new Uint8Array(readFileSync(G+'schreibtisch.tdraum')),'x.tdraum');
const b=n=>alt.find(e=>e.info.id===n)?.bild||'';
const L=[{id:'tischrunde3d',name:'Schreibtisch-Runde',rund:true,runden:3,start:[-37,28,0],tore:[[-28,27,20,16],[26,27,0,15],[30,4,0,14],[0,-4,0,15],[-21,-24,0,12],[-49,-20,0,15],[-50,8,0,15]]},
{id:'tischquer3d',name:'Quer über den Tisch',rund:false,runden:1,start:[-54,-28,0],tore:[[-36.5,-28,35,14],[-21,-14,0,12],[-40,3,0,15],[-42,26,0,15],[-14,24,0,15],[1,0,0,15],[29,2,0,12],[31,26,0,15],[54,2,0,12],[48,-24,0,14]]}];
const o=L.map(l=>`  { datei: 'schreibtisch.tdraum?v=1', bild: '${b(l.id)}',\n    info: ${JSON.stringify(R.normiereRaum({...info,...l}))} },`).join('\n');
writeFileSync(G+'eingebaut.js',`// Eingebaute 3D-Strecken: Beschreibung und Kachelbild. Die Splats liegen in der Datei daneben und werden erst beim Fahren geladen.\nexport const RAEUME = [\n${o}\n];\n`);
