'use strict';
// ---------------- procedural textures ----------------
function canvasTex(size, fn, repeat){
  const c = document.createElement('canvas'); c.width = c.height = size;
  fn(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  if (repeat){ t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4; }
  return t;
}
function speckle(g, s, n, colors, rmin, rmax){
  for (let i=0;i<n;i++){ g.fillStyle = colors[(Math.random()*colors.length)|0];
    const r = rand(rmin, rmax); g.globalAlpha = rand(.15,.5);
    g.beginPath(); g.arc(Math.random()*s, Math.random()*s, r, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
const groundTex = canvasTex(512, (g,s)=>{
  g.fillStyle = '#7d8168'; g.fillRect(0,0,s,s);
  speckle(g, s, 2600, ['#6f7359','#8a8e73','#757a60','#83876c'], 1, 4);
  speckle(g, s, 260, ['#8a7a5e','#93825f','#7c6f52'], 5, 16);
}, 26);
const concreteTex = canvasTex(256, (g,s)=>{
  g.fillStyle = '#8f8f88'; g.fillRect(0,0,s,s);
  speckle(g, s, 900, ['#84847d','#9a9a92','#7c7c75'], 1, 3);
  g.strokeStyle = 'rgba(60,60,55,.5)'; g.lineWidth = 2;
  for (let y=0;y<=s;y+=64){ g.beginPath(); g.moveTo(0,y); g.lineTo(s,y); g.stroke(); }
  g.fillStyle = 'rgba(70,70,64,.25)';
  for (let i=0;i<7;i++) g.fillRect(Math.random()*s, Math.random()*s, rand(10,50), rand(3,8));
}, 2);
const woodTex = canvasTex(256, (g,s)=>{
  g.fillStyle = '#9a7440'; g.fillRect(0,0,s,s);
  for (let y=0;y<s;y+=42){ g.fillStyle = `rgba(60,40,18,${rand(.25,.5)})`; g.fillRect(0,y,s,3);
    g.fillStyle = `rgba(255,225,170,${rand(.04,.1)})`; g.fillRect(0,y+3,s,rand(6,14)); }
  speckle(g, s, 350, ['#8a6535','#a8814c','#7a5a30'], 1, 3);
  g.strokeStyle = 'rgba(50,32,12,.6)'; g.lineWidth = 6; g.strokeRect(3,3,s-6,s-6);
}, 1);
const buildingTex = canvasTex(256, (g,s)=>{
  g.fillStyle = '#98918a'; g.fillRect(0,0,s,s);
  speckle(g, s, 700, ['#8d867f','#a29b93','#87807a'], 1, 3);
  for (let y=18;y<s-20;y+=52) for (let x=16;x<s-20;x+=52){
    g.fillStyle = '#2c3844'; g.fillRect(x,y,32,36);
    g.fillStyle = 'rgba(160,200,230,.25)'; g.fillRect(x+2,y+2,12,14);
    g.strokeStyle = 'rgba(40,40,40,.6)'; g.strokeRect(x,y,32,36);
  }
}, 1);
const skyTex = (()=> {
  const c = document.createElement('canvas'); c.width = 16; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,'#2f6398'); gr.addColorStop(.45,'#7fa8cc'); gr.addColorStop(.72,'#c9d5db'); gr.addColorStop(1,'#dfe6e8');
  g.fillStyle = gr; g.fillRect(0,0,16,256);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
})();
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16),
  new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }));
scene.add(sky);

// ---------------- world ----------------
const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260),
  new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, metalness: 0 }));
ground.rotation.x = -Math.PI/2; ground.receiveShadow = true;
scene.add(ground); worldSolids.push(ground);

function addBox(x, z, w, d, h, mat, opts={}){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, (opts.y || 0) + h/2, z);
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m); worldSolids.push(m);
  if (!opts.noCollide) colliders.push({ minX: x-w/2, maxX: x+w/2, minZ: z-d/2, maxZ: z+d/2, top: (opts.y||0)+h });
  return m;
}
const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: .95 });
const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: .85 });
const buildingMat = new THREE.MeshStandardMaterial({ map: buildingTex, roughness: .9 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0x5a6068, roughness: .5, metalness: .6 });

