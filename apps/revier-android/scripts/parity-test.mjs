// Prüft, dass LoopEngine.java und shared/trail.js bei denselben GPS-Punkten dieselben Runden finden.
// Aufruf: node scripts/parity-test.mjs   (braucht javac/java)
import { execFileSync } from "node:child_process"; import { mkdtempSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), game = join(here, "../../../games/revier/shared");
const { LoopEngine, StripBuffer } = await import(join(game, "trail.js")), { ROUTES } = await import(join(game, "demo-routes.js"));
let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
const lines = [], js = []; let wild = 0; const M = 111320, kx = M * Math.cos(50.11 * Math.PI / 180);
for (let k = 0; k < 60; k++) {
  const e = new LoopEngine(), sb = new StripBuffer(); let t = 1e12, out = []; lines.push("R");
  const txt = l => l.map(a => a.map(x => x.toFixed(5)).join(",")).join(" "), emit = (now, r) => { for (const l of sb.take(now, !!r.loop)) { for (let i = 1; i < l.length; i++) if (Math.hypot((l[i][0] - l[i - 1][0]) * kx, (l[i][1] - l[i - 1][1]) * M) > 1500) wild++; for (const p of l) if (p[0] < 8.45 || p[1] > 50.25) wild++; out.push(txt(l)); } if (r.loop) out.push(txt(r.loop)); };
  const legs = [ROUTES[k % ROUTES.length].pts, ROUTES[(k * 7 + 3) % ROUTES.length].pts, ROUTES[k % ROUTES.length].pts]; const v = [1.4, 5, 14][k % 3];
  for (const p of legs) for (let i = 1; i < p.length; i++) { const L = Math.hypot((p[i][0] - p[i - 1][0]) * kx, (p[i][1] - p[i - 1][1]) * M), n = Math.max(1, Math.round(L / v / 4));
    for (let q = 1; q <= n; q++) { t += Math.round(L / v / n * 1000) + (rnd() < .002 ? 9e6 : 0); const lat = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * q / n + (rnd() - .5) * 12 / M, lon = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * q / n + (rnd() - .5) * 12 / kx, acc = rnd() * (k % 3 ? 65 : 40);
      if (rnd() < .004) { const far = rnd() < .5 ? .4 : .06, m = 1 + Math.floor(rnd() * 30); for (let g = 0; g < m; g++) { const a = lat + far + g * 2e-4, b = lon - far, u = t + 4000 * (g + 1); lines.push([a, b, 9, u].join(" ")); const r = e.add(a, b, 9, u); sb.push(r.s, a, b, u); emit(u, r); } t += 4000 * m; }
      lines.push([lat, lon, acc, t].join(" ")); const r = e.add(lat, lon, acc, t); sb.push(r.s, lat, lon, t); emit(t, r); } }
  js.push("R " + out.length, ...out);
}
const d = mkdtempSync(join(tmpdir(), "parity-")); mkdirSync(join(d, "de/soyandsoul/revier"), { recursive: true }); for (const f of ["LoopEngine", "StripBuffer"]) copyFileSync(join(here, `../native/${f}.java`), join(d, `de/soyandsoul/revier/${f}.java`));
writeFileSync(join(d, "T.java"), `import de.soyandsoul.revier.*;import java.util.*;public class T{public static void main(String[] a){Scanner s=new Scanner(System.in);LoopEngine e=null;StripBuffer sb=null;List<String> o=null;while(s.hasNextLine()){String l=s.nextLine();if(l.equals("R")){f(o);o=new ArrayList<>();e=new LoopEngine();sb=new StripBuffer();continue;}String[] p=l.split(" ");List<double[]> r=e.add(Double.parseDouble(p[0]),Double.parseDouble(p[1]),Double.parseDouble(p[2]),Long.parseLong(p[3]));sb.push(e.status,Double.parseDouble(p[0]),Double.parseDouble(p[1]),Long.parseLong(p[3]));for(List<double[]> x:sb.take(Long.parseLong(p[3]),r!=null))o.add(z(x));if(r!=null)o.add(z(r));}f(o);}static String z(List<double[]> r){StringBuilder b=new StringBuilder();for(double[] q:r){if(b.length()>0)b.append(" ");b.append(String.format(Locale.US,"%.5f,%.5f",q[0],q[1]));}return b.toString();}static void f(List<String> o){if(o==null)return;System.out.println("R "+o.size());for(String x:o)System.out.println(x);}}`);
execFileSync("javac", ["-d", d, join(d, "T.java"), join(d, "de/soyandsoul/revier/LoopEngine.java"), join(d, "de/soyandsoul/revier/StripBuffer.java")], { stdio: ["ignore", "ignore", "pipe"] });
const ja = execFileSync("java", ["-cp", d, "T"], { input: lines.join("\n"), maxBuffer: 1e9, stdio: ["pipe", "pipe", "ignore"] }).toString().trim().split("\n");
let bad = 0; const near = (a, b) => { const x = a.split(/[ ,]/), y = b.split(/[ ,]/); return x.length === y.length && x.every((v, i) => Math.abs(v - y[i]) < 2e-5); };
if (ja.length !== js.length) bad++; for (let i = 0; i < Math.min(js.length, ja.length); i++) if (js[i] !== ja[i] && (js[i][0] === "R" || !near(js[i], ja[i]))) { bad++; if (process.env.V) console.log(i, "\n JS", js[i], "\n JA", ja[i]); }
console.log(`${lines.length} Punkte, ${js.length - 60} Runden und Strecken, Abweichungen: ${bad}, falsche Streifen durch GPS-Sprünge: ${wild}`); process.exit(bad || wild ? 1 : 0);
