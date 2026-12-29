'use strict';
// ---------------- weapon viewmodel ----------------
const weapon = new THREE.Group();
const gunMat = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: .45, metalness: .7 });
const gunMat2 = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: .6, metalness: .5 });
const woodGunMat = new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: .7 });
function gunPart(w,h,d, x,y,z, mat, rx=0){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat || gunMat);
  m.position.set(x,y,z); m.rotation.x = rx; weapon.add(m); return m;
}
gunPart(.075,.11,.46, 0,0,-.18);                    // ствольная коробка
gunPart(.06,.075,.34, 0,.005,-.5, gunMat2);         // цевьё
const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.016,.016,.34,8), gunMat);
barrel.rotation.x = Math.PI/2; barrel.position.set(0,.012,-.72); weapon.add(barrel);
gunPart(.05,.16,.09, 0,-.12,-.12, gunMat2, .22);    // магазин
gunPart(.06,.09,.2, 0,-.02,.12, woodGunMat);        // приклад
gunPart(.055,.08,.09, 0,-.09,.02, woodGunMat, .3);  // рукоять
gunPart(.012,.05,.012, 0,.075,-.62);                // мушка
gunPart(.05,.03,.06, 0,.07,-.1);                    // целик
const muzzle = new THREE.Object3D(); muzzle.position.set(0,.012,-.9); weapon.add(muzzle);
const flashTex = canvasTex(64,(g,s)=>{
  const gr = g.createRadialGradient(s/2,s/2,2, s/2,s/2,s/2);
  gr.addColorStop(0,'rgba(255,240,200,1)'); gr.addColorStop(.3,'rgba(255,180,80,.9)'); gr.addColorStop(1,'rgba(255,120,20,0)');
  g.fillStyle = gr; g.fillRect(0,0,s,s);
});
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }));
flash.position.copy(muzzle.position); flash.scale.setScalar(.22); flash.visible = false; flash.renderOrder = 999;
weapon.add(flash);
const flashLight = new THREE.PointLight(0xffb066, 0, 10); scene.add(flashLight);
const weaponBase = new THREE.Vector3(.3, -.23, -.5);
weapon.scale.setScalar(.55);
weapon.position.copy(weaponBase);
camera.add(weapon); scene.add(camera);
let flashT = 0, wKick = 0, wRot = 0, reloadAnim = 0;

// ---------------- pools: particles / tracers / casings / decals ----------------
function makePool(n, geo, matFactory){
  const arr = [];
  for (let i=0;i<n;i++){
    const m = new THREE.Mesh(geo, matFactory());
    m.visible = false; scene.add(m);
    arr.push({ m, life: 0, vel: new THREE.Vector3(), av: new THREE.Vector3(), grav: 0, stick: false });
  }
  return arr;
}
const bloodPool = makePool(140, new THREE.BoxGeometry(.04,.04,.04),
  () => new THREE.MeshBasicMaterial({ color: 0x8a1010 }));
const dustPool = makePool(70, new THREE.BoxGeometry(.05,.05,.05),
  () => new THREE.MeshBasicMaterial({ color: 0x9a938a, transparent: true, opacity: .9 }));
const casings = makePool(26, new THREE.BoxGeometry(.016,.016,.05),
  () => new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: .3, metalness: .8 }));
const tracers = makePool(12, new THREE.BoxGeometry(1,1,1),
  () => new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }));