// периметр
addBox(0, -60, 124, 1.6, 4, concreteMat); addBox(0, 60, 124, 1.6, 4, concreteMat);
addBox(-60, 0, 1.6, 124, 4, concreteMat); addBox(60, 0, 1.6, 124, 4, concreteMat);
// здания
addBox(-42, -40, 16, 14, 11, buildingMat); addBox(40, -42, 14, 16, 9, buildingMat);
addBox(-44, 38, 14, 12, 8, buildingMat);  addBox(44, 40, 15, 13, 12, buildingMat);
addBox(0, -50, 20, 8, 6, buildingMat);
// ящики (одиночные и штабеля)
const crateSpots = [[-12,-8],[10,-14],[18,6],[-20,14],[4,20],[-6,-26],[26,-20],[-30,-18],[14,30],[-16,34],[34,14],[-34,4],[0,8],[8,-2]];
for (const [x,z] of crateSpots){
  const s = rand(1.0, 1.35);
  addBox(x, z, s, s, 0.95, woodMat);
  if (Math.random() < .45) addBox(x + rand(-.1,.1), z + rand(-.1,.1), s*.85, s*.85, 0.8, woodMat, { y: 0.95 });
  if (Math.random() < .5) addBox(x + rand(1.4,2), z + rand(-1,1), 1.1, 1.1, 0.95, woodMat);
}
// бетонные барьеры
for (const [x,z,rot] of [[-8,16,0],[8,-30,0],[-26,-4,1],[22,22,1],[0,-12,0],[-2,36,1],[30,-6,1]]){
  const w = rot ? 1 : 4.2, d = rot ? 4.2 : 1;
  addBox(x, z, w, d, 1.05, concreteMat);
}
// вышки-платформы
addBox(-24, -30, 5, 5, 2.2, metalMat); addBox(28, 30, 5, 5, 2.2, metalMat);
// деревья
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 1 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x4a6b35, roughness: 1, flatShading: true });
for (const [x,z] of [[-50,-10],[50,10],[-10,50],[12,-50],[-50,26],[52,-28],[-28,52],[30,-52],[55,44],[-55,-48]]){
  const h = rand(3.4, 5);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.22, .32, h, 7), trunkMat);
  trunk.position.set(x, h/2, z); trunk.castShadow = true; scene.add(trunk); worldSolids.push(trunk);
  colliders.push({ minX: x-.35, maxX: x+.35, minZ: z-.35, maxZ: z+.35, top: h });
  for (let i=0;i<3;i++){
    const r = rand(1.3, 2.1);
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), leafMat);
    leaf.position.set(x + rand(-.7,.7), h + rand(-.3,.9), z + rand(-.7,.7));
    leaf.castShadow = true; scene.add(leaf);
  }
}

// ---------------- collision helpers ----------------
function collideCircle(p, r, feetY){
  for (const c of colliders){
    if (c.top <= feetY + 0.12) continue;
    const cx = clamp(p.x, c.minX, c.maxX), cz = clamp(p.z, c.minZ, c.maxZ);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx*dx + dz*dz;
    if (d2 < r*r){
      if (d2 > 1e-8){ const d = Math.sqrt(d2), push = (r - d) / d; p.x += dx*push; p.z += dz*push; }
      else {
        const pl = p.x-c.minX, pr = c.maxX-p.x, pt = p.z-c.minZ, pb = c.maxZ-p.z, m = Math.min(pl,pr,pt,pb);
        if (m===pl) p.x = c.minX-r; else if (m===pr) p.x = c.maxX+r; else if (m===pt) p.z = c.minZ-r; else p.z = c.maxZ+r;
      }
    }
  }
  p.x = clamp(p.x, -CFG.arena, CFG.arena); p.z = clamp(p.z, -CFG.arena, CFG.arena);
}
function supportHeight(x, z, feetY){
  let h = 0;
  for (const c of colliders)
    if (x > c.minX-.15 && x < c.maxX+.15 && z > c.minZ-.15 && z < c.maxZ+.15 && c.top <= feetY + .25)
      h = Math.max(h, c.top);
  return h;
}
function insideCollider(x, z, pad){
  for (const c of colliders)
    if (x > c.minX-pad && x < c.maxX+pad && z > c.minZ-pad && z < c.maxZ+pad) return true;
  return false;
}
function freeSpot(minPlayerDist){
  for (let i=0;i<40;i++){
    const x = rand(-CFG.arena+3, CFG.arena-3), z = rand(-CFG.arena+3, CFG.arena-3);
    if (insideCollider(x, z, .7)) continue;
    const dx = x-player.pos.x, dz = z-player.pos.z;
    if (dx*dx+dz*dz < minPlayerDist*minPlayerDist) continue;
    return { x, z };
  }
  return { x: 0, z: -30 };
}
