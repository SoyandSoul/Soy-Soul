// Passt das von "npx cap add android" erzeugte Android-Projekt an:
//  - Bildschirmdrehung frei (Hoch- und Querformat, folgt der Auto-Drehen-Einstellung), beim Fahren quer (native/AusrichtungPlugin.java)
//  - Teilen-Menü (native/TeilenPlugin.java), Kamera-App finden, Links tischdrift://raum/CODE und tischdrift://strecke/CODE
//  - Vollbild, Zurück-Taste, Bildschirm bleibt an (eigene MainActivity aus native/)
//  - App-Icon (adaptiv + klassisch) und grüner Startbildschirm
//  - fester Signatur-Schlüssel, damit neue APKs sich über alte installieren lassen
//
// Aufruf (im Ordner apps/tischdrift-android, nach "npx cap add android"):  node scripts/patch-android.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ANDROID = join(APP, 'android');
const MAIN = join(ANDROID, 'app/src/main');
const RES = join(MAIN, 'res');
const ICONS = join(APP, 'resources/android');
const BG = '#1F6A5E';      // Icon-Hintergrund
const DARK = '#17534A';    // Schneidematte, Hintergrund beim Start

const fail = msg => { console.error(`patch-android: FEHLER: ${msg}`); process.exit(1); };
const warn = msg => console.warn(`patch-android: Warnung: ${msg}`);
const log = msg => console.log(`patch-android: ${msg}`);
const read = p => readFileSync(p, 'utf8');

if (!existsSync(join(MAIN, 'AndroidManifest.xml'))) fail('android/ fehlt – zuerst "npx cap add android" ausführen');

// ---------- 1) AndroidManifest.xml ----------
{
  const p = join(MAIN, 'AndroidManifest.xml');
  let xml = read(p);
  const actRe = /<activity\b[^>]*android:name="\.MainActivity"[^>]*>/s;
  const m = xml.match(actRe);
  if (!m) fail('MainActivity nicht im AndroidManifest.xml gefunden');
  let act = m[0];
  // Drehung: fullUser = alle Ausrichtungen, respektiert die Drehsperre des Nutzers
  if (/android:screenOrientation="[^"]*"/.test(act)) act = act.replace(/android:screenOrientation="[^"]*"/, 'android:screenOrientation="fullUser"');
  else act = act.replace(/<activity\b/, '<activity\n            android:screenOrientation="fullUser"');
  // configChanges muss orientation|screenSize enthalten, sonst startet die Activity beim Drehen neu (Spiel würde neu laden)
  const cc = act.match(/android:configChanges="([^"]*)"/);
  if (cc) {
    const set = new Set(cc[1].split('|').filter(Boolean));
    for (const k of ['orientation', 'screenSize', 'screenLayout', 'smallestScreenSize', 'keyboardHidden']) set.add(k);
    act = act.replace(cc[0], `android:configChanges="${[...set].join('|')}"`);
  } else {
    act = act.replace(/<activity\b/, '<activity\n            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|smallestScreenSize|screenLayout|uiMode|navigation|density"');
  }
  xml = xml.replace(m[0], act);
  // Einladungslinks aus dem Browser: tischdrift://raum/ABC234
  if (!xml.includes('android:scheme="tischdrift"')) xml = xml.replace(/(<activity\b[^>]*android:name="\.MainActivity"[\s\S]*?)(<\/activity>)/, `$1    <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="tischdrift" />
            </intent-filter>
        $2`);
  // Ab Android 11 sieht eine App die Kamera-App nur, wenn sie danach fragt. Die Kamera-Berechtigung selbst braucht sie nicht.
  if (!xml.includes('IMAGE_CAPTURE')) xml = xml.replace('</manifest>', '    <queries>\n        <intent>\n            <action android:name="android.media.action.IMAGE_CAPTURE" />\n        </intent>\n    </queries>\n</manifest>');
  if (!xml.includes('android:scheme="tischdrift"')) fail('Link-Filter konnte nicht gesetzt werden');
  writeFileSync(p, xml);
  if (!/android:screenOrientation="fullUser"/.test(read(p))) fail('screenOrientation konnte nicht gesetzt werden');
  log('Manifest: screenOrientation=fullUser, configChanges geprüft, Links und Kamera ergänzt');
}