let poolIdx = { b: 0, d: 0, c: 0, t: 0 };
function spawnParticle(pool, idxKey, pos, vel, life, grav, stick){
  const p = pool[poolIdx[idxKey]++ % pool.length];
  p.m.visible = true; p.m.position.copy(pos); p.m.scale.setScalar(1);
  p.m.rotation.set(rand(0,3), rand(0,3), rand(0,3));
  p.vel.copy(vel); p.life = life; p.maxLife = life; p.grav = grav; p.stick = !!stick;
  p.av.set(rand(-8,8), rand(-8,8), rand(-8,8));
  return p;
}
function updatePools(dt){
  for (const [pool, bounce] of [[bloodPool,false],[dustPool,false],[casings,true]]){
    for (const p of pool){
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0){ p.m.visible = false; continue; }
      if (!p.stick || p.m.position.y > .03){
        p.vel.y -= p.grav * dt;
        p.m.position.addScaledVector(p.vel, dt);
        p.m.rotation.x += p.av.x*dt; p.m.rotation.y += p.av.y*dt;
        if (bounce && p.m.position.y < .02 && p.vel.y < 0){
          p.m.position.y = .02; p.vel.y *= -.35; p.vel.x *= .7; p.vel.z *= .7; p.av.multiplyScalar(.6);
        } else if (!bounce && p.m.position.y < .02){ p.m.position.y = .02; p.vel.set(0,0,0); p.stick = true; }
      }
      if (p.life < p.maxLife*.3) p.m.scale.setScalar(Math.max(.05, p.life/(p.maxLife*.3)));
    }
  }
  for (const p of tracers){
    if (p.life <= 0) continue;
    p.life -= dt;
    p.m.material.opacity = Math.max(0, .85 * p.life/p.maxLife);
    if (p.life <= 0) p.m.visible = false;
  }
}
function fireTracer(from, to){
  const p = tracers[poolIdx.t++ % tracers.length];
  const len = from.distanceTo(to);
  if (len < .5) return;
  p.m.visible = true; p.m.position.copy(from).lerp(to, .5);
  p.m.lookAt(to); p.m.scale.set(.018, .018, len);
  p.life = p.maxLife = .07; p.m.material.opacity = .85;
}
// пулевые отверстия
const holeGeo = new THREE.CircleGeometry(.05, 10);
const holes = [];
for (let i=0;i<48;i++){
  const m = new THREE.Mesh(holeGeo, new THREE.MeshBasicMaterial({ color: 0x16130f, transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.visible = false; m.renderOrder = 2; scene.add(m);
  holes.push({ m, life: 0 });
}
let holeIdx = 0;
function addHole(point, normal){
  const h = holes[holeIdx++ % holes.length];
  h.m.visible = true; h.m.position.copy(point).addScaledVector(normal, .012);
  h.m.lookAt(point.clone().add(normal)); h.m.rotateZ(rand(0,6.28));
  h.m.scale.setScalar(rand(.8,1.3)); h.life = 14; h.m.material.opacity = .85;
}
// лужи крови
const poolGeo = new THREE.CircleGeometry(1, 26);
const bloodPools = [];
for (let i=0;i<20;i++){
  const m = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ color: 0x5c0c0c, transparent: true, opacity: 0, depthWrite: false }));
  m.rotation.x = -Math.PI/2; m.visible = false; m.renderOrder = 1; scene.add(m);
  bloodPools.push({ m, life: 0, grow: 0, target: 1 });
}
let bpIdx = 0;
function addBloodPool(pos){
  const b = bloodPools[bpIdx++ % bloodPools.length];
  b.m.visible = true; b.m.position.set(pos.x, .013 + (bpIdx%20)*.0006, pos.z);
  b.life = 22; b.grow = 0; b.target = rand(.5,.8); b.m.material.opacity = 0; b.m.scale.setScalar(.1);
}
function updateDecals(dt){
  for (const h of holes){
    if (h.life <= 0) continue;
    h.life -= dt;
    if (h.life < 2) h.m.material.opacity = .85 * Math.max(0, h.life/2);
    if (h.life <= 0) h.m.visible = false;
  }
  for (const b of bloodPools){
    if (b.life <= 0) continue;
    b.life -= dt;
    if (b.grow < 1){ b.grow = Math.min(1, b.grow + dt/2.6);
      b.m.scale.setScalar(.1 + (b.target-.1)*b.grow); b.m.material.opacity = .8*b.grow; }
    if (b.life < 3) b.m.material.opacity = .8 * Math.max(0, b.life/3);
    if (b.life <= 0) b.m.visible = false;
  }
}
