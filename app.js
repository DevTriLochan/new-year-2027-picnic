// Three.js is loaded lazily after the invitation is visible (see
// scheduleThreeScene below) so phones show content first, effects second.
let THREE = null;

const { gsap, ScrollTrigger } = window;
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* =========================================================
   1. Toast & Festive Audio Helper (Sound ON by Default)
   ========================================================= */
const toastEl = document.getElementById('toast');
let toastTimer = null;

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2500);
}

let soundEnabled = true;
let audioCtx = null;

function ensureAudio() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

function playSparkleChime(baseFreq = 587.33) {
  if (!soundEnabled || !audioCtx) return;
  const now = audioCtx.currentTime;
  const notes = [baseFreq, baseFreq * 1.25, baseFreq * 1.5];
  notes.forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.06);
    gain.gain.setValueAtTime(0.0001, now + idx * 0.06);
    gain.gain.exponentialRampToValueAtTime(0.045, now + idx * 0.06 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.55);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + idx * 0.06);
    osc.stop(now + idx * 0.06 + 0.6);
  });
}

function playFireworkPop() {
  if (!soundEnabled || !audioCtx) return;
  const now = audioCtx.currentTime;
  // Soft filtered noise burst
  const bufferSize = Math.floor(audioCtx.sampleRate * 0.25);
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.26));
  }
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(620 + Math.random() * 480, now);
  filter.Q.setValueAtTime(1.2, now);
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  source.start(now);
}


/* Rocket patakha: rising seeti (whoosh) -> dhamaka (boom) -> chadchadahat (crackle).
   Fully synthesized with WebAudio, so no audio file to download on phones. */
function noiseBuffer(seconds) {
  const bufferSize = Math.floor(audioCtx.sampleRate * seconds);
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function playRocketPatakha() {
  if (!soundEnabled || !audioCtx || audioCtx.state !== 'running') return false;
  const now = audioCtx.currentTime;
  const master = audioCtx.createGain();
  master.gain.value = 0.9;
  const comp = audioCtx.createDynamicsCompressor();
  master.connect(comp);
  comp.connect(audioCtx.destination);

  // 1) Seeti: rocket upar jaata hua — bandpass noise sweeping up
  const whoosh = audioCtx.createBufferSource();
  whoosh.buffer = noiseBuffer(1.1);
  const whooshFilter = audioCtx.createBiquadFilter();
  whooshFilter.type = 'bandpass';
  whooshFilter.Q.value = 6;
  whooshFilter.frequency.setValueAtTime(500, now);
  whooshFilter.frequency.exponentialRampToValueAtTime(3200, now + 0.95);
  const whooshGain = audioCtx.createGain();
  whooshGain.gain.setValueAtTime(0.0001, now);
  whooshGain.gain.exponentialRampToValueAtTime(0.16, now + 0.25);
  whooshGain.gain.exponentialRampToValueAtTime(0.05, now + 0.95);
  whooshGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
  whoosh.connect(whooshFilter); whooshFilter.connect(whooshGain); whooshGain.connect(master);
  whoosh.start(now); whoosh.stop(now + 1.1);

  // halki chadchadahat seeti ke saath
  for (let i = 0; i < 14; i++) {
    const t = now + 0.08 + Math.random() * 0.85;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer(0.03);
    const f = audioCtx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 2500;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.05 + Math.random() * 0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + 0.04);
  }

  // 2) Dhamaka: upar phatne ki awaaz — low noise burst + sub thump
  const boomAt = now + 1.0;
  const boom = audioCtx.createBufferSource();
  boom.buffer = noiseBuffer(0.7);
  const boomFilter = audioCtx.createBiquadFilter();
  boomFilter.type = 'lowpass';
  boomFilter.frequency.setValueAtTime(3500, boomAt);
  boomFilter.frequency.exponentialRampToValueAtTime(180, boomAt + 0.55);
  const boomGain = audioCtx.createGain();
  boomGain.gain.setValueAtTime(0.55, boomAt);
  boomGain.gain.exponentialRampToValueAtTime(0.0001, boomAt + 0.65);
  boom.connect(boomFilter); boomFilter.connect(boomGain); boomGain.connect(master);
  boom.start(boomAt); boom.stop(boomAt + 0.7);

  const thump = audioCtx.createOscillator();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(130, boomAt);
  thump.frequency.exponentialRampToValueAtTime(42, boomAt + 0.4);
  const thumpGain = audioCtx.createGain();
  thumpGain.gain.setValueAtTime(0.4, boomAt);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, boomAt + 0.45);
  thump.connect(thumpGain); thumpGain.connect(master);
  thump.start(boomAt); thump.stop(boomAt + 0.5);

  // 3) Chadchadahat: phatne ke baad girti chingaariyon ki awaaz
  for (let i = 0; i < 46; i++) {
    const t = boomAt + 0.05 + Math.random() * 1.5;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer(0.04);
    const f = audioCtx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800 + Math.random() * 3200;
    f.Q.value = 2.5;
    const g = audioCtx.createGain();
    const peak = 0.03 + Math.random() * 0.09 * Math.exp(-(t - boomAt) * 1.4);
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + 0.05);
  }
  return true;
}

/* Sound is ON by default. Browsers block audio before the first tap, so we
   try on load, and if blocked, the very first touch anywhere starts the
   rocket patakha automatically. */