// ---------- 2) MainActivity (Vollbild) ----------
{
  const javaRoot = join(MAIN, 'java');
  const find = dir => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) { const r = find(p); if (r) return r; }
      else if (e.name === 'MainActivity.java') return p;
    }
    return null;
  };
  const target = find(javaRoot);
  if (!target) fail('MainActivity.java nicht gefunden');
  const pkg = (read(target).match(/^package\s+([\w.]+);/m) || [])[1];
  if (!pkg) fail('package-Zeile in MainActivity.java nicht gefunden');
  const src = read(join(APP, 'native/MainActivity.java')).replace(/^package\s+[\w.]+;/m, `package ${pkg};`);
  writeFileSync(target, src);
  for (const f of ['TeilenPlugin.java', 'AusrichtungPlugin.java']) writeFileSync(join(dirname(target), f), read(join(APP, 'native', f)).replace(/^package\s+[\w.]+;/m, `package ${pkg};`));
  log(`MainActivity ersetzt (${pkg}): Vollbild mit Wisch-Einblendung`);
}

// ---------- 3) App-Icon ----------
{
  const dens = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];
  for (const d of dens) {
    for (const f of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
      const src = join(ICONS, `mipmap-${d}`, f);
      if (!existsSync(src)) fail(`Icon fehlt: ${src}`);
      mkdirSync(join(RES, `mipmap-${d}`), { recursive: true });
      cpSync(src, join(RES, `mipmap-${d}`, f));
    }
  }
  // Adaptives Icon (Android 8+): grüne Matte + Auto; "monochrome" für Designs mit Themen-Icons (Android 13+)
  const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
  mkdirSync(join(RES, 'mipmap-anydpi-v26'), { recursive: true });
  writeFileSync(join(RES, 'mipmap-anydpi-v26/ic_launcher.xml'), adaptive);
  writeFileSync(join(RES, 'mipmap-anydpi-v26/ic_launcher_round.xml'), adaptive);
  // Altes Vektor-Vordergrundbild der Vorlage entfernen (sonst gibt es zwei Ressourcen gleichen Namens)
  rmSync(join(RES, 'drawable-v24/ic_launcher_foreground.xml'), { force: true });
  writeFileSync(join(RES, 'values/ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`);
  log('Icons kopiert (adaptiv + klassisch, 5 Dichten)');
}

// ---------- 4) Startbildschirm (statt Capacitor-Logo) ----------
{
  let removed = 0;
  for (const e of readdirSync(RES, { withFileTypes: true })) {
    if (!e.isDirectory() || !e.name.startsWith('drawable')) continue;
    const p = join(RES, e.name, 'splash.png');
    if (existsSync(p)) { rmSync(p); removed++; }
    if (e.name !== 'drawable' && readdirSync(join(RES, e.name)).length === 0) rmSync(join(RES, e.name), { recursive: true });
  }
  mkdirSync(join(RES, 'drawable-nodpi'), { recursive: true });
  cpSync(join(ICONS, 'drawable-nodpi/splash_icon.png'), join(RES, 'drawable-nodpi/splash_icon.png'));
  mkdirSync(join(RES, 'drawable'), { recursive: true });
  writeFileSync(join(RES, 'drawable/splash.xml'), `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item><color android:color="${DARK}"/></item>
    <item android:width="128dp" android:height="128dp" android:gravity="center" android:drawable="@drawable/splash_icon"/>
</layer-list>
`);
  // Android 12+: System-Startbildschirm dunkel statt weiß
  const sp = join(RES, 'values/styles.xml');
  let styles = read(sp);
  const launchRe = /(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)([\s\S]*?)(<\/style>)/;
  if (launchRe.test(styles)) {
    styles = styles.replace(launchRe, (all, open, body, close) => {
      if (body.includes('windowSplashScreenBackground')) return all;
      return `${open}${body.replace(/\s*$/, '')}\n        <item name="windowSplashScreenBackground">${DARK}</item>\n        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher</item>\n    ${close}`;
    });
    writeFileSync(sp, styles);
  } else warn('AppTheme.NoActionBarLaunch nicht in styles.xml gefunden – Startbildschirm bleibt Standard');
  log(`Startbildschirm: ${removed} Capacitor-Splash-Bilder ersetzt, dunkler Hintergrund`);
}

// ---------- 5) Fester Signatur-Schlüssel für die Debug-APK ----------
{
  const p = join(ANDROID, 'app/build.gradle');
  let g = read(p);
  if (!existsSync(join(APP, 'signing/debug.keystore'))) fail('signing/debug.keystore fehlt');
  if (!g.includes('tischdrift-signing')) {
    const block = `    // tischdrift-signing: immer derselbe Schlüssel, damit Updates sich über die alte App installieren lassen (Autos und Strecken bleiben)
    signingConfigs {
        debug {
            storeFile file('../../signing/debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
`;
    if (!/^android\s*\{\s*$/m.test(g)) fail('"android {" nicht in app/build.gradle gefunden');
    g = g.replace(/^android\s*\{\s*$/m, m => `${m}\n${block}`);
    writeFileSync(p, g);
  }
  log('Signatur: signing/debug.keystore eingetragen');
}

log('fertig');
