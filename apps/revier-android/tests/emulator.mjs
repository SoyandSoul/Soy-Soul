// Prüft die App im Android-Emulator: anmelden, aufzeichnen, App schließen, im Hintergrund Runden laufen, Neustart.
import { execSync, execFileSync } from "node:child_process"; import fs from "node:fs";
const PKG = "de.soyandsoul.revier", out = "shots"; fs.mkdirSync(out, { recursive: true });
const sh = c => { try { return execSync(c, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return (e.stdout || "") + (e.stderr || ""); } }, adb = c => sh("adb " + c), sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = n => { fs.writeFileSync(`${out}/${n}.png`, execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 5e7 })); };
let fails = 0; const check = (n, ok, x = "") => { console.log(ok ? "OK    " : "FEHLT ", n, x); if (!ok) fails++; };
async function js(expr) { const pid = adb(`shell pidof ${PKG}`).trim().split(" ")[0]; adb(`forward tcp:9333 localabstract:webview_devtools_remote_${pid}`); const l = await (await fetch("http://127.0.0.1:9333/json")).json(); const ws = new WebSocket(l.find(p => p.type === "page").webSocketDebuggerUrl);
  await new Promise((r, n) => { ws.onopen = r; ws.onerror = n; }); const p = new Promise(r => ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id === 1) r(d); }); ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } })); const d = await p; ws.close(); if (d.result.exceptionDetails) throw Error(JSON.stringify(d.result.exceptionDetails).slice(0, 400)); return d.result.result.value; }
const svc = () => adb(`shell dumpsys activity services ${PKG}`), running = () => /TrackService/.test(svc()) && /isForeground=true/.test(svc());
const claims = () => (fs.readFileSync("/tmp/server.log", "utf8").match(/CLAIM .*/g) || []);
async function walk(lat, lon, w, h, stop, glitch) { const R = [[lat, lon], [lat, lon + w], [lat + h, lon + w], [lat + h, lon], [lat, lon], [lat, lon + w * .3]]; for (let i = 1; i < R.length; i++) for (let k = 1; k <= 8; k++) { const y = R[i - 1][0] + (R[i][0] - R[i - 1][0]) * k / 8, x = R[i - 1][1] + (R[i][1] - R[i - 1][1]) * k / 8; adb(`emu geo fix ${x.toFixed(6)} ${y.toFixed(6)} 100 9`); await sleep(4300); if (glitch && i === 2 && k === 4) for (let g = 0; g < 7; g++) { adb(`emu geo fix ${(-122.084 + g * 1e-3).toFixed(6)} 37.422000 100 9`); await sleep(4300); } if (stop && stop()) return; } }
const code = JSON.parse(fs.readFileSync("/tmp/revier-codes.json")).gruppencode;

console.log(adb(`install -r ${process.argv[2]}`)); adb("logcat -c"); adb("emu geo fix 8.6870 50.1240 100 9");
adb(`shell am start -n ${PKG}/.MainActivity`); await sleep(15000); shot("1-anmelden");
await js(`(async()=>{inv.value=${JSON.stringify(code)};nm.value="Noah";pin.value="1234";jgo.click();await new Promise(r=>setTimeout(r,4000));return document.querySelector("#jerr").textContent})()`).then(x => check("Anmelden", !x, x));
await sleep(3000); shot("2-rechte"); check("App-Brücke", await js("!!window.capacitorExports && window.capacitorExports.Capacitor.isNativePlatform()"));
await sleep(1500); await js(`document.querySelector('#ask [data-s="1"]').click()`); check("Strecken eingeschaltet", await js("document.querySelector('#ask').hidden && window.__revier.tracker.strips"));
for (const p of ["ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "ACCESS_BACKGROUND_LOCATION", "POST_NOTIFICATIONS"]) adb(`shell pm grant ${PKG} android.permission.${p}`); adb(`shell dumpsys deviceidle whitelist +${PKG}`); await sleep(2000);
if (!adb(`shell pidof ${PKG}`).trim()) { adb(`shell am start -n ${PKG}/.MainActivity`); await sleep(8000); }
await js(`document.querySelector("#go").click()`); await sleep(6000); shot("3-aufzeichnung"); check("Dienst läuft", running());
console.log("Zustand", await js("JSON.stringify(window.__revier.tracker.state)"));
adb("shell input keyevent KEYCODE_HOME"); await sleep(2000);
const tracks = () => (fs.readFileSync("/tmp/server.log", "utf8").match(/TRACK .*/g) || []);
for (const d of [1, -1]) for (let k = 1; k <= 12; k++) { adb(`emu geo fix ${(8.6870 + (d > 0 ? k : 12 - k) * .0004).toFixed(6)} 50.124000 100 9`); await sleep(4300); }
await sleep(4000); check("Hin und zurück ergibt Fläche, ohne Runde", tracks().some(t => /"gained":[1-9]/.test(t)) && claims().length === 0, tracks().join(" ")); await walk(50.1240, 8.6870, .003, .0018, () => claims().length > 0);
await sleep(4000); check("Runde im Hintergrund erobert", claims().length === 1, claims().join(" ")); adb("shell cmd statusbar expand-notifications"); await sleep(1500); shot("4-benachrichtigung"); adb("shell cmd statusbar collapse");
const task = () => (adb("shell dumpsys activity recents").match(new RegExp("Task\\{[^\\n]*#(\\d+)[^\\n]*" + PKG.replace(/\./g, "\\."))) || [])[1];
const tid = task(); console.log("Task", tid, adb(`shell am stack remove ${tid}`)); await sleep(4000); check("App ist aus der Übersicht entfernt", tid && !task());
check("Dienst läuft nach Wegwischen", running()); const n = claims().length; await walk(50.1270, 8.6900, .003, .0018, () => claims().length > n, true); await sleep(4000); check("Runde nach Wegwischen erobert, trotz GPS-Sprung", claims().length === n + 1, claims().at(-1));
{ const l = tracks().map(t => +(/"len":(\d+)/.exec(t) || [0, 0])[1]); check("Keine falschen Streifen durch den GPS-Sprung", Math.max(...l) < 1200, l.join(" ")); }
adb(`shell am start -n ${PKG}/.MainActivity`); await sleep(12000); shot("6-karte"); console.log("Rangliste", await js("document.querySelector('#body').innerText"));
await js("document.querySelector('[data-t=more]').click()"); await sleep(1500); shot("7-mehr"); console.log(adb("logcat -d -s Revier:* AndroidRuntime:E").slice(-3000));
adb("reboot"); await sleep(20000); sh("timeout 240 adb wait-for-device"); for (let i = 0; i < 60 && !/1/.test(adb("shell getprop sys.boot_completed")); i++) await sleep(4000); await sleep(40000); check("Dienst läuft nach Neustart", running(), svc().slice(0, 300)); shot("8-neustart"); { const n = claims().length; await walk(50.1300, 8.6800, .003, .0018, () => claims().length > n); await sleep(5000); check("Runde nach Neustart erobert, ohne die App zu öffnen", claims().length === n + 1, claims().at(-1)); } console.log(adb("logcat -d -s Revier:* AndroidRuntime:E").slice(-2000));
console.log("Fehler:", fails); process.exit(fails ? 1 : 0);