/* Tap sparkle music + firecracker pops, with a visual sparkle burst */
let tapSoundTurn = 0;
function playTapSparkle() {
  if (!soundEnabled || !audioCtx || audioCtx.state !== 'running') return;
  const now = audioCtx.currentTime;
  const master = audioCtx.createGain();
  master.gain.value = 0.55;
  const lp = audioCtx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 5200;
  master.connect(lp); lp.connect(audioCtx.destination);
  function bell(freq, t, peak, dur, type) {
    [1, 2].forEach((mult, j) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq * mult;
      const p = j === 0 ? peak : peak * 0.25;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(p, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.05);
    });
  }
  const kind = tapSoundTurn++ % 5;
  if (kind === 0) {
    // soft sparkle ghanti, upar jaati dhun
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => bell(f, now + i * 0.09, 0.07, 0.85));
  } else if (kind === 1) {
    // wind chime, halki hawa jaisi
    [1568, 2093, 1760, 2637, 2093].forEach((f, i) => bell(f, now + i * 0.07 + Math.random() * 0.03, 0.045, 1.1));
  } else if (kind === 2) {
    // meethi marimba jaisi dhun
    [523.25, 659.25, 783.99].forEach((f, i) => bell(f, now + i * 0.11, 0.09, 0.5, 'triangle'));
  } else if (kind === 3) {
    // harp jaisi sargam
    [783.99, 987.77, 1174.66, 1567.98, 1975.53].forEach((f, i) => bell(f, now + i * 0.06, 0.05, 0.9));
  } else {
    // do meethi ghantiyan, sawaal-jawaab
    bell(1318.5, now, 0.07, 0.8);
    bell(1760, now + 0.16, 0.06, 0.95);
  }
}
function spawnTapSparkles(x, y) {
  for (let i = 0; i < 12; i++) {
    const el = document.createElement('span');
    el.className = 'tap-sparkle';
    el.textContent = ['✦', '✧', '★', '•'][i % 4];
    const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.4;
    const dist = 34 + Math.random() * 46;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
    el.style.setProperty('--dy', Math.sin(ang) * dist - 18 + 'px');
    el.style.fontSize = 10 + Math.random() * 12 + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 760);
  }
}
let lastTapSparkle = 0;
window.addEventListener('pointerdown', (e) => {
  if (e.target && e.target.closest && e.target.closest('#sound-toggle')) return;
  const t = Date.now();
  if (t - lastTapSparkle < 140) return;
  lastTapSparkle = t;
  spawnTapSparkles(e.clientX, e.clientY);
  if (soundEnabled) {
    ensureAudio();
    if (audioCtx) audioCtx.resume().then(() => playTapSparkle()).catch(() => {});
  }
}, { passive: true });

let rocketPlayed = false;
function tryRocketOnOpen() {
  if (rocketPlayed || !soundEnabled) return;
  ensureAudio();
  if (audioCtx && audioCtx.state === 'running') {
    rocketPlayed = playRocketPatakha();
  }
}
window.addEventListener('load', () => setTimeout(tryRocketOnOpen, 350));
['pointerdown', 'touchend', 'keydown'].forEach((evt) => {
  window.addEventListener(evt, (e) => {
    if (e.target && e.target.closest && e.target.closest('#sound-toggle')) return;
    if (!rocketPlayed && soundEnabled) {
      ensureAudio();
      if (audioCtx) {
        audioCtx.resume().then(() => { rocketPlayed = playRocketPatakha() || rocketPlayed; }).catch(() => {});
      }
    }
  }, { passive: true });
});

const soundToggleBtn = document.getElementById('sound-toggle');
const soundIconOff = document.getElementById('sound-icon-off');
const soundIconOn = document.getElementById('sound-icon-on');

if (soundToggleBtn) {
  soundToggleBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggleBtn.setAttribute('aria-pressed', String(soundEnabled));
    soundIconOff.toggleAttribute('hidden', soundEnabled);
    soundIconOn.toggleAttribute('hidden', !soundEnabled);
    if (soundEnabled) {
      ensureAudio();
      if (audioCtx) audioCtx.resume().then(() => playRocketPatakha()).catch(() => {});
      showToast('ध्वनि चालू हो गई ✨');
    } else {
      showToast('ध्वनि बंद हो गई');
    }
  });
}

/* =========================================================
   2. Three.js Festive WebGL Scene
      - Rotating 3D mandala rosettes (additive glow)
      - Orbiting golden filigree rings
      - Atmospheric color aura orbs (magenta / gold / cyan)
      - Rising sparkling stardust & bokeh
      - Tumbling 3D foil confetti ribbons
      - Dynamic radial firework burst system
   ========================================================= */
