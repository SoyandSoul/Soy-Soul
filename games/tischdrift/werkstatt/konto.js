// Anmeldung und Speicherstand: Zustand in der Kopfzeile, Formular in Garage und Regal.
import { konto, store, anmelden, abmelden, sync } from './speicher.js?v=0.7.1';
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const SAY = { da: 'Online gespeichert', offen: 'Speichert …', 'lädt': 'Lädt …', offline: 'Kein Netz, hier gesichert', fehler: 'Online-Speichern klappt nicht' };
export function setupKonto({ toast, open, vor = $('undo'), platz = $('mine'), knopf = $('garage'), dlg = $('dlg') }) {
  const chip = document.createElement('button'); chip.className = 'cloud'; vor.before(chip); chip.onclick = open;
  const box = document.createElement('div'); box.id = 'konto'; platz.before(box); let form = null, leave = false;
  function draw() {
    chip.textContent = konto.name ? SAY[konto.state] || 'Lädt …' : 'Anmelden'; chip.dataset.s = konto.name ? konto.state : 'aus'; if (!dlg.open && box.dataset.k) return;
    const k = [konto.name, konto.name ? konto.state : 0, form?.step, form?.text, leave].join('|'); if (box.dataset.k === k) return; box.dataset.k = k;
    if (konto.name) { form = null; box.innerHTML = `<div class="acct"><p><b>${esc(konto.name)}</b> ${SAY[konto.state] || ''}${konto.state === 'da' ? '. Melde dich auf anderen Geräten mit demselben Namen und derselben PIN an.' : ''}</p>${leave ? '<p>Sollen deine Autos, Gegenstände und Strecken auch aus diesem Browser verschwinden? Online bleiben sie erhalten.</p><div class="ab"><button class="p" data-k="wipe">Abmelden und hier entfernen</button><button data-k="out">Nur abmelden</button><button data-k="stay">Abbrechen</button></div>' : '<div class="ab"><button data-k="leave">Abmelden</button></div>'}</div>`; return; }
    const v = { n: $('kname')?.value || '', p: $('kpin')?.value || '' };
    box.innerHTML = `<form class="acct"><p><b>Überall auf deine Sachen zugreifen</b> ${konto.state === 'abgelaufen' ? 'Bitte melde dich neu an.' : 'Beim ersten Mal denkst du dir einen Namen und eine PIN aus und legst ein Konto an. Auf jedem weiteren Gerät meldest du dich damit an.'}</p><div class="af"><label>Name<input id="kname" maxlength="20" autocomplete="username" autocapitalize="off" spellcheck="false" value="${esc(v.n)}"></label><label>PIN, 4 bis 8 Ziffern<input id="kpin" type="password" inputmode="numeric" maxlength="8" autocomplete="off" value="${esc(v.p)}"></label></div>${form?.text ? `<p class="err" role="alert">${esc(form.text)}</p>` : ''}<div class="ab"><button class="${form?.step === 'new' ? '' : 'p'}">Anmelden</button><button data-new="1" class="${form?.step === 'new' ? 'p' : ''}">Neues Konto anlegen</button></div></form>`;
    box.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const n = $('kname').value.trim(), p = $('kpin').value, b = e.submitter || box.querySelector('.p'), neu = !!b.dataset.new; box.querySelectorAll('.ab button').forEach(x => { x.disabled = true; }); b.textContent = 'Einen Moment …';
      const r = await anmelden(n, p, neu); box.dataset.k = ''; form = r.ok ? null : r.unknown ? { step: 'new', text: `Ein Konto „${n}“ gibt es noch nicht. Bist du zum ersten Mal hier, klick auf „Neues Konto anlegen“. Sonst prüf, ob der Name stimmt.` } : { step: '', text: r.text }; draw(); if (r.ok) toast('Angemeldet. Alles wird ab jetzt online gespeichert.');
    };
  }
  box.addEventListener('click', async e => {
    const k = e.target.closest('button')?.dataset.k; if (!k) return; if (k === 'leave') leave = true; if (k === 'stay') leave = false;
    if (k === 'out' || k === 'wipe') { const ok = await abmelden(k === 'wipe'); leave = false; toast(ok ? 'Abgemeldet' : 'Noch nicht alles online gesichert. Bitte später noch einmal.'); if (ok && k === 'wipe') return location.reload(); } draw();
  });
  store.listen(draw); knopf.addEventListener('click', () => { leave = false; box.dataset.k = ''; draw(); }); draw(); sync();
}
