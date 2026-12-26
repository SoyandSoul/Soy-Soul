// Live-Leitung zwischen den zwei Geräten: ein Kanal bei Supabase Realtime, direkt über WebSocket ohne Zusatzbibliothek.
// Nichts davon wird gespeichert. Bricht die Verbindung ab, baut sie sich selbst neu auf. Protokoll: supabase.com/docs/guides/realtime/protocol (Version 2.0.0)
const WARTE = [300, 800, 1500, 3000, 5000];

export class Leitung {
  /** auf(event, daten): Nachricht des anderen · zustand(da): Verbindung steht oder ist weg */
  constructor({ url, key, kanal, auf, zustand }) { Object.assign(this, { auf, zustand }); this.url = `${url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${key}&vsn=2.0.0`; this.topic = 'realtime:td-' + kanal; this.ref = 1; this.fehl = 0; this.da = false; this.netz = () => { if (!this.da) this.neu(0); }; globalThis.addEventListener?.('online', this.netz); this.verbinde(); }
  verbinde() {
    clearTimeout(this.timer); if (this.zu) return; const w = this.ws = new WebSocket(this.url), mein = f => e => { if (this.ws === w) f(e); };
    this.timer = setTimeout(() => this.neu(), 8000); // Aufbau hängt
    w.onopen = mein(() => { this.join = String(this.ref++); this.roh([this.join, this.join, this.topic, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: false } }]); });
    w.onclose = w.onerror = mein(() => this.neu());
    w.onmessage = mein(e => {
      let m; try { m = JSON.parse(e.data); } catch { return; } const [, ref, topic, was, d] = m;
      if (topic === 'phoenix') { if (ref === this.puls) this.puls = null; return; } if (topic !== this.topic) return;
      if (was === 'broadcast') return this.auf(d?.event, d?.payload);
      if (was === 'phx_reply' && ref === this.join) { if (d?.status !== 'ok') return this.neu(); clearTimeout(this.timer); this.fehl = 0; this.da = true; this.puls = null; clearInterval(this.schlag); this.schlag = setInterval(() => { if (this.puls) return this.neu(0); this.puls = String(this.ref++); this.roh([null, this.puls, 'phoenix', 'heartbeat', {}]); }, 15000); this.zustand(true); return; }
      if (was === 'phx_error' || was === 'phx_close' || (was === 'system' && d?.status === 'error')) this.neu();
    });
  }
  neu(ms = WARTE[Math.min(this.fehl++, WARTE.length - 1)]) { clearTimeout(this.timer); clearInterval(this.schlag); const w = this.ws; this.ws = null; try { w?.close(1000, 'neu'); } catch { /* schon zu */ } if (this.da) { this.da = false; this.zustand(false); } if (!this.zu) this.timer = setTimeout(() => this.verbinde(), ms); }
  roh(m) { if (this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify(m)); return true; }
  sende(event, payload) { return this.da && this.roh([this.join, String(this.ref++), this.topic, 'broadcast', { type: 'broadcast', event, payload }]); }
  schliesse() { this.zu = true; globalThis.removeEventListener?.('online', this.netz); this.neu(0); clearTimeout(this.timer); }
}
