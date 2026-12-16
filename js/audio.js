// Geluid wordt live gemaakt met de Web Audio API. Er zijn geen geluidsbestanden.
const geluid = {
  ctx: null,
  uit: false,
  volume: null,

  // Browsers staan geluid pas toe nadat de speler iets heeft ingedrukt.
  start() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.volume = this.ctx.createGain();
      this.volume.gain.value = this.uit ? 0 : 0.35;
      this.volume.connect(this.ctx.destination);

      // een seconde ruis, voor explosies
      this.ruis = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.ruis.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  },

  wissel() {
    this.uit = !this.uit;
    if (this.volume) this.volume.gain.value = this.uit ? 0 : 0.35;
  },

  // Een toon die van frequentie "van" naar "naar" glijdt.
  toon(van, naar, duur, sterkte = 0.3, vorm = 'square', wacht = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + wacht;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = vorm;
    osc.frequency.setValueAtTime(van, t);
    osc.frequency.exponentialRampToValueAtTime(naar, t + duur);
    gain.gain.setValueAtTime(sterkte, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duur);
    osc.connect(gain).connect(this.volume);
    osc.start(t);
    osc.stop(t + duur);
  },

  knal(duur, toonhoogte, sterkte) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const bron = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    bron.buffer = this.ruis;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(toonhoogte, t);
    filter.frequency.exponentialRampToValueAtTime(60, t + duur);
    gain.gain.setValueAtTime(sterkte, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duur);
    bron.connect(filter).connect(gain).connect(this.volume);
    bron.start(t);
    bron.stop(t + duur);
  },

  ster() { this.toon(660, 660, 0.07, 0.15); this.toon(990, 990, 0.12, 0.15, 'square', 0.06); },
  bonus() { [440, 554, 659, 880].forEach((f, i) => this.toon(f, f, 0.1, 0.15, 'square', i * 0.06)); },
  lichtkogel() { this.knal(0.35, 3000, 0.35); this.toon(300, 900, 0.25, 0.12, 'triangle'); },
  raketKnal() { this.knal(0.5, 1400, 0.7); },
  neergestort() { this.knal(1, 900, 1); this.toon(220, 40, 0.9, 0.3, 'sawtooth'); },
  alarm() { this.toon(880, 840, 0.06, 0.07); },
  klik() { this.toon(330, 330, 0.04, 0.12); },
  begin() { [220, 330, 440].forEach((f, i) => this.toon(f, f * 1.02, 0.12, 0.15, 'square', i * 0.09)); }
};
