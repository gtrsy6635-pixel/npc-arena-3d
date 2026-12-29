'use strict';
// ---------------- NPC ----------------
const G = {
  head: new THREE.BoxGeometry(.22,.26,.22), hair: new THREE.BoxGeometry(.235,.09,.235),
  torso: new THREE.BoxGeometry(.36,.56,.2), arm: new THREE.BoxGeometry(.09,.55,.09),
  leg: new THREE.BoxGeometry(.12,.9,.14), shoe: new THREE.BoxGeometry(.13,.08,.22),
  eye: new THREE.BoxGeometry(.035,.05,.02),
};
const SHIRTS = [0xb0413e,0x3e6bb0,0x4a7d4a,0x8a6d3b,0x6b4a8a,0x3a3f45,0xb0763e,0x5a8a8a,0x7d3e5a,0x556b2f];
const PANTS = [0x2b2f38,0x3a352c,0x26303a,0x33302e,0x2a2622];
const SKINS = [0xe8b89a,0xd9a077,0xb97a56,0x8a5a3a,0xf0c8a8];
const HAIRS = [0x2a2118,0x4a3520,0x1a1a1a,0x6b6b6b,0x7a4a20,0x3a2a3a];
const pick = a => a[(Math.random()*a.length)|0];

class NPC {
  constructor(x, z){
    this.id = ++npcSerial; this.name = 'NPC-' + String(this.id).padStart(2,'0');
    this.root = new THREE.Group(); this.root.position.set(x, 0, z);
    this.root.scale.setScalar(rand(.94, 1.06));
    this.health = 100; this.dead = false;
    this.state = 'wander'; this.fear = 0; this.threat = new THREE.Vector3();
    this.speedWalk = rand(1.2, 1.9); this.speedRun = rand(4.1, 5.6);
    this.phase = rand(0, 6.28); this.idleTimer = rand(0, 2.5);
    this.target = new THREE.Vector3(x, 0, z); this.retarget = 0;
    this.vel = new THREE.Vector3(); this.seed = rand(0, 10);
    this.screamCd = rand(0, 3); this.flinchT = 0; this.checkT = 0;
    this.lastCheck = new THREE.Vector3(x, 0, z);
    this.fallT = 0; this.fallDur = rand(.5,.72); this.fallSign = 1;
    this.slide = new THREE.Vector3(); this.deadTime = 0; this.thudded = false;
    this.limbAv = []; this.splay = null; this.fadeStarted = false;
    this.build();
    scene.add(this.root);
    this.pickTarget();
  }
  build(){
    const skin = new THREE.MeshStandardMaterial({ color: pick(SKINS), roughness: .8 });
    const shirt = new THREE.MeshStandardMaterial({ color: pick(SHIRTS), roughness: .9 });
    const pants = new THREE.MeshStandardMaterial({ color: pick(PANTS), roughness: .95 });
    const hairM = new THREE.MeshStandardMaterial({ color: pick(HAIRS), roughness: .95 });
    const shoeM = new THREE.MeshStandardMaterial({ color: 0x22201e, roughness: .9 });
    this.mats = [skin, shirt, pants, hairM, shoeM];
    this.hitMeshes = [];
    const tag = (m, part) => { m.userData.npc = this; m.userData.part = part; m.castShadow = true; this.hitMeshes.push(m); return m; };

    this.hips = new THREE.Group(); this.hips.position.y = .92; this.root.add(this.hips);
    this.torso = tag(new THREE.Mesh(G.torso, shirt), 'torso'); this.torso.position.y = .3; this.hips.add(this.torso);
    this.headG = new THREE.Group(); this.headG.position.y = .6; this.hips.add(this.headG);
    const head = tag(new THREE.Mesh(G.head, skin), 'head'); head.position.y = .15; this.headG.add(head);
    const hair = tag(new THREE.Mesh(G.hair, hairM), 'head'); hair.position.y = .27; this.headG.add(hair);
    const eyeM = new THREE.MeshBasicMaterial({ color: 0x181a1c }); this.mats.push(eyeM);
    for (const sx of [-1, 1]){
      const eye = new THREE.Mesh(G.eye, eyeM); eye.position.set(.052*sx, .17, .115); this.headG.add(eye);
    }
    this.armL = new THREE.Group(); this.armL.position.set(-.235, .5, 0); this.hips.add(this.armL);
    this.armR = new THREE.Group(); this.armR.position.set(.235, .5, 0); this.hips.add(this.armR);
    for (const [g, s] of [[this.armL,-1],[this.armR,1]]){
      const a = tag(new THREE.Mesh(G.arm, shirt), 'limb'); a.position.y = -.24; g.add(a);
      const hand = tag(new THREE.Mesh(G.eye, skin), 'limb'); hand.scale.set(2.4, 1.8, 4); hand.position.y = -.53; g.add(hand);
    }
    this.legL = new THREE.Group(); this.legL.position.set(-.1, .92, 0); this.root.add(this.legL);
    this.legR = new THREE.Group(); this.legR.position.set(.1, .92, 0); this.root.add(this.legR);
    for (const g of [this.legL, this.legR]){
      const l = tag(new THREE.Mesh(G.leg, pants), 'limb'); l.position.y = -.45; g.add(l);
      const sh = tag(new THREE.Mesh(G.shoe, shoeM), 'limb'); sh.position.set(0, -.88, .04); g.add(sh);
    }
    this.limbs = [this.armL, this.armR, this.legL, this.legR];
  }
  pickTarget(){
    for (let i=0;i<20;i++){
      const x = rand(-CFG.arena+3, CFG.arena-3), z = rand(-CFG.arena+3, CFG.arena-3);
      if (!insideCollider(x, z, .6)){ this.target.set(x, 0, z); return; }
    }
    this.target.set(0, 0, 0);
  }
  alert(threatPos, fear){
    if (this.dead) return;
    if (fear > this.fear){ this.fear = fear; }
    this.threat.copy(threatPos);
    if (this.state !== 'flee'){
      this.state = 'flee'; this.retarget = 0;
      if (this.screamCd <= 0 && Math.random() < .6){
        sfx.scream(this.root.position.distanceTo(player.pos)); this.screamCd = rand(4,8);
      }
    }
  }
  flinch(){ this.flinchT = .18; }
  die(dir, headshot){
    this.dead = true; this.deadTime = 0; this.fallT = 0; this.thudded = false;
    const d = new THREE.Vector3(dir.x, 0, dir.z);
    if (d.lengthSq() < 1e-6) d.set(0,0,-1); d.normalize();
    this.root.rotation.y = Math.atan2(d.x, d.z);
    this.fallSign = headshot ? -1 : 1;
    this.slide.copy(d).multiplyScalar(headshot ? 2.6 : 1.4);
    this.limbAv = this.limbs.map(() => new THREE.Vector3(rand(-7,7), rand(-3,3), rand(-7,7)));
    this.splay = this.limbs.map(() => ({ x: rand(-.6,.6), z: rand(.4,1.3) * (Math.random()<.5?-1:1) }));
    const poolPos = this.root.position.clone().addScaledVector(d, this.fallSign * 1.0);
    addBloodPool(poolPos);
    // паника у свидетелей
    for (const n of npcs)
      if (!n.dead && n !== this && n.root.position.distanceTo(this.root.position) < 22)
        n.alert(player.pos, Math.max(n.fear, 8));
    respawnQueue.push(elapsed + 2.5);
  }
  remove(){
    scene.remove(this.root);
    for (const m of this.mats) m.dispose();
    const i = npcs.indexOf(this); if (i >= 0) npcs.splice(i, 1);
  }
  update(dt, t){
    if (this.dead){ this.updateDead(dt); return; }
    this.fear -= dt; this.screamCd -= dt; this.flinchT -= dt; this.checkT -= dt;
    if (this.state === 'flee' && this.fear <= 0){ this.state = 'wander'; this.idleTimer = rand(.5,1.5); this.pickTarget(); }

    let speed = 0, moving = false;
    const pos = this.root.position;
    if (this.state === 'flee'){
      this.retarget -= dt;
      if (this.retarget <= 0){
        this.retarget = rand(.4,.7);
        const away = new THREE.Vector3().subVectors(pos, this.threat); away.y = 0;
        if (away.lengthSq() < .25) away.set(rand(-1,1), 0, rand(-1,1));
        away.normalize();
        const ang = Math.atan2(away.x, away.z) + rand(-.7,.7);
        this.target.set(pos.x + Math.sin(ang)*12, 0, pos.z + Math.cos(ang)*12);
        this.target.x = clamp(this.target.x, -CFG.arena+2, CFG.arena-2);
        this.target.z = clamp(this.target.z, -CFG.arena+2, CFG.arena-2);
      }
      speed = this.speedRun; moving = true;
    } else {
      if (this.idleTimer > 0){ this.idleTimer -= dt; }
      else {
        const dx = this.target.x - pos.x, dz = this.target.z - pos.z;
        if (dx*dx + dz*dz < .5){ this.idleTimer = rand(1,3.5); this.pickTarget(); }
        else { speed = this.speedWalk; moving = true; }
      }
    }
    if (moving){
      const dir = new THREE.Vector3(this.target.x - pos.x, 0, this.target.z - pos.z).normalize();
      this.vel.lerp(dir.multiplyScalar(speed), Math.min(1, 8*dt));
      pos.addScaledVector(this.vel, dt);
      collideCircle(pos, .34, 0);
      this.root.rotation.y = lerpAngle(this.root.rotation.y, Math.atan2(this.vel.x, this.vel.z), Math.min(1, 9*dt));
    } else {
      this.vel.multiplyScalar(Math.max(0, 1 - 10*dt));
    }
    // застревание
    if (this.checkT <= 0){
      this.checkT = .9;
      if (moving && pos.distanceTo(this.lastCheck) < .12){
        if (this.state === 'flee'){ this.retarget = 0; this.threat.x += rand(-6,6); this.threat.z += rand(-6,6); }
        else this.pickTarget();
      }
      this.lastCheck.copy(pos);
    }
    // анимация
    const hSpeed = this.vel.length();
    this.phase += dt * (2.1 * hSpeed + .4);
    const run = this.state === 'flee';
    const amp = run ? .95 : .48;
    const s = Math.sin(this.phase);
    this.legL.rotation.x = s * amp; this.legR.rotation.x = -s * amp;
    this.armL.rotation.x = -s * amp * .9; this.armR.rotation.x = s * amp * .9;
    this.armL.rotation.z = run ? .18 : .04; this.armR.rotation.z = run ? -.18 : -.04;
    const lean = (run ? .24 : .05) + (this.flinchT > 0 ? -.3 : 0);
    this.hips.rotation.x = lerp(this.hips.rotation.x, lean, Math.min(1, 10*dt));
    pos.y = Math.abs(Math.sin(this.phase)) * (run ? .07 : .035) * clamp(hSpeed,0,1);
    if (!moving){
      this.headG.rotation.y = Math.sin(t*.6 + this.seed) * .5;
      this.hips.position.y = .92 + Math.sin(t*2 + this.seed) * .008;
    } else this.headG.rotation.y = lerp(this.headG.rotation.y, 0, Math.min(1, 6*dt));
    // шаги
    if (hSpeed > .5 && Math.sin(this.phase) * Math.sin(this.phase - dt*2.1*hSpeed) < 0){
      const d = pos.distanceTo(player.pos);
      if (d < 15) sfx.step(clamp(1 - d/15, 0, 1) * (run ? .8 : .45));
    }
  }
  updateDead(dt){
    this.deadTime += dt;
    const pos = this.root.position;
    if (this.fallT < 1){
      this.fallT = Math.min(1, this.fallT + dt/this.fallDur);
      const e = this.fallT * this.fallT;
      this.root.rotation.x = this.fallSign * (Math.PI/2) * Math.min(1, e*1.12);
      pos.addScaledVector(this.slide, dt);
      this.slide.multiplyScalar(Math.max(0, 1 - 2.6*dt));
      collideCircle(pos, .3, 0);
      for (let i=0;i<this.limbs.length;i++){
        const l = this.limbs[i], av = this.limbAv[i];
        l.rotation.x += av.x*dt; l.rotation.z += av.z*dt;
        av.multiplyScalar(Math.max(0, 1 - 1.8*dt));
      }
      if (this.fallT >= 1 && !this.thudded){
        this.thudded = true;
        const d = pos.distanceTo(player.pos);
        if (d < 30) sfx.thud(clamp(1 - d/30, .1, 1));
      }
    } else if (this.splay){
      for (let i=0;i<this.limbs.length;i++){
        const l = this.limbs[i], sp = this.splay[i];
        l.rotation.x = lerp(l.rotation.x, sp.x, Math.min(1, 6*dt));
        l.rotation.z = lerp(l.rotation.z, sp.z, Math.min(1, 6*dt));
      }
      this.root.rotation.x = lerp(this.root.rotation.x, this.fallSign * Math.PI/2, Math.min(1, 8*dt));
      pos.y = lerp(pos.y, 0, Math.min(1, 8*dt));
    }
    if (this.deadTime > 18){
      if (!this.fadeStarted){ this.fadeStarted = true; for (const m of this.mats){ m.transparent = true; m.needsUpdate = true; } }
      pos.y -= dt * .12;
      const op = clamp(1 - (this.deadTime - 18)/3, 0, 1);
      for (const m of this.mats) m.opacity = op;
    }
    if (this.deadTime > 21.5) this.remove();
  }
}
function spawnNPC(){
  const s = freeSpot(9);
  npcs.push(new NPC(s.x, s.z));
}
for (let i=0;i<CFG.population;i++) spawnNPC();
// несколько NPC сразу в поле зрения стартовой позиции
for (let i=0;i<5 && i<npcs.length;i++){
  const n = npcs[i];
  n.root.position.set(rand(-10,10), 0, rand(6,18));
  n.lastCheck.copy(n.root.position); n.pickTarget();
}

// separation NPC + игрок толкает NPC
function separate(){
  for (let i=0;i<npcs.length;i++){
    const a = npcs[i]; if (a.dead) continue;
    for (let j=i+1;j<npcs.length;j++){
      const b = npcs[j]; if (b.dead) continue;
      const dx = b.root.position.x - a.root.position.x, dz = b.root.position.z - a.root.position.z;
      const d2 = dx*dx + dz*dz;
      if (d2 < .49 && d2 > 1e-6){
        const d = Math.sqrt(d2), push = (.7 - d)/d*.5;
        a.root.position.x -= dx*push; a.root.position.z -= dz*push;
        b.root.position.x += dx*push; b.root.position.z += dz*push;
      }
    }
    const dx = a.root.position.x - player.pos.x, dz = a.root.position.z - player.pos.z;
    const d2 = dx*dx + dz*dz;
    if (d2 < .42 && d2 > 1e-6){
      const d = Math.sqrt(d2), push = (.65 - d)/d;
      a.root.position.x += dx*push; a.root.position.z += dz*push;
    }
  }
}
