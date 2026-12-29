'use strict';
// ---------------- shooting ----------------
const raycaster = new THREE.Raycaster(); raycaster.far = 260;
const _origin = new THREE.Vector3(), _dir = new THREE.Vector3(), _muzzle = new THREE.Vector3(), _tmp = new THREE.Vector3();
function currentSpread(){
  const move = player.vel.length() > 1 ? .004 : 0;
  const air = player.grounded ? 0 : .009;
  return .0032 + move + air + bloom;
}
function tryShoot(){
  if (mode !== 'play' || reloading) return;
  if (ammo <= 0){
    if (!dryPlayed){ sfx.dry(); dryPlayed = true; }
    startReload(); return;
  }
  ammo--; stats.shots++; dryPlayed = false;
  nextFire = elapsed + CFG.fireRate;
  bloom = Math.min(.026, bloom + .0048);
  recoilOff += rand(.010, .017); wKick = .07; wRot = .06;
  flashT = .045; flash.material.rotation = rand(0,6.28); flash.scale.setScalar(rand(.16,.26));

  scene.updateMatrixWorld(true);
  camera.getWorldPosition(_origin);
  camera.getWorldDirection(_dir);
  const sp = currentSpread();
  _dir.x += rand(-sp, sp); _dir.y += rand(-sp, sp); _dir.z += rand(-sp, sp); _dir.normalize();
  muzzle.getWorldPosition(_muzzle);
  flashLight.position.copy(_muzzle);

  raycaster.set(_origin, _dir);
  const targets = worldSolids.slice();
  for (const n of npcs) if (!n.dead) targets.push(...n.hitMeshes);
  const hits = raycaster.intersectObjects(targets, false);
  let endPoint = _origin.clone().addScaledVector(_dir, 150);
  if (hits.length){
    const h = hits[0]; endPoint = h.point;
    const npc = h.object.userData.npc;
    if (npc && !npc.dead){
      stats.hits++;
      const part = h.object.userData.part;
      const dmg = CFG.dmg[part] || 20;
      npc.health -= dmg;
      // кровь
      for (let i=0;i<(part==='head'?16:10);i++){
        _tmp.copy(_dir).multiplyScalar(rand(1.5,3.4));
        _tmp.x += rand(-1.4,1.4); _tmp.y += rand(.2,1.8); _tmp.z += rand(-1.4,1.4);
        spawnParticle(bloodPool, 'b', h.point, _tmp, rand(.35,.6), 9, false);
      }
      showHitmarker(part === 'head');
      sfx.hit(part === 'head');
      if (npc.health <= 0){
        killNPC(npc, _dir, part === 'head');
      } else {
        npc.flinch(); npc.alert(player.pos, 8);
      }
      for (const n of npcs)
        if (!n.dead && n.root.position.distanceTo(player.pos) < 45) n.alert(player.pos, Math.max(n.fear, rand(5,8)));
    } else {
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0,1,0);
      addHole(h.point, n);
      for (let i=0;i<7;i++){
        _tmp.copy(n).multiplyScalar(rand(.8,2));
        _tmp.x += rand(-1,1); _tmp.y += rand(0,1.2); _tmp.z += rand(-1,1);
        spawnParticle(dustPool, 'd', h.point, _tmp, rand(.2,.4), 3, false);
      }
    }
  }
  fireTracer(_muzzle, endPoint);
  // гильза
  const right = new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
  const up = new THREE.Vector3(0,1,0);
  _tmp.copy(right).multiplyScalar(rand(1.8,2.6)).addScaledVector(up, rand(2,3)).addScaledVector(_dir, .4);
  const cas = spawnParticle(casings, 'c', _muzzle, _tmp, 6, 12, false);
  cas.stick = false;
  sfx.shot();
  // паника от звука выстрела
  for (const n of npcs)
    if (!n.dead && n.root.position.distanceTo(player.pos) < 45) n.alert(player.pos, Math.max(n.fear, rand(5,8)));
  updateAmmoHUD();
}
function killNPC(npc, dir, headshot){
  stats.kills++; if (headshot) stats.heads++;
  const pts = headshot ? 150 : 100;
  stats.score += pts;
  npc.die(dir, headshot);
  feed(`${npc.name} — ${headshot ? 'ХЕДШОТ' : 'ликвидирован'} +${pts}`, headshot);
  updateStatsHUD();
}
function startReload(){
  if (reloading || ammo === CFG.magSize) return;
  reloading = true; reloadT = CFG.reloadTime; reloadAnim = 0;
  sfx.reload(); $('#reload').textContent = 'ПЕРЕЗАРЯДКА…';
}
function finishReload(){
  reloading = false; ammo = CFG.magSize; $('#reload').textContent = '';
  updateAmmoHUD();
}