function createRadialTexture(innerHex, midHex, outerAlpha = 0) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.36, midHex);
  g.addColorStop(1, `rgba(0,0,0,${outerAlpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSparkTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,245,205,0.92)');
  g.addColorStop(0.65, 'rgba(255,200,120,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

const canvas = document.getElementById('scene-canvas');
let sceneAPI = {
  triggerBurstAtScreen: () => {},
  triggerRandomBurst: () => {},
  triggerGrandSalvo: () => {},
};

const scrollState = {
  progress: 0,
  camY: 0,
  camZ: 12,
  ringBoost: 0,
  auraShift: 0,
};

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

async function initThreeScene() {
  if (!canvas || THREE) return;
  // On data-saver / very slow connections, skip the heavy 3D layer entirely;
  // the mandala background artwork still keeps the page festive.
  const conn = navigator.connection;
  if (conn && (conn.saveData || /^(slow-)?2g$/.test(conn.effectiveType || ''))) return;
  try {
    THREE = await import('./vendor/three.min.js');
  } catch (err) {
    console.warn('Three.js failed to load, falling back to static mandala artwork:', err);
    return;
  }
  const isCompact = window.innerWidth < 640;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: !isCompact,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('WebGL unavailable, falling back to static mandala artwork:', err);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompact ? 1.25 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 0, scrollState.camZ);

  const sparkTex = createSparkTexture();

  // --- Atmospheric Luminous Aura Orbs ---
  const auraGroup = new THREE.Group();
  const auraDefs = [
    { pos: [-4.2, 4.8, -14], scale: 15, c1: 'rgba(225,52,162,0.42)', c2: 'rgba(130,22,120,0.12)' },
    { pos: [4.6, -4.4, -15], scale: 16, c1: 'rgba(24,206,238,0.34)', c2: 'rgba(12,92,122,0.10)' },
    { pos: [0.0, 1.5, -13], scale: 12, c1: 'rgba(255,198,86,0.28)', c2: 'rgba(210,98,32,0.08)' },
  ];
  const auraSprites = auraDefs.map((d) => {
    const mat = new THREE.SpriteMaterial({
      map: createRadialTexture(d.c1, d.c2, 0),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.72,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(d.pos[0], d.pos[1], d.pos[2]);
    sp.scale.set(d.scale, d.scale, 1);
    auraGroup.add(sp);
    return { sprite: sp, base: [...d.pos] };
  });
  scene.add(auraGroup);

  // --- 3D Layered Rotating Mandala Rosettes ---
  const mandalaGroup = new THREE.Group();
  scene.add(mandalaGroup);

  const texLoader = new THREE.TextureLoader();
  let mainRosette = null;
  let upperRosette = null;
  let lowerRosette = null;

  texLoader.load('./assets/rosette-mandala.jpg', (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = 256;
    maskCanvas.height = 256;
    const mCtx = maskCanvas.getContext('2d');
    const grad = mCtx.createRadialGradient(128, 128, 72, 128, 128, 124);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.75, '#e8e8e8');
    grad.addColorStop(1, '#000000');
    mCtx.fillStyle = grad;
    mCtx.fillRect(0, 0, 256, 256);
    const alphaMask = new THREE.CanvasTexture(maskCanvas);

    const makeRosette = (size, opacity, tintHex, x, y, z) => {
      const geo = new THREE.PlaneGeometry(size, size);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        alphaMap: alphaMask,
        color: new THREE.Color(tintHex),
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mandalaGroup.add(mesh);
      return mesh;
    };

    mainRosette = makeRosette(isCompact ? 11.2 : 13.8, 0.34, '#ffe1a6', 0, 0.8, -11.5);
    upperRosette = makeRosette(isCompact ? 7.8 : 9.4, 0.24, '#ff98db', -4.8, 6.2, -13.5);
    lowerRosette = makeRosette(isCompact ? 8.2 : 10.2, 0.26, '#7be8ff', 4.9, -6.0, -13.2);
  });

  // --- Delicate Orbiting 3D Golden Rings ---
  const ringGroup = new THREE.Group();
  ringGroup.position.set(0, 0.7, -9.2);
  scene.add(ringGroup);

  const ringGeo1 = new THREE.TorusGeometry(isCompact ? 3.55 : 4.2, 0.022, 8, 96);
  const ringMat1 = new THREE.MeshBasicMaterial({
    color: 0xffd56b,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
  ring1.rotation.set(0.32, 0.14, 0);
  ringGroup.add(ring1);

  const ringGeo2 = new THREE.TorusGeometry(isCompact ? 4.35 : 5.1, 0.015, 8, 96);
  const ringMat2 = new THREE.MeshBasicMaterial({
    color: 0xff5eb8,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
  ring2.rotation.set(-0.46, 0.28, 0.2);
  ringGroup.add(ring2);

  // --- Sparkling Stardust & Bokeh Field ---
  const starCount = isCompact ? 180 : 420;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSpeeds = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);
  const palette = [
    new THREE.Color('#ffe89c'),
    new THREE.Color('#ffb347'),
    new THREE.Color('#ff69b4'),
    new THREE.Color('#39e5ff'),
    new THREE.Color('#fff5e6'),
  ];

  for (let i = 0; i < starCount; i++) {
    const i3 = i * 3;
    starPositions[i3] = (Math.random() - 0.5) * 20;
    starPositions[i3 + 1] = (Math.random() - 0.5) * 28;
    starPositions[i3 + 2] = -Math.random() * 18 + 3;
    const col = palette[i % palette.length];
    starColors[i3] = col.r;
    starColors[i3 + 1] = col.g;
    starColors[i3 + 2] = col.b;
    starSpeeds[i] = 0.004 + Math.random() * 0.014;
    starPhases[i] = Math.random() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

  const starMat = new THREE.PointsMaterial({
    size: isCompact ? 0.34 : 0.38,
    map: sparkTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starField = new THREE.Points(starGeo, starMat);
  scene.add(starField);

  // --- 3D Tumbling Confetti Ribbons ---
  const confettiCount = isCompact ? 30 : 68;
  const confettiGeo = new THREE.PlaneGeometry(0.18, 0.09);
  const confettiColors = ['#ffd966', '#ff54a7', '#2be2ff', '#ff9b42', '#e8a2ff', '#fff0b3'];
  const confettiItems = [];
  const confettiGroup = new THREE.Group();
  scene.add(confettiGroup);

  for (let i = 0; i < confettiCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: confettiColors[i % confettiColors.length],
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(confettiGeo, mat);
    mesh.position.set(
      (Math.random() - 0.5) * 16,
      (Math.random() - 0.5) * 20,
      -2 - Math.random() * 10
    );
    mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    confettiGroup.add(mesh);
    confettiItems.push({
      mesh,
      fall: 0.012 + Math.random() * 0.022,
      swayAmp: 0.008 + Math.random() * 0.012,
      swayFreq: 0.5 + Math.random() * 1.1,
      rotX: (Math.random() - 0.5) * 0.055,
      rotY: (Math.random() - 0.5) * 0.06,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // --- Live Radial Firework Bursts ---
  const bursts = [];
  const burstPalettes = [
    ['#fff6c8', '#ffd257', '#ff8c2e'],
    ['#ffd1f1', '#ff47a3', '#a64dff'],
    ['#ccfaff', '#2ee6ff', '#ffd56b'],
    ['#ffe0a3', '#ff5c7c', '#fff4d1'],
  ];

  function spawnFirework(x, y, z = -3.5, count = 46, power = 1) {
    const colors = burstPalettes[Math.floor(Math.random() * burstPalettes.length)];
    const positions = new Float32Array(count * 3);
    const colArr = new Float32Array(count * 3);
    const velocities = [];

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;
      const col = new THREE.Color(colors[i % colors.length]);
      colArr[i3] = col.r;
      colArr[i3 + 1] = col.g;
      colArr[i3 + 2] = col.b;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = (0.045 + Math.random() * 0.09) * power;
      velocities.push({
        vx: Math.sin(phi) * Math.cos(theta) * speed,
        vy: Math.sin(phi) * Math.sin(theta) * speed,
        vz: Math.cos(phi) * speed * 0.45,
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.34,
      map: sparkTex,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    bursts.push({
      pts,
      geo,
      mat,
      velocities,
      life: 1.0,
      decay: 0.011 + Math.random() * 0.006,
    });
    playFireworkPop();
  }

  function triggerRandomBurst() {
    const x = (Math.random() - 0.5) * 7.6;
    const y = (Math.random() - 0.25) * 7.8 + camera.position.y * 0.4;
    spawnFirework(x, y, -3.5 - Math.random() * 4, isCompact ? 38 : 52, 0.95 + Math.random() * 0.25);
  }

  function triggerBurstAtScreen(clientX, clientY) {
    const nx = (clientX / window.innerWidth) * 2 - 1;
    const ny = -(clientY / window.innerHeight) * 2 + 1;
    const vec = new THREE.Vector3(nx, ny, 0.5).unproject(camera);
    const dir = vec.sub(camera.position).normalize();
    const dist = 12;
    const pos = camera.position.clone().add(dir.multiplyScalar(dist));
    spawnFirework(pos.x, pos.y, pos.z, 34, 0.85);
  }

  function triggerGrandSalvo() {
    const positions = [
      [-2.2, 3.2, 1.05],
      [2.1, 2.5, 1.1],
      [0.0, 4.1, 1.25],
      [-1.4, 0.8, 0.95],
      [1.6, 0.6, 1.0],
    ];
    positions.forEach(([px, py, pw], idx) => {
      setTimeout(() => {
        spawnFirework(px, py + camera.position.y * 0.45, -4, isCompact ? 42 : 56, pw);
        if (idx === 0) playSparkleChime(659.25);
      }, idx * 240);
    });
  }

  sceneAPI = { triggerBurstAtScreen, triggerRandomBurst, triggerGrandSalvo };

  // Pointer & Mobile Touch Parallax
  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    },
    { passive: true }
  );

  // Subtle ambient tap fireworks anywhere on page
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.target.closest('button, a, input, [role="dialog"]')) return;
      triggerBurstAtScreen(e.clientX, e.clientY);
    },
    { passive: true }
  );

  // Handle Resize
  function handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 640 ? 1.25 : 2));
  }
  window.addEventListener('resize', handleResize);

  // Kick off opening festive firework bursts
  if (!prefersReducedMotion) {
    setTimeout(() => spawnFirework(-2.4, 3.6, -5, 44, 1.05), 350);
    setTimeout(() => spawnFirework(2.3, 3.0, -4.5, 46, 1.08), 850);
    setTimeout(() => spawnFirework(0.1, 4.4, -5.5, 50, 1.15), 1450);
  }

  // Render Loop
  let elapsed = 0;
  let lastTime = performance.now();
  let autoFireTimer = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    // Smooth pointer lerp
    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;

    // Scroll + Pointer Camera Choreography
    const targetCamX = pointer.x * 0.65;
    const targetCamY = scrollState.camY - pointer.y * 0.4;
    camera.position.x += (targetCamX - camera.position.x) * 0.06;
    camera.position.y += (targetCamY - camera.position.y) * 0.06;
    camera.position.z += (scrollState.camZ - camera.position.z) * 0.06;
    camera.lookAt(0, scrollState.camY * 0.45, -9);

    // Rotate Layered Mandalas
    const speedFactor = prefersReducedMotion ? 0 : 1 + scrollState.ringBoost;
    if (mainRosette) {
      mainRosette.rotation.z += dt * 0.055 * speedFactor;
      const pulse = 1 + Math.sin(elapsed * 0.7) * 0.03;
      const scrollScale = 1 + scrollState.progress * 0.28;
      mainRosette.scale.set(pulse * scrollScale, pulse * scrollScale, 1);
      mainRosette.material.opacity = 0.24 + (1 - scrollState.progress * 0.4) * 0.14;
    }
    if (upperRosette) {
      upperRosette.rotation.z -= dt * 0.07 * speedFactor;
      upperRosette.position.y = 6.2 - scrollState.progress * 1.8;
    }
    if (lowerRosette) {
      lowerRosette.rotation.z += dt * 0.065 * speedFactor;
      lowerRosette.position.y = -6.0 + scrollState.progress * 1.9;
    }

    // Orbiting Golden Rings
    if (!prefersReducedMotion) {
      ring1.rotation.z += dt * 0.18 * speedFactor;
      ring1.rotation.x = 0.32 + Math.sin(elapsed * 0.4) * 0.12 + scrollState.progress * 0.5;
      ring2.rotation.z -= dt * 0.14 * speedFactor;
      ring2.rotation.y = 0.28 + Math.cos(elapsed * 0.35) * 0.15;
    }

    // Gently breathe aura orbs
    auraSprites.forEach((item, idx) => {
      item.sprite.position.x = item.base[0] + Math.sin(elapsed * 0.28 + idx * 2) * 0.7;
      item.sprite.position.y =
        item.base[1] + Math.cos(elapsed * 0.22 + idx) * 0.6 + scrollState.auraShift * (idx === 1 ? 2.2 : -1.4);
    });

    // Update Stardust rising & twinkling
    if (!prefersReducedMotion) {
      const posAttr = starGeo.getAttribute('position');
      for (let i = 0; i < starCount; i++) {
        const i3 = i * 3;
        posAttr.array[i3 + 1] += starSpeeds[i] * (1 + scrollState.ringBoost * 0.6);
        posAttr.array[i3] += Math.sin(elapsed * 0.6 + starPhases[i]) * 0.004;
        if (posAttr.array[i3 + 1] > 14) {
          posAttr.array[i3 + 1] = -14;
          posAttr.array[i3] = (Math.random() - 0.5) * 20;
        }
      }
      posAttr.needsUpdate = true;
      starField.rotation.y = pointer.x * 0.08 + scrollState.progress * 0.35;
    }

    // Update Tumbling Confetti
    if (!prefersReducedMotion) {
      for (const item of confettiItems) {
        item.mesh.position.y -= item.fall * (1 + scrollState.ringBoost * 0.5);
        item.mesh.position.x += Math.sin(elapsed * item.swayFreq + item.phase) * item.swayAmp;
        item.mesh.rotation.x += item.rotX;
        item.mesh.rotation.y += item.rotY;
        if (item.mesh.position.y < -11) {
          item.mesh.position.y = 11;
          item.mesh.position.x = (Math.random() - 0.5) * 16;
        }
      }
    }

    // Periodic ambient fireworks
    if (!prefersReducedMotion) {
      autoFireTimer += dt;
      if (autoFireTimer > 3.1) {
        autoFireTimer = 0;
        triggerRandomBurst();
      }
    }

    // Update active Firework Bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= b.decay;
      if (b.life <= 0) {
        scene.remove(b.pts);
        b.geo.dispose();
        b.mat.dispose();
        bursts.splice(i, 1);
        continue;
      }
      const arr = b.geo.getAttribute('position').array;
      for (let j = 0; j < b.velocities.length; j++) {
        const v = b.velocities[j];
        const j3 = j * 3;
        arr[j3] += v.vx;
        arr[j3 + 1] += v.vy;
        arr[j3 + 2] += v.vz;
        v.vx *= 0.968;
        v.vy *= 0.968;
        v.vy -= 0.0014; // soft gravity
        v.vz *= 0.968;
      }
      b.geo.getAttribute('position').needsUpdate = true;
      b.mat.opacity = Math.max(0, b.life * b.life);
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}

// Start the 3D layer only after the page has loaded and the phone is idle,
// so the invitation text, menu and payment buttons appear first.
function scheduleThreeScene() {
  const start = () => {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(() => initThreeScene(), { timeout: 1500 });
    } else {
      setTimeout(initThreeScene, 600);
    }
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
scheduleThreeScene();

/* =========================================================
   3. GSAP + ScrollTrigger Choreography
   ========================================================= */
function initGSAP() {
  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  // Sticky top bar scroll state
  const topbar = document.getElementById('topbar');
  ScrollTrigger.create({
    start: 'top -40',
    onEnter: () => topbar?.classList.add('is-scrolled'),
    onLeaveBack: () => topbar?.classList.remove('is-scrolled'),
  });

  // Scroll Progress Bar
  gsap.to('#scroll-progress-bar', {
    scaleX: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.25,
    },
  });

  if (prefersReducedMotion) return;

  // Hero Opening Timeline
  const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  heroTl
    .from('#hero-badge', { y: -22, opacity: 0, scale: 0.92, duration: 0.72 })
    .from('.hero__script', { y: 24, opacity: 0, scale: 0.94, duration: 0.76 }, '-=0.38')
    .from('.hero__year', { y: 34, opacity: 0, scale: 0.82, duration: 0.92, ease: 'back.out(1.45)' }, '-=0.48')
    .from('#hero-tagline', { y: 18, opacity: 0, duration: 0.62 }, '-=0.4')
    .from('#hero-ornament', { scaleX: 0.4, opacity: 0, duration: 0.56 }, '-=0.35')
    .from('#hero-venue-pill', { y: 16, opacity: 0, scale: 0.92, duration: 0.56 }, '-=0.32')
    .from('#hero-hint-tap, .hero__scroll-wrap', { y: 16, opacity: 0, duration: 0.54, stagger: 0.1 }, '-=0.3');

  // Subtle Hero exit parallax on scroll
  gsap.to('.hero__inner', {
    y: -52,
    opacity: 0.35,
    scale: 0.95,
    ease: 'none',
    scrollTrigger: {
      trigger: '#hero',
      start: 'top top',
      end: 'bottom top',
      scrub: 0.6,
    },
  });

  // Global Background Artwork Subtle Parallax
  gsap.to('.bg-artwork', {
    scale: 1.14,
    yPercent: -4,
    ease: 'none',
    scrollTrigger: {
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.5,
    },
  });

  // Sync Scroll Progress -> Three.js Camera & Ring Energy
  ScrollTrigger.create({
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.5,
    onUpdate: (self) => {
      scrollState.progress = self.progress;
      scrollState.camY = -self.progress * 3.1;
      scrollState.camZ = 12 - Math.sin(self.progress * Math.PI) * 2.1;
      scrollState.auraShift = self.progress * 1.6;
      const vel = Math.min(Math.abs(self.getVelocity()) / 1200, 3.2);
      scrollState.ringBoost = vel;
    },
  });

  // Section 2: Message Card + Shayari Line-by-Line Reveal
  gsap.from('#message .message-card', {
    y: 44,
    opacity: 0,
    rotateX: 8,
    transformPerspective: 900,
    duration: 0.85,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: '#message',
      start: 'top 84%',
      once: true,
    },
  });

  gsap.from('#message .shayari__line', {
    y: 18,
    opacity: 0,
    stagger: 0.14,
    duration: 0.62,
    ease: 'power2.out',
    scrollTrigger: {
      trigger: '#message .shayari',
      start: 'top 82%',
      once: true,
    },
  });

  // Section 2.5: Picnic Spot & Mauj-Masti Reveal
  gsap.from('#venue .venue-card', {
    y: 44,
    opacity: 0,
    scale: 0.96,
    duration: 0.85,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: '#venue',
      start: 'top 84%',
      once: true,
    },
  });

  gsap.from('#venue .masti-tile', {
    y: 18,
    opacity: 0,
    scale: 0.92,
    stagger: 0.09,
    duration: 0.55,
    ease: 'back.out(1.25)',
    scrollTrigger: {
      trigger: '#venue .masti-grid',
      start: 'top 86%',
      once: true,
    },
  });

  // Section 3.5: Hamare Log Photo Cards Reveal
  gsap.from('#people .people-card', {
    y: 44,
    opacity: 0,
    scale: 0.96,
    duration: 0.85,
    ease: 'power3.out',
    scrollTrigger: { trigger: '#people', start: 'top 84%', once: true },
  });

  gsap.from('#people .person-card, #people .people-hero', {
    y: 22,
    opacity: 0,
    scale: 0.94,
    stagger: 0.1,
    duration: 0.6,
    ease: 'back.out(1.25)',
    scrollTrigger: { trigger: '#people .people-grid', start: 'top 88%', once: true },
  });

  // Section 3: Picnic Menu Card + Dish Stagger
  gsap.from('#menu .menu-card', {
    y: 46,
    opacity: 0,
    scale: 0.96,
    duration: 0.85,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: '#menu',
      start: 'top 84%',
      once: true,
    },
  });

  gsap.from('#menu .dish-item', {
    y: 18,
    opacity: 0,
    stagger: 0.085,
    duration: 0.58,
    ease: 'power2.out',
    scrollTrigger: {
      trigger: '#dish-list-nonveg',
      start: 'top 84%',
      once: true,
    },
  });

  gsap.from('#veg-divider', {
    scaleX: 0.65,
    opacity: 0,
    duration: 0.52,
    ease: 'power2.out',
    scrollTrigger: {
      trigger: '#veg-divider',
      start: 'top 88%',
      once: true,
    },
  });

  // Section 4: QR Card 3D Lift & Glow Arrival
  gsap.from('.pay-intro', {
    y: 26,
    opacity: 0,
    duration: 0.68,
    ease: 'power2.out',
    scrollTrigger: {
      trigger: '#sahyog',
      start: 'top 84%',
      once: true,
    },
  });

  gsap.from('#qr-tilt-card', {
    y: 52,
    opacity: 0,
    rotateX: 12,
    scale: 0.91,
    transformPerspective: 1000,
    duration: 0.92,
    ease: 'back.out(1.2)',
    scrollTrigger: {
      trigger: '#qr-tilt-card',
      start: 'top 86%',
      once: true,
    },
  });

  gsap.from('.sahyog-bottom-banner', {
    y: 22,
    opacity: 0,
    duration: 0.62,
    ease: 'power2.out',
    scrollTrigger: {
      trigger: '.sahyog-bottom-banner',
      start: 'top 92%',
      once: true,
    },
  });

  // Section 5: Finale Card + Auto Grand Firework Salvo
  let finaleFired = false;
  gsap.from('#wishes .finale-card', {
    y: 36,
    opacity: 0,
    scale: 0.94,
    duration: 0.8,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: '#wishes',
      start: 'top 88%',
      once: true,
      onEnter: () => {
        if (!finaleFired) {
          finaleFired = true;
          sceneAPI.triggerGrandSalvo();
        }
      },
    },
  });
}

initGSAP();

/* =========================================================
   4. Interactive Menu Filters & Dish Sparkle Toast
   ========================================================= */
const filterButtons = document.querySelectorAll('.filter-chip');
const dishItems = document.querySelectorAll('.dish-item');
const vegDivider = document.getElementById('veg-divider');

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const filter = btn.dataset.filter;
    filterButtons.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });

    const shown = [];
    dishItems.forEach((item) => {
      const match = filter === 'all' || item.dataset.category === filter;
      item.classList.toggle('is-hidden', !match);
      if (match) shown.push(item);
    });

    if (vegDivider) {
      vegDivider.classList.toggle('is-hidden', filter !== 'all');
    }

    if (gsap && !prefersReducedMotion && shown.length) {
      gsap.fromTo(
        shown,
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, stagger: 0.055, duration: 0.34, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }

    ScrollTrigger?.refresh();
  });
});

dishItems.forEach((item) => {
  const triggerDishFeedback = (ev) => {
    const name = item.querySelector('.dish-name')?.textContent?.trim() || 'स्वादिष्ट पकवान';
    showToast(`${name} — दावत में ज़रूर चखें! 😋`);
    const rect = item.getBoundingClientRect();
    const cx = ev?.clientX || rect.left + rect.width / 2;
    const cy = ev?.clientY || rect.top + rect.height / 2;
    sceneAPI.triggerBurstAtScreen(cx, cy);
    playSparkleChime(659.25);
  };
  item.addEventListener('click', triggerDishFeedback);
  item.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerDishFeedback(null);
    }
  });
});

/* =========================================================
   5. UPI Copy, Modal Lightbox, Fireworks CTA & Share
   ========================================================= */
const UPI_ID = 'triboi@ibl';

async function copyUpiId() {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(UPI_ID);
    } else {
      const ta = document.createElement('textarea');
      ta.value = UPI_ID;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(`UPI ID कॉपी हो गया: ${UPI_ID} ✅`);
    playSparkleChime(783.99);
  } catch {
    showToast(`UPI ID: ${UPI_ID}`);
  }
}

document.getElementById('copy-upi-btn')?.addEventListener('click', copyUpiId);
document.getElementById('modal-copy-btn')?.addEventListener('click', copyUpiId);

// Fullscreen QR Lightbox
const qrModal = document.getElementById('qr-modal');
const openQrBtn = document.getElementById('open-qr-modal');
const closeQrBtn = document.getElementById('close-qr-modal');
let lastFocusedBeforeModal = null;

function openModal() {
  if (!qrModal) return;
  lastFocusedBeforeModal = document.activeElement;
  qrModal.hidden = false;
  document.body.style.overflow = 'hidden';
  closeQrBtn?.focus();
}

function closeModal() {
  if (!qrModal) return;
  qrModal.hidden = true;
  document.body.style.overflow = '';
  if (lastFocusedBeforeModal instanceof HTMLElement) {
    lastFocusedBeforeModal.focus();
  }
}

openQrBtn?.addEventListener('click', openModal);
closeQrBtn?.addEventListener('click', closeModal);
qrModal?.querySelector('[data-close-modal]')?.addEventListener('click', closeModal);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (qrModal && !qrModal.hidden) closeModal();
    if (thanksModal && !thanksModal.hidden) closeThanksModal();
  }
});

// ===== ₹300 / ₹400 / ₹500 UPI Payment Selector & Dhanywaad Flow =====
const VENUE_NAME = 'Aam Bagwani, Argamo';
const PENDING_PAY_KEY = 'picnic2027_pending_pay';
const CONFIRMED_PAY_KEY = 'picnic2027_paid_amount';

let selectedAmount = 500;
const amountChips = document.querySelectorAll('.amount-chip');
const upiPayLink = document.getElementById('upi-pay-link');
const upiPayLabel = document.getElementById('upi-pay-label');
const confirmPaidBtn = document.getElementById('confirm-paid-btn');
const confirmPaidLabel = document.getElementById('confirm-paid-label');
const paidBadge = document.getElementById('paid-confirmed-badge');
const paidBadgeText = document.getElementById('paid-confirmed-text');
const reopenThanksBtn = document.getElementById('reopen-thanks-btn');

const thanksModal = document.getElementById('thanks-modal');
const thanksAmountText = document.getElementById('thanks-amount-text');
const thanksStatusNote = document.getElementById('thanks-status-note');
const closeThanksBtn = document.getElementById('close-thanks-modal');
const thanksDoneBtn = document.getElementById('thanks-done-btn');
const guestNameInput = document.getElementById('guest-name-input');
const thanksWaBtn = document.getElementById('thanks-wa-btn');
let lastFocusedBeforeThanks = null;

function buildUpiUrl(amount) {
  return `upi://pay?pa=${UPI_ID}&pn=TRILOCHAN%20CHOUDHARY&am=${Number(amount).toFixed(2)}&cu=INR&tn=Sahyog`;
}

