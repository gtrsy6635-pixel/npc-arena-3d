'use strict';
// ---------------- audio (procedural WebAudio) ----------------
let AC = null, master = null, echoSend = null, noiseBuf = null;
function initAudio(){
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){ return; }
  master = AC.createGain(); master.gain.value = CFG.volume; master.connect(AC.destination);
  const delay = AC.createDelay(0.5); delay.delayTime.value = 0.17;
  const fb = AC.createGain(); fb.gain.value = 0.28;
  const wet = AC.createGain(); wet.gain.value = 0.16;
  echoSend = AC.createGain(); echoSend.gain.value = 1;
  echoSend.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
  // ветер
  const wind = AC.createBufferSource(); wind.buffer = noiseBuf; wind.loop = true;
  const wf = AC.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 320;
  const wg = AC.createGain(); wg.gain.value = 0.018;
  const lfo = AC.createOscillator(); lfo.frequency.value = 0.13;
  const lg = AC.createGain(); lg.gain.value = 0.009;
  lfo.connect(lg); lg.connect(wg.gain);
  wind.connect(wf); wf.connect(wg); wg.connect(master); wind.start(); lfo.start();
}
function noiseShot(dur, filterType, freq, q, vol, decay, when=0, echo=0){
  if (!AC || vol <= 0) return;
  const t = AC.currentTime + when;
  const src = AC.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = rand(.9,1.1);
  const f = AC.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
  const g = AC.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  src.connect(f); f.connect(g); g.connect(master);
  if (echo > 0){ const es = AC.createGain(); es.gain.value = echo; g.connect(es); es.connect(echoSend); }
  src.start(t); src.stop(t + dur);
}
function tone(type, f0, f1, dur, vol, when=0){
  if (!AC || vol <= 0) return;
  const t = AC.currentTime + when;
  const o = AC.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(f1,1), t+dur);
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t+dur+.02);
}
const sfx = {
  shot(){
    noiseShot(.3, 'bandpass', rand(2100,2900), .6, .95, .13, 0, .5);
    noiseShot(.4, 'lowpass', 850, .5, .3, .34, 0, .6);
    tone('sine', rand(110,140), 48, .1, .5);
  },
  dry(){ tone('square', 950, 700, .03, .12); },
  reload(){
    noiseShot(.06, 'bandpass', 1500, 2, .3, .05, 0);
    noiseShot(.07, 'bandpass', 800, 2, .35, .06, .62);
    noiseShot(.05, 'bandpass', 2100, 2, .3, .04, 1.18);
    tone('square', 600, 420, .04, .1, 1.2);
  },
  step(vol){ noiseShot(.06, 'lowpass', rand(380,520), .5, vol*.3, .055); },
  thud(vol){ noiseShot(.14, 'lowpass', 220, .6, vol*.6, .13); tone('sine', 85, 40, .12, vol*.4); },
  hit(head){ tone('square', head?1900:1350, head?1500:1100, .035, .13); if (head) tone('square', 2300, 1900, .035, .11, .05); },
  scream(dist){
    if (!AC) return;
    const vol = clamp(.16 * (1 - dist/50), .015, .16);
    const t = AC.currentTime, dur = rand(.4,.65);
    const o = AC.createOscillator(); o.type = 'sawtooth';
    const f0 = rand(480,760);
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0*.55, t+dur);
    const vib = AC.createOscillator(); vib.frequency.value = rand(6,9);
    const vg = AC.createGain(); vg.gain.value = 28; vib.connect(vg); vg.connect(o.frequency);
    const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rand(850,1250); f.Q.value = 1.6;
    const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t+.04); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    o.connect(f); f.connect(g); g.connect(master);
    const es = AC.createGain(); es.gain.value = .4; g.connect(es); es.connect(echoSend);
    o.start(t); o.stop(t+dur+.02); vib.start(t); vib.stop(t+dur+.02);
  },
};