// ---------------- HUD ----------------
const hudCache = {};
function setText(sel, val){ if (hudCache[sel] !== val){ hudCache[sel] = val; $(sel).textContent = val; } }
function updateAmmoHUD(){
  setText('#mag', String(ammo));
  const el = $('#ammo');
  el.classList.toggle('low', ammo <= 5 && ammo > 0);
  el.classList.toggle('empty', ammo === 0);
}
function updateStatsHUD(){
  setText('#score', String(stats.score));
  setText('#kills', String(stats.kills));
  setText('#heads', String(stats.heads));
  setText('#acc', stats.shots ? Math.round(100*stats.hits/stats.shots) + '%' : '—');
}
function feed(text, head){
  const el = document.createElement('div');
  el.className = 'feed panel' + (head ? ' head' : '');
  el.textContent = text;
  const kf = $('#killfeed'); kf.prepend(el);
  while (kf.children.length > 5) kf.lastChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 550); }, 3600);
}
let hmTimer = null;
function showHitmarker(head){
  const hm = $('#hitmarker');
  hm.classList.remove('fade'); hm.classList.add('show'); hm.classList.toggle('head', head);
  clearTimeout(hmTimer);
  hmTimer = setTimeout(() => { hm.classList.remove('show'); hm.classList.add('fade'); }, 110);
}

// ---------------- input ----------------
const canvas = renderer.domElement;
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (e.code === 'KeyR' && mode === 'play') startReload();
  if (e.code === 'Escape' && fallbackLook){ mode === 'play' ? setPause() : (mode === 'pause' && resume()); }
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('mousemove', e => {
  if (mode !== 'play') return;
  const locked = document.pointerLockElement === canvas;
  if (!locked && !(fallbackLook && (e.buttons & 2))) return;
  const s = .0022 * CFG.sensMul;
  yaw -= e.movementX * s;
  pitch = clamp(pitch - e.movementY * s, -1.5, 1.5);
});
addEventListener('mousedown', e => {
  if (mode !== 'play') return;
  if (e.button === 0){ firing = true; dryPlayed = false; tryShoot(); }
});
addEventListener('mouseup', e => { if (e.button === 0) firing = false; });
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (!locked && mode === 'play' && !fallbackLook) setPause();
});
document.addEventListener('pointerlockerror', () => {
  fallbackLook = true; $('#fallbackNote').style.display = 'block';
});
function requestLock(){
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { fallbackLook = true; $('#fallbackNote').style.display = 'block'; }); }
  catch(e){ fallbackLook = true; $('#fallbackNote').style.display = 'block'; }
}
addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------- settings ----------------
function loadSettings(){
  try {
    const s = JSON.parse(localStorage.getItem('npcarena.settings') || '{}');
    if (s.sens !== undefined) CFG.sensMul = s.sens;
    if (s.vol !== undefined) CFG.volume = s.vol;
    if (s.shadows !== undefined) CFG.shadows = s.shadows;
  } catch(e){}
}
function saveSettings(){
  try { localStorage.setItem('npcarena.settings', JSON.stringify({ sens: CFG.sensMul, vol: CFG.volume, shadows: CFG.shadows })); } catch(e){}
}
function applySettings(){
  document.querySelectorAll('.set-sens').forEach(i => i.value = CFG.sensMul);
  document.querySelectorAll('.set-vol').forEach(i => i.value = CFG.volume);
  document.querySelectorAll('.set-shadows').forEach(i => i.checked = CFG.shadows);
  if (master) master.gain.value = CFG.volume;
  sun.castShadow = CFG.shadows;
  renderer.shadowMap.enabled = CFG.shadows;
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
}
document.querySelectorAll('.set-sens').forEach(i => i.addEventListener('input', () => { CFG.sensMul = +i.value; applySettings(); saveSettings(); }));
document.querySelectorAll('.set-vol').forEach(i => i.addEventListener('input', () => { CFG.volume = +i.value; applySettings(); saveSettings(); }));
document.querySelectorAll('.set-shadows').forEach(i => i.addEventListener('change', () => { CFG.shadows = i.checked; applySettings(); saveSettings(); }));
loadSettings();

// ---------------- game flow ----------------
function startGame(){
  initAudio();
  mode = 'play';
  document.body.className = 'mode-play';
  $('#menu').classList.add('hidden'); $('#pause').classList.add('hidden');
  player.pos.set(0, 0, 26); player.vel.set(0,0,0); player.vy = 0; yaw = 0; pitch = 0;
  requestLock();
}
function setPause(){
  mode = 'pause'; firing = false;
  $('#pause').classList.remove('hidden');
}
function resume(){
  mode = 'play'; $('#pause').classList.add('hidden');
  if (!fallbackLook) requestLock();
}
function resetGame(){
  for (const n of npcs.slice()) n.remove();
  respawnQueue.length = 0; npcSerial = 0;
  for (let i=0;i<CFG.population;i++) spawnNPC();
  Object.assign(stats, { score: 0, kills: 0, heads: 0, shots: 0, hits: 0, time: 0 });
  ammo = CFG.magSize; reloading = false; $('#reload').textContent = '';
  for (const p of [...bloodPool, ...dustPool, ...casings, ...tracers]){ p.life = 0; p.m.visible = false; }
  for (const h of holes){ h.life = 0; h.m.visible = false; }
  for (const b of bloodPools){ b.life = 0; b.m.visible = false; }
  $('#killfeed').innerHTML = '';
  player.pos.set(0, 0, 26); player.vel.set(0,0,0); player.vy = 0; yaw = 0; pitch = 0;
  updateAmmoHUD(); updateStatsHUD();
}
$('#btnPlay').addEventListener('click', startGame);
$('#btnResume').addEventListener('click', () => { initAudio(); resume(); });
$('#btnRestart').addEventListener('click', () => { resetGame(); resume(); });
