// Passt das von "npx cap add android" erzeugte Projekt an: Standortdienst, Berechtigungen, Icon, Startbild, Signatur.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"; import { dirname, join, resolve } from "node:path"; import { fileURLToPath } from "node:url";
const APP = resolve(dirname(fileURLToPath(import.meta.url)), ".."), MAIN = join(APP, "android/app/src/main"), RES = join(MAIN, "res"), ICONS = join(APP, "resources/android");
const fail = m => { console.error("patch-android: FEHLER: " + m); process.exit(1); };
if (!existsSync(join(MAIN, "AndroidManifest.xml"))) fail('android/ fehlt – zuerst "npx cap add android"');
// Java
const J = join(MAIN, "java/de/soyandsoul/revier"); if (!existsSync(join(J, "MainActivity.java"))) fail("Paketordner nicht gefunden");
for (const f of readdirSync(join(APP, "native"))) cpSync(join(APP, "native", f), join(J, f));
// Manifest
const mp = join(MAIN, "AndroidManifest.xml"); let x = readFileSync(mp, "utf8");
const PERMS = ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION", "ACCESS_BACKGROUND_LOCATION", "FOREGROUND_SERVICE", "FOREGROUND_SERVICE_LOCATION", "POST_NOTIFICATIONS", "RECEIVE_BOOT_COMPLETED", "REQUEST_IGNORE_BATTERY_OPTIMIZATIONS", "WAKE_LOCK", "VIBRATE"];
for (const p of PERMS) if (!x.includes(`android.permission.${p}"`)) x = x.replace("</manifest>", `    <uses-permission android:name="android.permission.${p}" />\n</manifest>`);
if (!x.includes(".TrackService")) x = x.replace("</application>", `    <service android:name=".TrackService" android:foregroundServiceType="location" android:exported="false" android:stopWithTask="false" />
        <receiver android:name=".BootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
    </application>`);
x = x.replace(/android:allowBackup="true"/, 'android:allowBackup="false"');
writeFileSync(mp, x);
// Icons
for (const d of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) for (const f of ["ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"]) { mkdirSync(join(RES, "mipmap-" + d), { recursive: true }); cpSync(join(ICONS, "mipmap-" + d, f), join(RES, "mipmap-" + d, f)); }
const ad = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n    <monochrome android:drawable="@drawable/ic_stat_revier_big"/>\n</adaptive-icon>\n`;
mkdirSync(join(RES, "mipmap-anydpi-v26"), { recursive: true }); for (const f of ["ic_launcher.xml", "ic_launcher_round.xml"]) writeFileSync(join(RES, "mipmap-anydpi-v26", f), ad);
rmSync(join(RES, "drawable-v24/ic_launcher_foreground.xml"), { force: true });
writeFileSync(join(RES, "values/ic_launcher_background.xml"), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#14202E</color>\n</resources>\n`);
mkdirSync(join(RES, "drawable"), { recursive: true });
const P = "M5,7.5 L13,4 L20,9.5 L17,18.5 L6.5,19.5 Z", vec = (s, vp, tr) => `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${s}dp" android:height="${s}dp" android:viewportWidth="${vp}" android:viewportHeight="${vp}">\n    <group ${tr}>\n        <path android:pathData="${P}" android:fillColor="#59FFFFFF" android:strokeColor="#FFFFFFFF" android:strokeWidth="2" android:strokeLineJoin="round"/>\n    </group>\n</vector>\n`;
writeFileSync(join(RES, "drawable/ic_stat_revier.xml"), vec(24, 24, 'android:name="g"')); writeFileSync(join(RES, "drawable/ic_stat_revier_big.xml"), vec(108, 48, 'android:translateX="12" android:translateY="12"'));
// Startbild
for (const e of readdirSync(RES, { withFileTypes: true })) if (e.isDirectory() && e.name.startsWith("drawable")) rmSync(join(RES, e.name, "splash.png"), { force: true });
writeFileSync(join(RES, "drawable/splash.xml"), `<?xml version="1.0" encoding="utf-8"?>\n<layer-list xmlns:android="http://schemas.android.com/apk/res/android">\n    <item><color android:color="#14202E"/></item>\n</layer-list>\n`);
const sp = join(RES, "values/styles.xml"); let st = readFileSync(sp, "utf8");
st = st.replace(/(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)([\s\S]*?)(<\/style>)/, (a, o, b, c) => b.includes("windowSplashScreenBackground") ? a : `${o}${b.trimEnd()}\n        <item name="windowSplashScreenBackground">#14202E</item>\n        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher</item>\n    ${c}`); writeFileSync(sp, st);
// Signatur: immer derselbe Schlüssel, damit Updates über die alte App passen
const gp = join(APP, "android/app/build.gradle"); let g = readFileSync(gp, "utf8"); if (!existsSync(join(APP, "signing/debug.keystore"))) fail("signing/debug.keystore fehlt");
if (!g.includes("revier-signing")) { if (!/^android\s*\{\s*$/m.test(g)) fail("android-Block nicht gefunden"); g = g.replace(/^android\s*\{\s*$/m, m => `${m}\n    // revier-signing\n    signingConfigs { debug { storeFile file('../../signing/debug.keystore'); storePassword 'android'; keyAlias 'androiddebugkey'; keyPassword 'android' } }\n`); writeFileSync(gp, g); }
console.log("patch-android: fertig");
