/** synthesised jet engine + wind (web audio; no asset files)
 * must start from a user gesture */
export class EngineAudio {
  start() {
    if (this.ok) return;
    try {
      const c = new AudioContext(), master = c.createGain(); master.gain.value = 0.5; master.connect(c.destination);
      const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const noise = c.createBufferSource(); noise.buffer = buf; noise.loop = true;
      this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.ng = c.createGain();
      noise.connect(this.lp).connect(this.ng).connect(master); noise.start();
      this.osc = c.createOscillator(); this.osc.type = 'sawtooth';
      const low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 300; this.og = c.createGain();
      this.osc.connect(low).connect(this.og).connect(master); this.osc.start(); this.ok = true;
    } catch (e) { /* audio unavailable */ }
  }
  update(f) {
    if (!this.ok) return;
    const t = f.thr, v = f.v.length();
    this.osc.frequency.setTargetAtTime(50 + t * 70, 0, 0.1);
    this.og.gain.setTargetAtTime(f.crashed ? 0 : 0.1 + 0.1 * t, 0, 0.1);
    this.lp.frequency.setTargetAtTime(400 + t * 1200 + v * 2, 0, 0.1);
    this.ng.gain.setTargetAtTime(f.crashed ? 0 : 0.06 + t * 0.2 + v / 800 * 0.2 + (t > 0.8 ? 0.1 : 0), 0, 0.1);
  }
}