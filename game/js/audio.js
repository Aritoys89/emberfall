/* EMBERFALL — sound: tiny synthesized WebAudio bleeps, no files, no network.
   Silent until the first key press (browsers require a gesture for audio). */
'use strict';

const Sfx = {
  ctx: null,
  enabled: true,
  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    } catch (e) { /* audio unavailable — the game stays silent */ }
  },
  unlock() { this.ensure(); if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); },
  blip(freq, dur, type, vol, slideTo) {
    if (!this.enabled || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(vol || 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* ignore */ }
  },
  gather() { this.blip(520, 0.09, 'triangle', 0.07, 760); },
  craft() { this.blip(330, 0.12, 'square', 0.05, 660); },
  feed() { this.blip(180, 0.25, 'sawtooth', 0.05, 90); },
  poke() { this.blip(700, 0.07, 'square', 0.06, 240); },
  flare() { this.blip(880, 0.3, 'sine', 0.07, 220); },
  hurt() { this.blip(140, 0.3, 'sawtooth', 0.1, 60); },
  stag() { this.blip(90, 0.5, 'sawtooth', 0.06, 55); },
  win() { this.blip(392, 0.18, 'triangle', 0.08, 523); setTimeout(() => this.blip(523, 0.3, 'triangle', 0.08, 784), 160); },
  lose() { this.blip(220, 0.5, 'sine', 0.08, 110); },
};