function updateWhatsAppConfirmLink(amount) {
  if (!thanksWaBtn) return;
  const guestName = guestNameInput?.value?.trim() || '';
  const namePart = guestName ? `\nनाम: ${guestName}` : '';
  const msg =
    `नमस्ते ट्रिलोचन भाई! 🙏\n` +
    `मैंने नव वर्ष 2027 पिकनिक (${VENUE_NAME}) के लिए ₹${amount} का सहयोग कर दिया है।${namePart}\n` +
    `मिलते हैं भरपूर मौज-मस्ती के साथ! 🎉✨`;
  thanksWaBtn.href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

function updateSelectedAmount(amount) {
  selectedAmount = Number(amount) || 500;
  amountChips.forEach((chip) => {
    const active = Number(chip.dataset.amount) === selectedAmount;
    chip.classList.toggle('is-selected', active);
    chip.setAttribute('aria-checked', String(active));
  });
  if (upiPayLink) upiPayLink.href = buildUpiUrl(selectedAmount);
  if (upiPayLabel) upiPayLabel.textContent = `₹${selectedAmount} सहयोग भेजें (UPI)`;
  if (confirmPaidLabel) confirmPaidLabel.textContent = `मैंने ₹${selectedAmount} सहयोग कर दिया! 🙏`;
}


const amountPlusBtn = document.getElementById('amt-plus-btn');
const amt500Chip = document.getElementById('amt-500');
if (amountPlusBtn) {
  amountPlusBtn.addEventListener('click', () => {
    const next = Math.min(selectedAmount + 100, 10000);
    if (amt500Chip) {
      amt500Chip.dataset.amount = String(next);
      const val = amt500Chip.querySelector('.amount-chip__val');
      if (val) val.textContent = '₹' + next;
    }
    updateSelectedAmount(next);
    playSparkleChime(880);
    showToast('राशि बढ़कर ₹' + next + ' हो गई ✨');
  });
}

function showConfirmedBadge(amount) {
  if (!paidBadge || !paidBadgeText) return;
  paidBadgeText.textContent = `🙏 धन्यवाद! ₹${amount} के सहयोग के लिए दिल से शुक्रिया`;
  paidBadge.hidden = false;
  ScrollTrigger?.refresh();
}

function openThanksModal(amount, fromReturn = false) {
  if (!thanksModal) return;
  const amt = Number(amount) || selectedAmount;
  lastFocusedBeforeThanks = document.activeElement;
  if (thanksAmountText) {
    thanksAmountText.textContent = `आपके ₹${amt} के प्यार भरे सहयोग के लिए शुक्रिया!`;
  }
  if (thanksStatusNote) {
    thanksStatusNote.textContent = fromReturn
      ? 'UPI ऐप से वापस लौटने पर स्वागत है! अगर पेमेंट अभी पूरा नहीं हुआ हो, तो इसे बंद करके दोबारा कोशिश कर सकते हैं।'
      : 'आपके साथ और स्नेह से यह पिकनिक और भी यादगार बनेगी।';
  }
  updateWhatsAppConfirmLink(amt);
  thanksModal.hidden = false;
  document.body.style.overflow = 'hidden';
  ensureAudio();
  playSparkleChime(783.99);
  sceneAPI.triggerGrandSalvo();
  showConfirmedBadge(amt);
  try {
    localStorage.setItem(CONFIRMED_PAY_KEY, String(amt));
  } catch {}
  closeThanksBtn?.focus();
}

function closeThanksModal() {
  if (!thanksModal) return;
  thanksModal.hidden = true;
  document.body.style.overflow = '';
  if (lastFocusedBeforeThanks instanceof HTMLElement) {
    lastFocusedBeforeThanks.focus();
  }
}

// Wire amount chips
amountChips.forEach((chip) => {
  chip.addEventListener('click', (ev) => {
    const amt = Number(chip.dataset.amount);
    updateSelectedAmount(amt);
    const rect = chip.getBoundingClientRect();
    sceneAPI.triggerBurstAtScreen(ev.clientX || rect.left + rect.width / 2, ev.clientY || rect.top + rect.height / 2);
    playSparkleChime(587.33 + amt * 0.25);
  });
});

// Track pending payment when opening UPI deep link
upiPayLink?.addEventListener('click', () => {
  try {
    sessionStorage.setItem(
      PENDING_PAY_KEY,
      JSON.stringify({ amount: selectedAmount, startedAt: Date.now() })
    );
  } catch {}
  showToast(`UPI ऐप खुल रहा है — ₹${selectedAmount} सहयोग ✨`);
});

// Automatically greet with Dhanywaad modal when returning from UPI app
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  let pendingRaw = null;
  try {
    pendingRaw = sessionStorage.getItem(PENDING_PAY_KEY);
  } catch {}
  if (!pendingRaw) return;
  try {
    const pending = JSON.parse(pendingRaw);
    const elapsed = Date.now() - Number(pending?.startedAt || 0);
    if (elapsed >= 1500 && elapsed < 1000 * 60 * 30) {
      sessionStorage.removeItem(PENDING_PAY_KEY);
      openThanksModal(pending.amount || selectedAmount, true);
    }
  } catch {
    sessionStorage.removeItem(PENDING_PAY_KEY);
  }
});

