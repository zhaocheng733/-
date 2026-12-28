(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('view');
  const tracks = [
    { id: 0, name: '赤岩峡谷', en: 'RED CANYON', length: 3200, seed: 217, base: 34, salt: 0, colors: [0xc36535, 0xf0a955, 0x827354], bend: d => bendAt(d, 0, 0.74), lift: d => elevationAt(d, 0) },
    { id: 1, name: '松岭哨站', en: 'PINE RIDGE', length: 3520, seed: 514, base: 19, salt: 1, colors: [0x37575a, 0x6e8f83, 0x82958a], bend: d => bendAt(d, 1, 1.12), lift: d => elevationAt(d, 1) },
    { id: 2, name: '暮色港湾', en: 'DUSK HARBOR', length: 3380, seed: 871, base: 26, salt: 2, colors: [0x536077, 0x7391a0, 0xd28658], bend: d => bendAt(d, 2, 0.93), lift: d => elevationAt(d, 2) }
  ];
  const segmented = [
    [[0,.13,0],[.13,.21,1],[.21,.30,0],[.30,.43,-1],[.43,.52,0],[.52,.62,1],[.62,.71,0],[.71,.80,-1],[.80,.87,0],[.87,.96,1],[.96,1,0]],
    [[0,.12,0],[.12,.21,-1],[.21,.30,1],[.30,.41,0],[.41,.51,-1],[.51,.61,1],[.61,.73,0],[.73,.83,-1],[.83,.91,1],[.91,1,0]],
    [[0,.16,0],[.16,.24,1],[.24,.32,0],[.32,.43,-1],[.43,.52,0],[.52,.61,1],[.61,.70,0],[.70,.80,-1],[.80,.88,0],[.88,.96,1],[.96,1,0]]
  ];
  function turnCurve(p, x) { return x * x * (3 - 2 * x); }
  function bendAt(d, id, strength) {
    const t = ((d % tracks[id].length) + tracks[id].length) % tracks[id].length / tracks[id].length;
    const segments = segmented[id];
    let val = 0;
    for (let i = 0; i < segments.length; i++) {
      const [a, b, dir] = segments[i];
      if (!dir || t < a || t > b) continue;
      const edge = Math.min(.21, .43 / Math.max(.43, b - a));
      const phase = Math.min(1, (t - a) / edge, (b - t) / edge);
      const v = Math.max(0, phase);
      val += dir * Math.sin(v * Math.PI / 2) * .00615 * strength;
    }
    return val;
  }
  function elevationAt(d, id) {
    const len = tracks[id].length;
    const t = ((d % len) + len) % len / len;
    if (id === 1) return 30 + 21 * Math.sin(t * Math.PI * 2 - .5) + 8 * Math.sin(t * Math.PI * 5) + 6 * Math.sin(t * Math.PI * 11);
    if (id === 2) return 10 + 4 * Math.sin(t * Math.PI * 3) + 1.5 * Math.sin(t * Math.PI * 9);
    return 18 + 5 * Math.sin(t * Math.PI * 2) + 2.5 * Math.sin(t * Math.PI * 7) + 2 * Math.sin(t * Math.PI * 13);
  }
  const state = { d: 0, x: 0, speed: 0, steer: 0, boost: false, hit: 0, clock: 0, cars: [], time: 0 };
  const input = { left: false, right: false, gas: false, brake: false, boost: false };
  const sound = { ctx: null, master: null, engine: null, oscillator: null, sub: null, subOsc: null, noise: null, noiseGain: null, muted: false, lastTick: 0 };
  const GAME = { mode: 'menu', track: tracks[0], world: null, lastFrame: 0, accumulator: 0, count: 0, countLast: -1, goFlash: 0, noticeTimer: 0, elapsed: 0, finished: false, score: new Map(), touchOwners: new Map(), frame: 0 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pad = n => String(Math.max(0, Math.round(n))).padStart(2, '0');
  function formatTime(t, precision = true) {
    if (!Number.isFinite(t) || t < 0) return '—:——';
    const minutes = Math.floor(t / 60), seconds = Math.floor(t % 60), hund = Math.floor(t * 100) % 100;
    return `${pad(minutes)}:${pad(seconds)}${precision ? `.${pad(hund)}` : ''}`;
  }
  function saved(id) {
    try { const n = Number(localStorage.getItem(`dustrush_best_v1_${id}`)); return Number.isFinite(n) && n > 0 ? n : 0; } catch (_) { return 0; }
  }
  function updateBest() {
    const time = saved(GAME.track.id);
    $('best-menu').textContent = time ? formatTime(time) : '—:——';
    $('best-hud').textContent = time ? formatTime(time) : '—:——';
  }
  function pressFeedback(ms = 12, style = 'light') { try { if (navigator.vibrate && matchMedia('(pointer: coarse)').matches) navigator.vibrate(style === 'heavy' ? [24, 25, 32] : ms); } catch (_) {} }

  function audioInit() {
    if (sound.ctx) { if (sound.ctx.state === 'suspended') sound.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = sound.ctx = new AC();
      const master = sound.master = ctx.createGain(); master.gain.value = .28; master.connect(ctx.destination);
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 480; filter.connect(master);
      const osc = sound.oscillator = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 46;
      const engineGain = sound.engine = ctx.createGain(); engineGain.gain.value = .0001; osc.connect(engineGain).connect(filter); osc.start();
      const subOsc = sound.subOsc = ctx.createOscillator(); subOsc.type = 'sine'; subOsc.frequency.value = 38;
      const subGain = sound.sub = ctx.createGain(); subGain.gain.value = .0001; subOsc.connect(subGain).connect(master); subOsc.start();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buf.getChannelData(0);
      let seed = 43; for (let i = 0; i < data.length; i++) { seed = (seed * 16807) % 2147483647; data[i] = (seed / 1073741823.5 - 1) * .25; }
      const noise = sound.noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter(); noiseFilter.type = 'bandpass'; noiseFilter.frequency.value = 1400; noiseFilter.Q.value = .6;
      const noiseGain = sound.noiseGain = ctx.createGain(); noiseGain.gain.value = .0001; noise.connect(noiseFilter).connect(noiseGain).connect(master); noise.start();
    } catch (_) { sound.ctx = null; }
  }
  function setAudio() {
    if (!sound.ctx || sound.muted) return;
    const t = sound.ctx.currentTime, fraction = state.speed / 78, load = input.gas || input.boost;
    const boost = state.boost ? 1 : 0;
    sound.oscillator.frequency.setTargetAtTime(36 + fraction * 68 + (load ? 9 : 0) + (boost ? 24 : 0), t, .065);
    sound.engine.gain.setTargetAtTime(GAME.mode === 'racing' && !GAME.finished ? .018 + fraction * .033 + (load ? .012 : 0) : .0001, t, .09);
    sound.subOsc.frequency.setTargetAtTime(37 + fraction * 26, t, .07);
    sound.sub.gain.setTargetAtTime(GAME.mode === 'racing' && !GAME.finished ? .036 + fraction * .027 : .0001, t, .1);
    sound.noiseGain.gain.setTargetAtTime(GAME.mode === 'racing' && !GAME.finished ? fraction * (.004 + (state.boost ? .016 : 0)) : .0001, t, .1);
  }
  function beep(freq, duration = .105, shape = 'sine', vol = .09) {
    if (!sound.ctx || sound.muted) return;
    try { const osc = sound.ctx.createOscillator(), gain = sound.ctx.createGain(), now = sound.ctx.currentTime;
      osc.type = shape; osc.frequency.setValueAtTime(freq, now); osc.frequency.exponentialRampToValueAtTime(freq * .79, now + duration);
      gain.gain.setValueAtTime(vol, now); gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
      osc.connect(gain).connect(sound.master); osc.start(now); osc.stop(now + duration + .015);
    } catch (_) {}
  }

  function seedRandom(seed) { let x = (seed | 0) || 9; return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296); }
  function newOpponents() {
    const rand = seedRandom(GAME.track.seed + 991);
    state.cars = Array.from({ length: 6 }, (_, i) => ({ id: i, d: 28 + i * 21.6, x: (i % 2 ? 5.1 : -5.1) + (rand() - .5) * .45, speed: 54 + rand() * 5, color: [0xdaa74a, 0x586d68, 0x9b5140, 0xaaa48f, 0x586480, 0xb8b5a7][i], phase: rand() * 9, wave: .09 + rand() * .08 }));
  }
  function replaceInputs() { for (const k in input) input[k] = false; document.querySelectorAll('.touch-button.active').forEach(el => el.classList.remove('active')); GAME.touchOwners.clear(); }
  function setRaceUI(on) {
    $('race-hud').classList.toggle('hidden', !on);
    $('landing').classList.toggle('leaving', on);
    if (on) document.body.classList.add('running'); else document.body.classList.remove('running');
  }
  function makeWorld() {
    const old = GAME.world;
    try { if (old && old.dispose) old.dispose(); } catch (_) {}
    try {
      GAME.world = typeof window.createWorld === 'function' ? window.createWorld(canvas, GAME.track, window.devicePixelRatio > 1.3 && innerWidth < 900) : null;
    } catch (e) { console.warn('[DUST RUSH] Renderer unavailable; using built-in canvas.', e); GAME.world = null; }
    if (GAME.world && GAME.world.resize) GAME.world.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 1.65));
  }
  function resetRace() {
    replaceInputs(); state.d = 0; state.x = 0; state.speed = 0; state.steer = 0; state.boost = false; state.hit = 0; state.clock = 0; state.time = 0; GAME.elapsed = 0; GAME.finished = false; GAME.count = 3.15; GAME.countStarted = performance.now(); GAME.timeStarted = 0; GAME.countLast = -1; GAME.collisionCooldown = 0; GAME.goFlash = 0;
    newOpponents(); $('countdown').classList.remove('hidden'); $('countdown-value').textContent = '3'; $('finish-panel').classList.add('hidden'); $('pause-overlay').classList.add('hidden'); $('progress-fill').style.width = '0%'; $('distance').innerHTML = `${(GAME.track.length / 1000).toFixed(1)} <small>KM</small>`; $('position').textContent = '01'; updateBest();
  }
  function startRace() {
    audioInit(); if (sound.ctx && sound.ctx.state === 'suspended') sound.ctx.resume();
    GAME.mode = 'racing'; GAME.lastFrame = performance.now(); GAME.accumulator = 0; setRaceUI(true); resetRace(); makeWorld(); $('hud-location').textContent = GAME.track.en; $('notice').classList.remove('show');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  function setMenu() {
    replaceInputs(); GAME.mode = 'menu'; GAME.finished = false; $('finish-panel').classList.add('hidden'); $('pause-overlay').classList.add('hidden'); $('countdown').classList.add('hidden'); setRaceUI(false); updateBest();
    try { if (GAME.world && GAME.world.dispose) GAME.world.dispose(); } catch (_) {} GAME.world = null; makeWorld();
  }
  function showNotice(message) { $('notice').textContent = message; $('notice').classList.add('show'); GAME.noticeTimer = 1.2; $('notice-live').textContent = message; }
  function finishRace() {
    if (GAME.finished) return;
    GAME.finished = true; state.d = GAME.track.length; state.speed *= .65; $('countdown').classList.add('hidden'); replaceInputs();
    let best = saved(GAME.track.id); const record = !best || GAME.elapsed < best - .01;
    if (record) { best = GAME.elapsed; try { localStorage.setItem(`dustrush_best_v1_${GAME.track.id}`, String(best)); } catch (_) {} }
    const winner = state.cars.every(c => c.d < GAME.track.length) ? '01' : '02';
    $('finish-title').innerHTML = record ? '新纪录<span>.</span>' : winner === '01' ? '干得漂亮<span>.</span>' : '冲线了<span>.</span>';
    $('finish-subtitle').textContent = record ? '赛道纪录已刷新。下一站，保持领先。' : winner === '01' ? '检查点已通过，赛车手。漂亮的路线。' : '漂亮的冲线。再练一次，下次领先。';
    $('result-time').textContent = formatTime(GAME.elapsed); $('result-best').textContent = formatTime(best); $('result-position').innerHTML = `${winner} <small>/ 07</small>`; $('position').textContent = winner; updateBest();
    setTimeout(() => { $('finish-panel').classList.remove('hidden'); }, 300); beep(record ? 880 : 740, .32, 'sine', .11); setTimeout(() => beep(record ? 1175 : 988, .45, 'sine', .1), 170); pressFeedback(20);
  }
  function pauseRace() { if (GAME.mode !== 'racing' || GAME.finished || GAME.count > 0) return; GAME.mode = 'paused'; replaceInputs(); $('pause-overlay').classList.remove('hidden'); setAudio(); }
  function resumeRace() { if (GAME.mode !== 'paused') return; GAME.mode = 'racing'; $('pause-overlay').classList.add('hidden'); GAME.lastFrame = performance.now(); replaceInputs(); }

  function simulate(dt) {
    if (GAME.mode !== 'racing') return;
    state.clock += dt; state.hit = Math.max(0, state.hit - dt * 2.2); GAME.collisionCooldown = Math.max(0, (GAME.collisionCooldown || 0) - dt); GAME.noticeTimer = Math.max(0, GAME.noticeTimer - dt);
    if (!GAME.noticeTimer) $('notice').classList.remove('show');
    if (GAME.count > 0) {
      GAME.count = Math.max(0, 3.15 - (performance.now() - GAME.countStarted) / 1000); const remaining = Math.max(0, Math.ceil(GAME.count));
      if (remaining !== GAME.countLast && remaining > 0) { GAME.countLast = remaining; $('countdown-value').textContent = String(remaining); beep(remaining === 1 ? 510 : 390, .13, 'sine', .09); if (navigator.vibrate && matchMedia('(pointer: coarse)').matches) pressFeedback(remaining === 1 ? 19 : 10); }
      if (GAME.count <= 0) { GAME.timeStarted = performance.now(); $('countdown-value').textContent = 'GO'; GAME.goFlash = .72; beep(720, .27, 'sawtooth', .11); beep(1060, .25, 'sine', .06); }
    } else {
      GAME.elapsed = GAME.timeStarted ? Math.max(0, (performance.now() - GAME.timeStarted) / 1000) : 0; state.time = GAME.elapsed; $('timer').textContent = formatTime(GAME.elapsed); if (GAME.goFlash > 0) { GAME.goFlash -= dt; if (GAME.goFlash <= 0) $('countdown').classList.add('hidden'); }
    }
    const live = GAME.count <= 0;
    const throttle = live && input.gas ? 1 : 0;
    const boosting = live && input.boost && state.speed > 5 && state.speed < 77;
    const topSpeed = boosting ? 77 : 62;
    const acceleration = throttle ? (boosting ? 21 : 13.1) : (state.speed > .1 ? -(1.3 + state.speed * .20) : 0);
    const braking = input.brake && live ? 29 : 0;
    state.speed = clamp(state.speed + (acceleration - braking) * dt, 0, topSpeed);
    state.boost = boosting;
    const turnInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const grip = clamp(state.speed / 12, .16, 1);
    state.steer += (turnInput * grip - state.steer) * Math.min(1, dt * 8.4);
    const velocity = state.speed / 3.6;
    const trackBend = GAME.track.bend(state.d);
    if (live) {
      state.x += state.steer * (2.2 + velocity * .052) * dt;
      if (state.x > 9 || state.x < -9) {
        state.x = clamp(state.x, -9.1, 9.1); state.speed *= Math.max(.87, 1 - dt * .55);
        if (!GAME.offroadNoticed) { showNotice('小心路肩 · OFF-ROAD'); GAME.offroadNoticed = true; }
      } else GAME.offroadNoticed = false;
      if (Math.abs(state.steer) > .76 && velocity > 9) { state.speed = Math.max(0, state.speed - dt * 1.0); }
      const flow = state.speed / 3.6; state.d += flow * dt;
      for (const car of state.cars) {
        car.d += (car.speed + Math.sin(state.clock * .43 + car.phase) * 3.2) * dt;
        const rel = car.d - state.d;
        const lateralWander = Math.sin(state.clock * .49 + car.phase) * car.wave;
        if (GAME.collisionCooldown <= 0 && Math.abs(rel) < 5.8 && Math.abs(state.x - car.x - lateralWander) < 1.40 && flow > 5) {
          state.speed *= .82; state.hit = .65; GAME.collisionCooldown = 1.25; car.d += 10; car.x = car.x > 0 ? -5.4 : 5.4; beep(105, .2, 'square', .08); showNotice('碰撞减速 · CONTROL DAMAGED'); pressFeedback(15); break;
        }
      }
      if (state.d >= GAME.track.length) { finishRace(); return; }
    }
    if (GAME.count <= 0 || GAME.finished) {
      const rank = state.cars.filter(c => c.d > state.d).length + 1;
      $('position').textContent = pad(Math.min(7, rank));
    }
    const kmh = Math.round(state.speed);
    $('speed').textContent = String(kmh).padStart(3, '0');
    const pct = clamp(state.speed / 62 * 100, 0, 100); $('speed-fill').style.width = `${Math.min(100, pct)}%`;
    $('boost-meter').style.width = state.boost ? `${Math.min(100, (state.speed - 55) / 22 * 100)}%` : '0%';
    $('gear').innerHTML = `GEAR&nbsp; ${kmh < 1 ? 'N' : Math.min(6, Math.floor(kmh / 13) + 1)}`;
    const remaining = Math.max(0, GAME.track.length - state.d);
    $('distance').innerHTML = `${(remaining / 1000).toFixed(1)} <small>KM</small>`;
    $('progress-fill').style.width = `${clamp(state.d / GAME.track.length * 100, 0, 100)}%`;
    if (Math.floor(state.d / (GAME.track.length * .25)) > Math.floor(Math.max(0, state.d - velocity * dt) / (GAME.track.length * .25)) && live && state.d < GAME.track.length - 2) { beep(640, .12, 'sine', .065); showNotice('检查点已通过 · CHECKPOINT'); }
    $('boost-flash').classList.toggle('active', state.boost); setAudio();
  }

  let fallbackCtx = null, fallbackGradient = null;
  function roadFallback(g, w, h, horizon, track, speed, bend) {
    const colors = track.colors;
    const sky = g.createLinearGradient(0, 0, 0, horizon + h * .2);
    sky.addColorStop(0, track.id === 1 ? '#182733' : track.id === 2 ? '#141b30' : '#20252a'); sky.addColorStop(.63, track.id === 1 ? '#688171' : track.id === 2 ? '#9c6370' : '#db9160'); sky.addColorStop(1, track.id === 1 ? '#b8b89a' : track.id === 2 ? '#e2a278' : '#ffce80');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const sunX = w * (track.id === 2 ? .74 : .68), sunY = horizon * .73, radius = Math.max(12, Math.min(36, w * .043));
    g.save(); g.globalAlpha = .66; g.shadowColor = track.id === 1 ? '#ced6be' : '#ffd58b'; g.shadowBlur = radius * 2; g.fillStyle = track.id === 1 ? '#dce0c2' : '#ffd48b'; g.beginPath(); g.arc(sunX, sunY, radius, 0, Math.PI * 2); g.fill(); g.restore();
    const seed = track.seed; for (let i = 0; i < 5; i++) { const sx = ((i * 137 + seed) % 211) / 211 * w; const sy = horizon * (.55 + (i * 37 % 45) / 150); g.globalAlpha = .05; g.fillStyle = '#fff1db'; g.beginPath(); g.ellipse(sx, sy, w * .045, h * .013, .03, 0, 7); g.fill(); } g.globalAlpha = 1;
    const land = g.createLinearGradient(0, horizon, 0, h); land.addColorStop(0, track.id === 0 ? '#8c6346' : track.id === 1 ? '#506457' : '#506070'); land.addColorStop(1, track.id === 0 ? '#302923' : track.id === 1 ? '#1c2727' : '#232631'); g.fillStyle = land; g.fillRect(0, horizon, w, h - horizon);
    g.fillStyle = track.id === 0 ? '#ae7b58' : track.id === 1 ? '#7d9580' : '#947985'; g.globalAlpha = .4; g.beginPath(); g.moveTo(0, horizon * 1.14); g.lineTo(w * .09, horizon * .65); g.lineTo(w * .17, horizon * .91); g.lineTo(w * .28, horizon * .47); g.lineTo(w * .39, horizon * 1.07); g.lineTo(w * .48, horizon * .70); g.lineTo(w * .52, horizon * .96); g.lineTo(w * .67, horizon * .5); g.lineTo(w * .76, horizon); g.lineTo(w * .86, horizon * .68); g.lineTo(w, horizon * 1.08); g.lineTo(w, horizon * 1.6); g.lineTo(0, horizon * 1.6); g.closePath(); g.fill(); g.globalAlpha = 1;
    const strips = 28; const camZ = track.length * .37 + (state.d || 0); const curvature = clamp(bend * 33000, -1, 1); let center = w * .5;
    for (let i = 0; i < strips; i++) {
      const t0 = i / strips, t1 = (i + 1) / strips; const z0 = t0 * t0, z1 = t1 * t1;
      const y0 = horizon + (h - horizon) * z0, y1 = horizon + (h - horizon) * z1;
      const spread0 = w * (.012 + .39 * z0), spread1 = w * (.012 + .39 * z1);
      const curve0 = curvature * (1 - z0) * (w * .34) + Math.sin(camZ * .00057 + z0 * 2) * w * .014 * (1 - z0);
      const curve1 = curvature * (1 - z1) * (w * .34) + Math.sin(camZ * .00057 + z1 * 2) * w * .014 * (1 - z1);
      const cx0 = center + curve0, cx1 = center + curve1;
      const stripe = (Math.floor(i + camZ / 9) % 2) === 0;
      g.fillStyle = stripe ? track.id === 0 ? '#ae8158' : '#56705f' : track.id === 0 ? '#9b724f' : '#506858';
      g.beginPath();g.moveTo(cx0-spread0*1.36,y0);g.lineTo(cx0+spread0*1.36,y0);g.lineTo(cx1+spread1*1.36,y1);g.lineTo(cx1-spread1*1.36,y1);g.closePath();g.fill();
      g.fillStyle = stripe ? '#f0e3cf' : '#ad4731'; g.beginPath();g.moveTo(cx0-spread0*1.12,y0);g.lineTo(cx0-spread0,y0);g.lineTo(cx1-spread1,y1);g.lineTo(cx1-spread1*1.12,y1);g.closePath();g.fill();g.beginPath();g.moveTo(cx0+spread0,y0);g.lineTo(cx0+spread0*1.12,y0);g.lineTo(cx1+spread1*1.12,y1);g.lineTo(cx1+spread1,y1);g.closePath();g.fill();
      const roadColor = (Math.floor(i + camZ / 13) % 2) ? '#352d28' : '#3a322c'; g.fillStyle = roadColor; g.beginPath();g.moveTo(cx0-spread0,y0);g.lineTo(cx0+spread0,y0);g.lineTo(cx1+spread1,y1);g.lineTo(cx1-spread1,y1);g.closePath();g.fill();
      if (Math.floor((i + camZ / 22) / 2) % 2 === 0) { g.fillStyle = '#d7b790a3'; const lw0 = Math.max(.35, spread0*.014),lw1=Math.max(.4,spread1*.014); for(let lane=-1;lane<=1;lane+=2){g.beginPath();g.moveTo(cx0+lane*spread0*.34-lw0,y0);g.lineTo(cx0+lane*spread0*.34+lw0,y0);g.lineTo(cx1+lane*spread1*.34+lw1,y1);g.lineTo(cx1+lane*spread1*.34-lw1,y1);g.closePath();g.fill();} }
    }
    const driverX = center + (state.x || 0) * w * .022;
    for (const c of state.cars || []) { const dist = c.d - state.d; if (dist < 5 || dist > 175) continue; const t = clamp(1 - dist / 190, 0, .8), z = .09 + t*t * .87, y = horizon + (h-horizon)*z; const size = clamp(w * (.006 + t*.065), 4, w*.085); const cx = center + (w*.34*(.25+t*.75))*c.x*.15 + Math.sin((camZ+c.d)*.0004)*w*.007 - (state.x||0)*w*.022*z;
      g.save();g.translate(cx,y-size*.14);g.fillStyle='#100f0cb3';g.beginPath();g.ellipse(0,size*.4,size*.85,size*.2,0,0,7);g.fill();g.fillStyle='#1b201e';g.fillRect(-size*.46,-size*.47,size*.92,size*.79);g.fillStyle='#7e8274';g.beginPath();g.moveTo(-size*.37,-size*.44);g.lineTo(-size*.22,-size*.85);g.lineTo(size*.22,-size*.85);g.lineTo(size*.37,-size*.44);g.closePath();g.fill();g.fillStyle='#292a24';g.beginPath();g.moveTo(-size*.17,-size*.77);g.lineTo(-size*.11,-size*.84);g.lineTo(size*.11,-size*.84);g.lineTo(size*.17,-size*.77);g.closePath();g.fill();g.fillStyle=`#${c.color.toString(16).padStart(6,'0')}`;g.fillRect(-size*.43,-size*.47,size*.86,size*.22);g.fillStyle='#f04f33';g.fillRect(-size*.37,-size*.29,size*.1,size*.06);g.fillRect(size*.27,-size*.29,size*.1,size*.06);g.fillStyle='#12120f';g.fillRect(-size*.49,size*.10,size*.19,size*.36);g.fillRect(size*.30,size*.10,size*.19,size*.36);g.restore();
    }
  }
  function fallbackRender(dt) {
    if (!fallbackCtx) fallbackCtx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    if (!fallbackCtx) return;
    const g = fallbackCtx, w = canvas.width, h = canvas.height; g.save();
    if (GAME.mode === 'menu') { const time = performance.now() / 1000; state.d = time * 24; state.x = Math.sin(time * .11) * .12; }
    const mobileScale = innerWidth < 700 ? 1.15 : 1;
    g.translate((Math.sin(state.clock * 21) * state.hit * 5 + Math.sin(state.d * .015) * state.speed * .018) * (devicePixelRatio || 1), state.boost ? Math.sin(state.clock * 34) * 1.5 : 0);
    roadFallback(g, w, h, h * .424, GAME.track, state.speed, GAME.track.bend(state.d)); g.restore();
  }
  function frame(now) {
    if (GAME.mode === 'disposed') return;
    const dt = clamp((now - (GAME.lastFrame || now)) / 1000, 0, .05); GAME.lastFrame = now; GAME.frame++;
    if (GAME.mode === 'racing') {
      GAME.accumulator += dt;
      const step = 1 / 90;
      while (GAME.accumulator >= step) { simulate(step); GAME.accumulator -= step; }
    } else if (GAME.mode === 'paused') { if (GAME.world) state.clock += dt; }
    else if (GAME.mode === 'menu') state.clock += dt;
    if (GAME.world) { try { GAME.world.render(state, dt); } catch (e) { if (!(GAME.fellBack)) { console.warn('[DUST RUSH] Switching to built-in renderer.', e); GAME.fellBack = true; try { GAME.world.dispose(); } catch (_) {} GAME.world = null; } } }
    if (!GAME.world) fallbackRender(dt);
    requestAnimationFrame(frame);
  }
  function resize() { if (GAME.world && GAME.world.resize) GAME.world.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 1.65)); if (!GAME.world) { const dpr = Math.min(devicePixelRatio || 1, 1.5); canvas.width = Math.max(1, Math.round(innerWidth * dpr)); canvas.height = Math.max(1, Math.round(innerHeight * dpr)); } }
  function keyChange(ev, down) {
    const k = ev.key.toLowerCase();
    const map = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'gas', w: 'gas', arrowdown: 'brake', s: 'brake', ' ': 'boost' };
    if (k in map) { ev.preventDefault(); input[map[k]] = down; if (down && map[k] === 'boost' && GAME.mode === 'racing' && !GAME.count && state.speed > 8) pressFeedback(10); }
    if (!down || ev.repeat) return;
    if ((k === 'escape' || k === 'p') && GAME.mode === 'racing') { pauseRace(); }
    else if ((k === 'escape' || k === 'p') && GAME.mode === 'paused') { resumeRace(); }
    else if ((k === 'enter' || k === ' ') && GAME.mode === 'paused') { resumeRace(); }
    else if (k === 'enter' && GAME.mode === 'menu') startRace();
    else if (k === 'r' && GAME.finished) startRace();
  }
  document.addEventListener('keydown', ev => keyChange(ev, true), { passive: false });
  document.addEventListener('keyup', ev => keyChange(ev, false), { passive: false });
  window.addEventListener('blur', replaceInputs);
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && GAME.mode === 'racing' && GAME.count <= 0) pauseRace(); replaceInputs(); GAME.lastFrame = performance.now(); });
  $('track-list').addEventListener('click', ev => {
    const btn = ev.target.closest('[data-track]'); if (!btn) return;
    GAME.track = tracks[Number(btn.dataset.track)] || tracks[0];
    for (const item of document.querySelectorAll('.track-option')) { const active = item === btn; item.classList.toggle('selected', active); item.setAttribute('aria-pressed', String(active)); }
    updateBest(); makeWorld();
    try { localStorage.setItem('dustrush_track_v1', String(GAME.track.id)); } catch (_) {}
  });
  $('start').addEventListener('click', startRace); $('retry').addEventListener('click', startRace); $('back').addEventListener('click', pauseRace); $('resume').addEventListener('click', resumeRace); $('to-menu').addEventListener('click', setMenu);
  document.querySelectorAll('.touch-button[data-control]').forEach(button => {
    const control = button.dataset.control;
    const down = ev => {
      if (GAME.mode !== 'racing' || GAME.finished) return;
      ev.preventDefault(); try { button.setPointerCapture(ev.pointerId); } catch (_) {}
      GAME.touchOwners.set(ev.pointerId, { button, control }); input[control] = true; button.classList.add('active');
      if (control === 'boost' && !GAME.count && state.speed > 8) pressFeedback(9);
    };
    const up = ev => {
      const own = GAME.touchOwners.get(ev.pointerId); if (!own || own.button !== button) return;
      GAME.touchOwners.delete(ev.pointerId); input[control] = [...GAME.touchOwners.values()].some(item => item.control === control); if (!input[control]) button.classList.remove('active');
    };
    button.addEventListener('pointerdown', down, { passive: false }); button.addEventListener('pointerup', up, { passive: false }); button.addEventListener('pointercancel', up, { passive: false }); button.addEventListener('lostpointercapture', up, { passive: false });
  });
  document.addEventListener('contextmenu', ev => { if (ev.target.closest('.touch-controls')) ev.preventDefault(); });
  function onWebGLContextLost(ev) { ev.preventDefault(); console.warn('[DUST RUSH] Graphics context lost; resetting renderer.'); }
  canvas.addEventListener('webglcontextlost', onWebGLContextLost);
  updateBest();
  try { const remembered = Number(localStorage.getItem('dustrush_track_v1')); if (remembered >= 0 && remembered < tracks.length) { GAME.track = tracks[remembered]; const selected = document.querySelector(`[data-track="${remembered}"]`); if (selected) { document.querySelectorAll('.track-option').forEach(item => { item.classList.toggle('selected', item === selected); item.setAttribute('aria-pressed', String(item === selected)); }); } updateBest(); } } catch (_) {}
  document.querySelectorAll('.track-option').forEach(el => el.addEventListener('mouseenter', () => { el.dataset.hovered = '1'; }, { passive: true }));
  makeWorld(); resize(); requestAnimationFrame(frame);
})();