// Direct manual "मैंने सहयोग कर दिया!" trigger
confirmPaidBtn?.addEventListener('click', () => {
  try {
    sessionStorage.removeItem(PENDING_PAY_KEY);
  } catch {}
  openThanksModal(selectedAmount, false);
});

reopenThanksBtn?.addEventListener('click', () => {
  const saved = (() => {
    try {
      return Number(localStorage.getItem(CONFIRMED_PAY_KEY)) || selectedAmount;
    } catch {
      return selectedAmount;
    }
  })();
  openThanksModal(saved, false);
});

guestNameInput?.addEventListener('input', () => {
  const amt = (() => {
    try {
      return Number(localStorage.getItem(CONFIRMED_PAY_KEY)) || selectedAmount;
    } catch {
      return selectedAmount;
    }
  })();
  updateWhatsAppConfirmLink(amt);
});

closeThanksBtn?.addEventListener('click', closeThanksModal);
thanksDoneBtn?.addEventListener('click', closeThanksModal);
thanksModal?.querySelector('[data-close-thanks]')?.addEventListener('click', closeThanksModal);

// Restore prior confirmed badge on reload (does not auto-pop modal)
try {
  const priorPaid = Number(localStorage.getItem(CONFIRMED_PAY_KEY));
  if (priorPaid) showConfirmedBadge(priorPaid);
} catch {}

// Ensure default ₹500 href is synchronized
updateSelectedAmount(500);

// Firework Celebration Button
document.getElementById('celebrate-btn')?.addEventListener('click', () => {
  ensureAudio();
  if (audioCtx) audioCtx.resume().then(() => playRocketPatakha()).catch(() => {});
  sceneAPI.triggerGrandSalvo();
  showToast('नव वर्ष 2027 की हार्दिक शुभकामनाएँ! 🎆✨');
});

// Share Invitation Button
const SHARE_TEXT =
  '✨ नव वर्ष 2027 • पिकनिक एवं पार्टी आमंत्रण ✨\n' +
  '🎉 नया साल, नई खुशियाँ और अपनों का साथ!\n' +
  `📍 स्थान: ${VENUE_NAME}\n` +
  '📅 तारीख: शुक्रवार, 1 जनवरी 2027\n' +
  '🗺️ Map: https://maps.app.goo.gl/fYbjpvDkTMbusFRw7?g_st=ac\n\n' +
  'लज़ीज़ दावत: Dumdaar Chicken Biryani, Chicken Chilli, Chicken Momos, Seekh Kabab, Veg Biryani & Veg Momos!\n' +
  '🎶 भरपूर मौज-मस्ती, संगीत और यादगार पल!\n' +
  'UPI सहयोग (₹300 / ₹400 / ₹500): triboi@ibl (TRILOCHAN CHOUDHARY)\n' +
  'आइएगा ज़रूर! 💖';

document.getElementById('share-btn')?.addEventListener('click', async () => {
  if (navigator.share) {
    try {
      await navigator.share({
        title: 'नव वर्ष 2027 • पिकनिक एवं पार्टी आमंत्रण',
        text: SHARE_TEXT,
        url: window.location.href,
      });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${SHARE_TEXT}\n${window.location.href}`);
    showToast('आमंत्रण संदेश कॉपी हो गया! WhatsApp पर शेयर करें 📤');
  } catch {
    showToast('लिंक शेयर करने के लिए ब्राउज़र मेनू खोलें');
  }
});
