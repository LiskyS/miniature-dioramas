/* global THREE */
'use strict';

const scene = new THREE.Scene();
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const canvas = renderer.domElement;
canvas.setAttribute('aria-label', '小樽丰川邮局三维雪景');
document.querySelector('#scene').append(canvas);

const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, .1, 160);
const town = new THREE.Group();
scene.add(town);
const parts = [];
let seed = 62942;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const range = (a, b) => a + (b - a) * rand();

function group(parent, x = 0, y = 0, z = 0) {
  const object = new THREE.Group();
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function stage(name, x, y, z, start, duration, drift = 0) {
  const object = group(town, x, y, z);
  object.name = name;
  parts.push({ object, x, y, z, start, duration, drift });
  return object;
}

const diffuse = (color, options = {}) => new THREE.MeshStandardMaterial({
  color, roughness: .88, ...options
});
const ink = diffuse(0x3b4b56);
const snow = diffuse(0xeff8ff);
const snowBlue = diffuse(0xdcecf6);
const white = diffuse(0xf7f2df);
const iron = diffuse(0x697e88, { metalness: .48, roughness: .33 });
const dark = diffuse(0x263744);
const glass = new THREE.MeshPhysicalMaterial({
  color: 0xaccbdb, transparent: true, opacity: .105, roughness: .19,
  metalness: .08, clearcoat: .75, depthWrite: false, side: THREE.DoubleSide
});

const boxShape = new THREE.BoxGeometry(1, 1, 1);
const ballShape = new THREE.SphereGeometry(1, 24, 14);
function mesh(parent, geometry, material, x, y, z) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = !material.transparent;
  object.receiveShadow = !material.transparent;
  parent.add(object);
  return object;
}
function box(parent, material, x, y, z, w, h, d) {
  const object = mesh(parent, boxShape, material, x, y, z);
  object.scale.set(w, h, d);
  return object;
}
function softBox(parent, material, x, y, z, w, h, d, r) {
  const geometry = new THREE.BoxGeometry(w, h, d, 8, 8, 8);
  const positions = geometry.attributes.position;
  const vertex = new THREE.Vector3();
  const core = new THREE.Vector3();
  const half = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const minimum = half.clone().negate();
  for (let i = 0; i < positions.count; i++) {
    vertex.fromBufferAttribute(positions, i);
    core.copy(vertex).clamp(minimum, half);
    vertex.sub(core).normalize().multiplyScalar(r).add(core);
    positions.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material, x, y, z);
}
function oval(parent, material, x, y, z, a, b, c) {
  const object = mesh(parent, ballShape, material, x, y, z);
  object.scale.set(a, b, c);
  return object;
}
function rod(parent, material, a, b, radius, tip = radius, sides = 10) {
  const from = new THREE.Vector3(...a);
  const delta = new THREE.Vector3(...b).sub(from);
  const middle = from.addScaledVector(delta, .5);
  const object = mesh(parent, new THREE.CylinderGeometry(tip, radius, delta.length(), sides), material,
    middle.x, middle.y, middle.z);
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return object;
}
function tube(parent, material, points, radius) {
  return mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    points.map(point => new THREE.Vector3(...point))), 24, radius, 6), material, 0, 0, 0);
}

function paintedTexture(w, h, draw) {
  const surface = document.createElement('canvas');
  surface.width = w;
  surface.height = h;
  draw(surface.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(surface);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}
function graphic(parent, x, y, z, w, h, draw) {
  const map = paintedTexture(768, Math.max(128, Math.round(768 * h / w)), draw);
  return mesh(parent, new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false }), x, y, z);
}
function lettering(parent, x, y, z, w, h, lines, foreground, background = null) {
  return graphic(parent, x, y, z, w, h, (ctx, width, height) => {
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = foreground;
    for (const [label, baseline, size, weight] of lines) {
      ctx.font = `${weight ?? 700} ${height * size}px "Yu Gothic", Meiryo, "Microsoft YaHei", sans-serif`;
      ctx.fillText(label, width / 2, height * baseline, width * .92);
    }
  });
}

const environment = paintedTexture(512, 256, (ctx, w, h) => {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#edf5fa');
  sky.addColorStop(.54, '#a3bdcc');
  sky.addColorStop(1, '#647180');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(190, 85, 2, 190, 85, 110);
  glow.addColorStop(0, '#fff6db');
  glow.addColorStop(1, '#fff6db00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
});
environment.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = environment;

scene.add(new THREE.HemisphereLight(0xdfedff, 0xafbdce, 1.55));
const skyLight = new THREE.DirectionalLight(0xe4f0ff, 1.95);
skyLight.position.set(-7, 15, 8);
skyLight.castShadow = true;
Object.assign(skyLight.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: .5, far: 45 });
skyLight.shadow.mapSize.set(1536, 1536);
skyLight.shadow.normalBias = .035;
skyLight.shadow.bias = -.00025;
skyLight.shadow.radius = 4;
scene.add(skyLight);
const bounce = new THREE.DirectionalLight(0xffe8cd, .52);
bounce.position.set(8, 6, -10);
scene.add(bounce);

function shadowTexture() {
  return paintedTexture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
    gradient.addColorStop(0, '#4058758c');
    gradient.addColorStop(.45, '#40587552');
    gradient.addColorStop(1, '#40587500');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}
const contactMap = shadowTexture();
function contact(parent, x, y, z, w, d, opacity) {
  const mat = new THREE.MeshBasicMaterial({
    map: contactMap, transparent: true, opacity, depthWrite: false, toneMapped: false
  });
  const shadow = mesh(parent, new THREE.PlaneGeometry(w, d), mat, x, y, z);
  shadow.rotation.x = -Math.PI / 2;
  return shadow;
}
contact(scene, .4, -.89, .6, 29, 28, .85);
contact(scene, .2, -.88, .4, 23, 23, .86);

const base = stage('正方形雪地底座', 0, 0, 0, 0, .95);
softBox(base, diffuse(0x526d85), 0, -.52, 0, 18, .72, 18, .14);
softBox(base, diffuse(0x91aabe), 0, -.21, 0, 17.98, .24, 17.98, .095);
softBox(base, snow, 0, -.072, 0, 17.91, .155, 17.91, .07);
softBox(base, diffuse(0xa9bfcf), 0, -.67, 8.998, 17.68, .038, .012, .005);
softBox(base, diffuse(0xa9bfcf), 8.998, -.67, 0, .012, .038, 17.68, .005);

const roadMap = paintedTexture(1024, 256, (ctx, w, h) => {
  ctx.fillStyle = '#cadce8';
  ctx.fillRect(0, 0, w, h);
  for (let track = 0; track < 4; track++) {
    const edge = [57, 91, 164, 203][track];
    for (let x = 0; x < w; x += range(4, 12)) {
      const y = edge + 4 * Math.sin(x / 165 + track) + range(-5, 5);
      ctx.fillStyle = track < 2 ? '#9cb5c444' : '#a5bac94a';
      ctx.beginPath();
      ctx.ellipse(x, y, range(5, 23), range(2, 8), .03, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  for (let i = 0; i < 4700; i++) {
    ctx.fillStyle = rand() < .5 ? '#eff7ff41' : '#839aaf21';
    ctx.fillRect(range(0, w), range(0, h), range(1, 6), range(.5, 2.5));
  }
});
const street = stage('积雪街道和入口石阶', 0, .008, 0, .45, 1.15);
const road = mesh(street, new THREE.PlaneGeometry(17.85, 3.45),
  diffuse(0xffffff, { map: roadMap }), 0, .006, 5.48);
road.rotation.x = -Math.PI / 2;
const lane = mesh(street, new THREE.PlaneGeometry(8.3, 2.25),
  diffuse(0xecf6ff, { map: roadMap }), 4.73, .008, -.03);
lane.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
const paving = diffuse(0xaab4b5);
for (let row = 0; row < 8; row++) {
  for (let col = 0; col < 5; col++) {
    box(street, rand() < .3 ? snowBlue : paving, -2.01 + col * .295,
      .018, 2.16 + row * .235, .282, .033, .223);
  }
}
softBox(street, snowBlue, -1.41, .105, 2.02, 1.82, .21, .75, .07);
softBox(street, white, -1.41, .225, 1.92, 1.67, .12, .49, .04);

function bank(parent, x, y, z, width, height, depth, lobes = 7) {
  oval(parent, snowBlue, x, y + height * .13, z, width * .53, height * .74, depth * .48);
  for (let i = 0; i < lobes; i++) {
    const step = i / Math.max(1, lobes - 1) - .5;
    oval(parent, i % 5 === 0 ? snowBlue : snow,
      x + step * width * .88, y + height * range(.14, .39),
      z + depth * range(-.19, .20), width * range(.12, .25),
      height * range(.58, .96), depth * range(.35, .52));
  }
}

const cream = diffuse(0xf0cf86);
const trim = diffuse(0xeae9dc);
const facadeBand = diffuse(0xd6bb83);
const insideWall = diffuse(0xe0ae73, { emissive: 0x8b4e1f, emissiveIntensity: .24 });
const wood = diffuse(0xb57d4d);
const darkWood = diffuse(0x805838);
const postWalls = stage('丰川邮局墙体', -.85, .24, -.17, .92, 1.45, -.25);
const postFloor = stage('丰川邮局地台', -.85, .11, -.17, .58, .95);
softBox(postFloor, diffuse(0x96a7ad), 0, .02, 0, 7.35, .24, 4.56, .08);
box(postFloor, diffuse(0xd6b285), 0, .15, 0, 7.10, .10, 4.30);
for (let i = 0; i < 14; i++) {
  box(postFloor, diffuse(i % 3 === 0 ? 0xaa805a : 0xbc956c, {
    emissive: 0x603010, emissiveIntensity: .22
  }), -3.31 + i * .51, .207, 0, .492, .017, 4.18);
}
box(postWalls, cream, 0, 1.53, -2.14, 7.24, 3.04, .20);
box(postWalls, insideWall, 0, 1.49, -2.01, 7.02, 2.92, .05);
box(postWalls, cream, -3.53, 1.52, .0, .19, 3.04, 4.24);
for (const [x, w] of [[-3.31,.48], [-1.12,.21], [.34,.13], [1.94,.15], [3.38,.25]]) {
  box(postWalls, cream, x, 1.39, 2.10, w, 2.76, .19);
}
box(postWalls, cream, .96, .26, 2.1, 5.23, .50, .21);
box(postWalls, cream, 0, 2.88, 2.10, 7.24, .73, .23);
box(postWalls, trim, 0, 2.49, 2.245, 7.28, .105, .09);
box(postWalls, facadeBand, 0, 3.21, 2.22, 7.28, .07, .12);
for (const [z, d] of [[-1.7,.83],[-.46,.16],[.86,.14],[1.99,.29]]) {
  box(postWalls, cream, 3.53, 1.52, z, .20, 3.04, d);
}
box(postWalls, cream, 3.53, .33, .04, .20, .65, 4.22);
box(postWalls, cream, 3.53, 2.80, .04, .20, .60, 4.22);
for (const [x, z] of [[-3.57, 2.22],[3.55, 2.22],[3.55,-2.18]]) {
  box(postWalls, trim, x, 1.61, z, .13, 3.22, .14);
}
for (const side of [-1, 1]) {
  box(postWalls, trim, side * 3.62, .32, 0, .08, .11, 4.26);
  box(postWalls, facadeBand, side * 3.62, 2.56, 0, .07, .06, 4.26);
}
for (let i = 0; i < 5; i++) {
  box(postWalls, facadeBand, -3.635, .6 + i * .43, -.18, .018, .018, 3.75);
}

const windows = stage('白框玻璃门窗', -.85, .24, -.17, 2.06, 1.31, .27);
const frost = paintedTexture(256, 256, (ctx, w, h) => {
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, '#e7f7ff61');
  gradient.addColorStop(.24, '#e7f7ff00');
  gradient.addColorStop(.70, '#e7f7ff00');
  gradient.addColorStop(1, '#e7f7ff89');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#f0faff19';
  ctx.beginPath();
  ctx.moveTo(190, 0);
  ctx.lineTo(213, 0);
  ctx.lineTo(75, h);
  ctx.lineTo(53, h);
  ctx.fill();
});
const frostMat = new THREE.MeshBasicMaterial({ map: frost, transparent: true, opacity: .55,
  depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
function windowFrame(parent, x, y, z, w, h, cols, rows, options = {}) {
  const frame = group(parent, x, y, z);
  frame.rotation.y = options.angle || 0;
  const opaque = options.opaque;
  const border = options.border || trim;
  if (opaque) {
    box(frame, opaque, 0, 0, .011, w, h, .034);
  } else {
    mesh(frame, new THREE.PlaneGeometry(w, h), glass, 0, 0, .016);
    mesh(frame, new THREE.PlaneGeometry(w, h), frostMat, 0, 0, .022);
  }
  for (let i = 0; i <= cols; i++) {
    box(frame, border, -w / 2 + i * w / cols, 0, .035,
      i === 0 || i === cols ? .085 : .036, h + .075, .095);
  }
  for (let i = 0; i <= rows; i++) {
    const fraction = options.rails?.[i] ?? i / rows;
    box(frame, border, 0, -h / 2 + fraction * h, .036, w + .085,
      i === 0 || i === rows ? .085 : .036, .095);
  }
  if (!options.door) {
    box(frame, border, 0, -h / 2 - .048, .065, w + .15, .067, .17);
  }
  return frame;
}
for (const [x, w, cols] of [[-.42,1.22,3],[1.11,1.53,2],[2.67,1.22,3]]) {
  windowFrame(windows, x, 1.491, 2.225, w, 1.90, cols, 4, {
    rails: [0,.18,.35,.76,1]
  });
}
for (const [z, w] of [[-1.03,1.0],[.20,1.17],[1.39,.98]]) {
  windowFrame(windows, 3.64, 1.55, z, w, 1.78, 2, 3, { angle: Math.PI / 2 });
}
const doors = windowFrame(windows, -2.15, 1.22, 2.24, 1.66, 2.34, 6, 6, { door: true });
box(doors, trim, 0, 0, .061, .076, 2.34, .085);
for (const side of [-1, 1]) {
  box(doors, iron, side * .128, -.09, .105, .042, .26, .051);
  box(doors, diffuse(0xc47243), side * .41, -.055, .088, .78, .105, .018);
}
lettering(doors, -.34, .42, .10, .36, .41, [['営業中', .23, .24], ['9:00 – 17:00', .57, .16], ['〒', .82, .18]], '#395762', '#f1edda');
lettering(doors, .39, .30, .105, .35, .22, [['郵便', .34, .28], ['ゆうちょ', .72, .24]], '#725143', '#ffedd1');

function triangle(parent, material, x, y, z, w, rise, depth) {
  const profile = new THREE.Shape();
  profile.moveTo(-w / 2, 0);
  profile.lineTo(w / 2, 0);
  profile.lineTo(0, rise);
  profile.closePath();
  return mesh(parent, new THREE.ExtrudeGeometry(profile, { depth, bevelEnabled: false }),
    material, x, y, z);
}

const roofBlue = diffuse(0x3c566c);
const roofEdge = diffuse(0x294558);
const snowShade = diffuse(0xe2eef7);
const roofSeam = diffuse(0x526879);

function roofSnow(parent, sample, across = 38, along = 28) {
  const positions = [];
  const triangles = [];
  const at = (row, column) => row * (across + 1) + column;
  for (let row = 0; row <= along; row++) {
    for (let col = 0; col <= across; col++) {
      const u = col / across;
      const v = row / along;
      const boundary = row === 0 || row === along || col === 0 || col === across;
      positions.push(...sample(u, v, boundary));
      if (row > 0 && col > 0) {
        const a = at(row - 1,col - 1);
        const b = at(row - 1,col);
        const c = at(row,col - 1);
        const d = at(row,col);
        triangles.push(a,c,b,b,c,d);
      }
    }
  }
  const perimeter = [];
  for (let col = 0; col < across; col++) perimeter.push(at(0,col));
  for (let row = 0; row < along; row++) perimeter.push(at(row,across));
  for (let col = across; col > 0; col--) perimeter.push(at(along,col));
  for (let row = along; row > 0; row--) perimeter.push(at(row,0));
  const start = positions.length / 3;
  perimeter.forEach((i, edge) => {
    positions.push(positions[3*i],positions[3*i+1]-.031,positions[3*i+2]);
    const next = (edge + 1) % perimeter.length;
    triangles.push(i,perimeter[next],start+edge,perimeter[next],start+next,start+edge);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geo.setIndex(triangles);
  geo.addGroup(0, across*along*6,0);
  geo.addGroup(across*along*6, perimeter.length*6,1);
  geo.computeVertexNormals();
  const cover = new THREE.Mesh(geo,[snow,snowShade]);
  cover.castShadow = true;
  cover.receiveShadow = true;
  parent.add(cover);
  return cover;
}


const sculptedSnow = snow.clone();
sculptedSnow.vertexColors = true;

// Clip a continuous snow-depth field at the metal surface. The same edge
// vertices are reused by adjacent faces so exposed patches have smooth rims.
function windblownSnow(parent, bounds, roofHeight, depthAt, columns, rows) {
  const [left,right,front,back] = bounds;
  const samples = [];
  const positions = [];
  const colors = [];
  const indices = [];
  const vertices = new Map();
  const frost = new THREE.Color(0xd9e8f3);
  const powder = new THREE.Color(0xffffff);
  const shade = new THREE.Color();
  function vertex(key,x,z,depth) {
    if (vertices.has(key)) return vertices.get(key);
    const index = positions.length/3;
    const thick = Math.max(0,depth);
    positions.push(x,roofHeight(x)+.006+thick,z);
    shade.copy(frost).lerp(powder,THREE.MathUtils.smoothstep(thick,.009,.128));
    colors.push(shade.r,shade.g,shade.b);
    vertices.set(key,index);
    return index;
  }
  function crossing(a,b) {
    const weight = a.depth/(a.depth-b.depth);
    return vertex(`${Math.min(a.id,b.id)}:${Math.max(a.id,b.id)}`,
      THREE.MathUtils.lerp(a.x,b.x,weight),THREE.MathUtils.lerp(a.z,b.z,weight),0);
  }
  function clip(corners) {
    const face = [];
    for (let i=0; i<3; i++) {
      const a = corners[i];
      const b = corners[(i+1)%3];
      if (a.depth>0) face.push(vertex(a.id,a.x,a.z,a.depth));
      if ((a.depth>0)!==(b.depth>0)) face.push(crossing(a,b));
    }
    for (let i=1; i+1<face.length; i++) indices.push(face[0],face[i],face[i+1]);
  }
  for (let j=0; j<=rows; j++) {
    for (let i=0; i<=columns; i++) {
      const x = THREE.MathUtils.lerp(left,right,i/columns);
      const z = THREE.MathUtils.lerp(front,back,j/rows);
      samples.push({id:samples.length,x,z,depth:depthAt(x,z)});
      if (!i || !j) continue;
      const d = samples.at(-1);
      const c = samples.at(-2);
      const b = samples[d.id-columns-1];
      const a = samples[b.id-1];
      clip([a,c,b]);
      clip([b,c,d]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(parent,geometry,sculptedSnow,0,0,0);
}

function snowRipples(x,z,phase) {
  return .52*Math.sin(8*x+3.8*z+phase)*Math.cos(4.9*z-phase) +
    .29*Math.sin(15*x-6*z-phase*1.7) + .19*Math.cos(23*x+13*z+phase);
}
function driftShape(distance) {
  return Math.exp(-(distance**2));
}


function roof(parent, w, d, y, rise, color, options = {}) {
  const center = group(parent,options.x ?? 0,y,options.z ?? 0);
  const half = w/2 + (options.overhang ?? .18);
  const depth = d + (options.rake ?? .32);
  const offset = options.ridge ?? 0;
  const peak = rise;
  const grade = options.grade ?? 0;
  const phase = options.phase ?? 0;
  const snowHeight = options.snow ?? .14;
  const gable = options.gable;
  const retention = options.guards ?? false;
  const clamp = THREE.MathUtils.clamp;
  function heightAt(x) {
    if (grade) return peak * clamp((1 + grade*x/half)/2,0,1);
    return peak * (1 - clamp(Math.abs(x-offset) / (half - Math.sign(x-offset)*offset),0,1));
  }

  if (gable) {
    const profile = new THREE.Shape();
    for (const [i, x] of [-w/2,offset,w/2].entries()) {
      if (!i) profile.moveTo(x,-.045);
      profile.lineTo(x,heightAt(x)-.023);
    }
    profile.lineTo(w/2,-.045);
    profile.closePath();
    mesh(center,new THREE.ExtrudeGeometry(profile,{ depth:d,bevelEnabled:false }),
      gable,0,0,-d/2);
  }

  for (const [left,right] of grade ? [[-half,half]] : [[-half,offset],[offset,half]]) {
    const lo = heightAt(left);
    const hi = heightAt(right);
    const angle = Math.atan2(hi-lo,right-left);
    const length = Math.hypot(right-left,hi-lo);
    const sheet = group(center,(left+right)/2,(lo+hi)/2,0);
    sheet.rotation.z = angle;
    box(sheet,color,0,-.046,0,length,.092,depth);
    for (const z of [-depth/2,depth/2]) {
      box(sheet,roofEdge,0,-.057,z,length+.022,.095,.045);
    }
    for (let i = 1; i < Math.ceil(depth/.36); i++) {
      box(sheet,roofSeam,0,.010,-depth/2+i*.35,length-.018,.020,.017);
    }
  }

  const dripSides = grade ? [-grade] : [-1,1];
  for (const side of dripSides) {
    box(center,roofEdge,side*(half+.013),heightAt(side*half)-.09,0,.065,.071,depth+.043);
    if (retention) {
      for (const z of [-depth*.34,0,depth*.34]) {
        const x = side * (half*.83);
        const beamY = heightAt(x) + .05;
        rod(center,roofEdge,[x,beamY-.073,z],[x,beamY+.055,z],.018);
      }
      const x = side * (half*.83);
      box(center,roofEdge,x,heightAt(x)+.103,0,.044,.038,depth*.85);
    }
  }


  const windward = Math.sin(phase*2.71+.62)>0 ? 1 : -1;
  const main = depth>5;
  const exposure = .79 + .13*Math.cos(phase*4.1);
  windblownSnow(center,[-half,half,-depth/2,depth/2],heightAt,(x,z)=>{
    const along = z/depth+.5;
    const fall = grade ? .5-grade*x/(2*half)
      : Math.abs(x-offset)/(half-Math.sign(x-offset)*offset);
    const upwind = grade ? 1-fall : (x-offset)*windward/half;
    const lee = grade ? fall : -upwind;
    const texture = snowRipples(x,z,phase);
    const end = depth/2-Math.abs(z);
    const span = half-Math.abs(x);
    const freshness = snowHeight*(.51+.13*Math.sin(5.5*along+phase)+.15*texture);
    const lift = snowHeight*.49*driftShape((lee-.58)/.30);
    const gustCenter = (main ? .39 : .45)+.18*Math.sin(phase*3.9);
    const trail = gustCenter+.064*Math.sin(7.5*fall+phase);
    const patch = driftShape((along-trail)/(main?.104:.16))*driftShape((upwind-.46)/.34);
    const smaller = driftShape((along-.82+.052*Math.cos(phase))/ .108) *
      driftShape((upwind-.22-.10*Math.cos(phase))/.17);
    const secondary = main ? .98 : .45+.96*Math.sin(phase*2.27)**2;
    const channelWidth = main ? .093 : .066;
    const channel = Math.max(0, Math.min(1,(upwind-.35)/.44)) *
      driftShape((along-trail+.019*Math.cos(fall*13))/channelWidth);
    const cut = main ? 1.12 : .28+.56*Math.cos(phase*2.8)**2;
    const erosion = snowHeight*exposure*(1.54*patch+secondary*smaller+cut*channel);
    const lip = .043+.057*Math.sin(11*along+phase)+.034*texture;
    const exposedEave = retention ? half*(.168+.030*Math.sin(16*along+phase))
      : half*(.051+.047*Math.max(upwind,0));
    const pullback = (exposedEave+lip-span)*1.24;
    const rake = (.033+.023*texture - end)*.69;
    const retained = retention ? .084*driftShape((fall-.765)/.067) *
      (.68+.32*Math.cos(along*18+phase)**2) : 0;
    const obstruction = options.vent ? .060 *
      driftShape((x-options.vent[0])/.32)*driftShape((z-options.vent[1])/.44) : 0;
    return Math.min(freshness+lift-erosion+retained+obstruction,-pullback,-rake);
  }, main?88:56, main?136:67);
  return center;
}

function flatRoof(parent, w, d, y, color, phase) {
  const head = group(parent,0,y,0);
  box(head,color,0,.009,0,w+.10,.104,d+.10);
  // A low parapet stops the drift. The snow is lower in the open center.
  for (const side of [-1,1]) {
    box(head,color,side*(w/2-.005),.131,0,.100,.205,d+.087);
    box(head,roofEdge,side*(w/2-.005),.235,0,.129,.037,d+.103);
    box(head,color,0,.131,side*(d/2-.009),w-.03,.205,.101);
    box(head,roofEdge,0,.235,side*(d/2-.009),w+.102,.037,.128);
  }

  const width = w/2-.056;
  const length = d/2-.061;
  windblownSnow(head,[-width,width,-length,length],()=>.061,(x,z)=>{
    const u = .5+x/(2*width);
    const v = .5+z/(2*length);
    const waves = snowRipples(x,z,phase);
    const wallDrift = .103*driftShape((u-.10)/.18)+.087*driftShape((v-.86)/.19);
    const bare = .110*driftShape((u-.63+.12*Math.sin(v*7))/.31)*driftShape((v-.33)/.23);
    const bareCorner = .111*driftShape((u-.87)/.22)*driftShape((v-.12)/.24);
    return .053+wallDrift-bare-bareCorner+.027*waves;
  },63,53);
}

function leanTo(parent, x, y, z, w, d, color, phase) {
  const hood = group(parent,x,y,z);
  hood.rotation.y = Math.PI/2;
  roof(hood,d,w,0,.118,color,{ grade:1,overhang:.018,rake:.044,snow:.079,phase });
  return hood;
}

const mainRoof = stage('邮局主屋顶与屋檐雪', -.85, .24, -.17, 3.66, 1.55, -.33);
const transverse = group(mainRoof, 0, 0, -.06);
transverse.rotation.y = Math.PI / 2;
roof(transverse, 4.56, 7.37, 3.24, .66, roofBlue,
  { gable: cream, guards:true, snow:.158, phase:1.18, vent:[.91,2.19] });
const chimney = diffuse(0x8a959a);
box(mainRoof, chimney, 2.15, 3.76, -.82, .39, .79, .39);
leanTo(mainRoof,2.15,4.158,-.82,.39,.37,chimney,1.08);

const porch = stage('三角门廊与邮局招牌', -.85, .24, -.17, 3.13, 1.35, .23);
roof(porch, 2.36, .66, 2.78, .67, roofBlue,
  { x:-2.14, z:2.23, gable:cream, snow:.102, phase:2.05, overhang:.146, rake:.21 });

for (let i = 0; i < 5; i++) {
  const w = 1.87 - .34 * i;
  box(porch, facadeBand, -2.14, 2.89 + i * .10, 2.572, w, .025, .023);
}
box(porch, trim, -2.14, 2.596, 2.282, 2.39, .43, .18);
lettering(porch, -2.14, 2.595, 2.38, 2.31, .41,
  [['小樽豊川郵便局', .31, .48], ['P O S T   O F F I C E', .77, .29, 600]], '#263843');
for (const x of [-3.26, -1.04]) {
  box(porch, white, x, 1.38, 2.51, .125, 2.45, .125);
  box(porch, trim, x, .22, 2.51, .18, .18, .18);
}
const warmGlow = diffuse(0xffe1a1, { emissive: 0xffb95d, emissiveIntensity: 1.35 });
for (const x of [-3.13, -.95]) {
  box(porch, iron, x, 2.20, 2.26, .09, .17, .09);
  oval(porch, warmGlow, x, 2.18, 2.34, .082, .10, .074);
}


// Interior fixtures are placed close to the picture windows so their silhouettes
// and the cat remain legible from the initial elevated exterior view.
const fixtures = stage('暖光室内与邮务陈设', -.85, .24, -.17, 2.45, 1.38, -.19);
const metal = diffuse(0xb9c6c5, { metalness: .76, roughness: .22 });
const counterGreen = diffuse(0x658e83, { emissive: 0x2e4b3a, emissiveIntensity: .14 });
const paper = diffuse(0xffedd0);
const parcel = diffuse(0xb58956);
const amber = diffuse(0xbe6631);
const bottleColors = [diffuse(0x4f8783), diffuse(0x8c9b55), diffuse(0xa66255), diffuse(0xd9aa72), white];
softBox(fixtures, counterGreen, 1.31, .58, 1.37, 3.38, 1.03, .75, .07);
softBox(fixtures, metal, 1.31, 1.108, 1.37, 3.58, .12, .92, .055);
box(fixtures, white, 1.31, .87, 1.753, 3.23, .052, .018);
for (const x of [-.17,.63,1.43,2.23]) {
  box(fixtures, wood, x + .28, .56, 1.752, .67, .54, .035);
}
for (const z of [-1.73, -.39]) {
  softBox(fixtures, wood, -2.46, .64, z, 1.53, 1.16, .50, .045);
  box(fixtures, metal, -2.46, 1.24, z, 1.63, .09, .58);
}
box(fixtures, darkWood, 1.13, 1.36, -1.81, 4.19, 2.56, .23);
for (const y of [.19,.68,1.17,1.66,2.15,2.63]) {
  box(fixtures, wood, 1.13, y, -1.62, 4.26, .072, .56);
}
for (const x of [-.998,.43,1.84,3.26]) {
  box(fixtures, wood, x, 1.42, -1.62, .065, 2.46, .56);
}
for (let i = 0; i < 34; i++) {
  const row = Math.floor(i / 9);
  const x = -.79 + (i % 9) * .45 + range(-.054,.054);
  const y = .23 + row * .49;
  if (i % 3 === 0) {
    const height = range(.15,.30);
    box(fixtures, parcel, x, y + height / 2, -1.55, .31, height, .36);
    box(fixtures, paper, x, y + height / 2, -1.364, .12, .069, .012);
  } else {
    const height = range(.12,.31);
    const color = bottleColors[i % bottleColors.length];
    rod(fixtures, color, [x,y,-1.51], [x,y + height,-1.51], .083);
    rod(fixtures, white, [x,y + height,-1.51], [x,y + height + .047,-1.51], .048);
    box(fixtures, paper, x, y + height * .51, -1.426, .10, .056, .012);
  }
}
for (let i = 0; i < 6; i++) {
  const paperSheet = box(fixtures, i % 2 ? paper : white, -.11, 1.176 + i * .014, 1.45,
    .32, .014, .27);
  paperSheet.rotation.y = range(-.12,.12);
}
box(fixtures, dark, 2.53, 1.20, 1.28, .41, .065, .23);
const terminal = box(fixtures, dark, 2.53, 1.408, 1.21, .46, .32, .07);
terminal.rotation.x = -.18;
box(fixtures, diffuse(0x718c8b), 2.53, 1.418, 1.253, .36, .205, .011).rotation.x = -.18;
rod(fixtures, amber, [2.8,1.17,1.58], [2.8,1.30,1.58], .062);
for (let i = 0; i < 4; i++) {
  rod(fixtures, i % 2 ? dark : wood, [2.78+i*.013,1.25,1.58],
    [2.77+i*.020,1.42 + i*.021,1.58], .011);
}
lettering(fixtures, -.75, 2.13, -1.315, .35, .37,
  [['郵便', .30, .33], ['POST', .72, .23]], '#943f2c', '#f1e4ca');
for (const x of [-2, .96, 2.21]) {
  box(fixtures, iron, x, 2.98, .41, .053, .2, .053);
  softBox(fixtures, warmGlow, x, 2.83, .41, x === -2 ? .81 : .98, .11, .26, .05);
  const light = new THREE.PointLight(0xffc37b, 16, 5.3, 1.72);
  light.position.set(x, 2.53, .65);
  fixtures.add(light);
}
const warmBounce = new THREE.PointLight(0xffb975, 2, 3.2, 2);
warmBounce.position.set(1.18, 1.63, 1.88);
fixtures.add(warmBounce);

const catStage = stage('柜台上呼吸的橘白猫', .31, 1.413, 1.34, 3.24, 1.2, .20);
const cat = group(catStage);
cat.rotation.y = .23;
const ginger = diffuse(0xdd863e, { roughness: 1, emissive: 0x7c3c13, emissiveIntensity: .18 });
const marmalade = diffuse(0xaa562a);
const fur = diffuse(0xffeed2, { roughness: 1, emissive: 0x956133, emissiveIntensity: .16 });
const earPink = diffuse(0xd98f78);
const nose = diffuse(0xae6758);
const catBody = group(cat, -.11, .208, -.11);
oval(catBody, ginger, -.06, .02, -.035, .43, .231, .267);
oval(catBody, fur, .045, -.068, .045, .352, .149, .229);
oval(cat, fur, .155, .098, .13, .25, .105, .166);
oval(cat, fur, .085, .065, .356, .159, .066, .102);
oval(cat, fur, .30, .063, .338, .138, .065, .104);
const head = group(cat, .21, .255, .21);
oval(head, ginger, 0, 0, 0, .243, .208, .198);
oval(head, fur, .006, -.101, .102, .187, .113, .128);
oval(head, fur, -.015, -.015, .17, .067, .145, .048).rotation.z = -.15;
for (const side of [-1, 1]) {
  const ear = triangle(head, ginger, side * .147, .102, -.031, .155, .158, .096);
  ear.rotation.z = -side * .23;
  const inner = triangle(head, earPink, side * .148, .126, .068, .091, .101, .008);
  inner.rotation.z = -side * .23;
  oval(head, fur, side * .049, -.077, .187, .068, .055, .051);
  tube(head, darkWood, [[side * .060,.005,.198],[side * .111,-.005,.203],[side * .155,.009,.174]], .009);
  for (let i = 0; i < 3; i++) {
    tube(head, fur, [[side*.085,-.076+i*.025,.211],
      [side*.182,-.081+i*.036,.226],[side*.277,-.09+i*.052,.214]], .0026);
  }
  tube(head, marmalade, [[side*.073,.174,.082],[side*.099,.137,.153],[side*.113,.106,.172]], .011);
}
oval(head, nose, 0, -.057, .236, .027, .014, .011);
tube(head, darkWood, [[-.033,-.096,.229],[0,-.090,.238],[.034,-.096,.229]], .005);
tube(cat, ginger, [[-.44,.16,-.243],[-.59,.111,-.184],[-.58,.078,.009],[-.45,.069,.161],[-.30,.068,.195]], .065);
tube(cat, fur, [[-.39,.070,.182],[-.34,.070,.194],[-.29,.067,.195]], .062);
for (let i = 0; i < 4; i++) {
  const x = -.27 + i * .108;
  tube(catBody, marmalade, [[x,.202,-.117],[x+.033,.235,-.035],[x+.06,.186,.112],[x+.048,.122,.181]], .012);
}

const postalRed = diffuse(0xc83634);
const redDark = diffuse(0x973939);
const mailbox = stage('积雪红色日式邮筒', -.01, 0, 3.25, 3.21, 1.14, .41);
softBox(mailbox, ink, 0, .29, 0, .155, .58, .18, .036);
softBox(mailbox, postalRed, 0, .91, 0, .60, .82, .42, .064);
softBox(mailbox, redDark, 0, .993, .213, .46, .38, .046, .02);
box(mailbox, white, 0, 1.116, .242, .404, .075, .029);
box(mailbox, dark, 0, 1.106, .263, .34, .024, .013);
box(mailbox, iron, 0, .975, .244, .36, .14, .016);
lettering(mailbox, 0, .719, .219, .35, .28, [['〒',.33,.70], ['POST',.80,.23]], '#fff4d8');
bank(mailbox, 0, 1.303, 0, .52, .09, .38, 5);
bank(mailbox, .045, .019, -.045, .74, .15, .70, 5);

const wayfinding = stage('邮局停车指示牌和冬日海报', 2.43, 0, 2.27, 3.52, 1.04, -.19);
box(wayfinding, trim, 0, 1.36, 0, .34, 2.72, .24);
box(wayfinding, diffuse(0xd88643), 0, 1.49, .125, .283, 2.34, .022);
lettering(wayfinding, 0, 1.52, .139, .275, 2.23,
  [['〒',.10,.12], ['郵',.27,.105], ['便',.39,.105], ['局',.51,.105], ['P',.69,.12], ['→',.87,.116]], '#fff5de');
oval(wayfinding, snow, 0, 2.73, 0, .205, .058, .145);
const board = group(wayfinding, -1.24, 0, .57);
box(board, iron, 0, .50, 0, .071, 1.00, .10);
softBox(board, diffuse(0x647d8d), 0, .94, 0, .62, .87, .14, .055);
lettering(board, 0, .94, .073, .51, .73, [['雪の小樽', .21, .15], ['OTARU', .49, .18], ['HOKKAIDO', .76, .09]], '#f1f6fa', '#598ba7');
bank(board, 0, 1.38, 0, .58, .062, .16, 4);

const blueWindow = diffuse(0x526f80, { roughness: .27, metalness: .18 });
const frameBlue = diffuse(0xbbcbd2);
const warmWindow = diffuse(0xf6c98a, { emissive: 0xab662f, emissiveIntensity: .42 });
const houseColors = [0x839ea5,0xa3a998,0xb99888,0xa0b4c1,0xaeb8bb,0xbac6ce];
function house(index, x, z, w, d, h, elevation, color, options = {}) {
  const home = stage('覆雪民居 ' + index, x, elevation, z, 1.62 + index * .20, 1.35,
    index % 2 === 0 ? .31 : -.29);

  const wall = diffuse(color);
  const line = diffuse(new THREE.Color(color).multiplyScalar(.80));
  const frame = frameBlue;
  const darkPane = blueWindow;
  const bottom = .115;
  softBox(home, frame, 0, .12, 0, w + .11, .24, d + .11, .052);
  box(home, wall, 0, h / 2 + bottom, 0, w, h, d);
  for (let y = .29; y < h; y += .155) {
    box(home, line, 0, y, d / 2 + .01, w, .014, .015);
    for (const side of [-1, 1]) {
      box(home, line, side * (w / 2 + .008), y, 0, .012, .014, d);
    }
  }
  const upper = h > 2.2;
  for (const side of [-1,1]) {
    windowFrame(home, side * w * .251, h * (upper ? .70 : .61), d / 2 + .021,
      w * .29, upper ? .65 : .51, 2, 2,
      { opaque: index === 1 && side === -1 ? warmWindow : darkPane, border: frame });
    if (upper) {
      windowFrame(home, side * w * .24, h * .28, d / 2 + .022,
        w * .26, .49, 2, 1, { opaque: darkPane, border: frame });
    }
    windowFrame(home, side * (w / 2 + .013), h * .65, -.22, d * .32, .50,
      2, 1, { angle: side * Math.PI / 2, opaque: darkPane, border: frame });
  }
  box(home, darkPane, w * .29, .52, d / 2 + .048, .36, .80, .05);
  box(home, frame, w * .29, .18, d / 2 + .17, .5, .13, .33);
  leanTo(home, w * .29, 1.01, d / 2 + .17, .56, .32, roofBlue, options.phase);
  roof(home, w, d, h + bottom, options.rise, index % 2 ? diffuse(0x645b67) : roofBlue, {
    gable: wall, phase:options.phase, snow:.139, guards:index===1
  });
  if (index === 1 || index === 3) {
    rod(home, iron, [w*.29,h+.08,-.32], [w*.29,h+1.27,-.32], .022);
    rod(home, iron, [w*.29-.30,h+1.12,-.32], [w*.29+.30,h+1.12,-.32], .016);
    for (let i = -1; i < 2; i++) {
      rod(home, iron, [w*.29+i*.19,h+1.12,-.49], [w*.29+i*.19,h+1.12,-.15], .011);
    }
  }
  return home;
}



const balconyRail = diffuse(0x5d6b73);
const aluminiumFrame = diffuse(0xe1e3dd);
const timberSiding = diffuse(0x786762);
const stormGlass = diffuse(0x547082, { roughness:.32, metalness:.15 });

function homeWindow(parent, layout) {
  const { x,y,z,w,h,cols = 2,rows = 1,angle = 0,glass = stormGlass,border = aluminiumFrame } = layout;
  return windowFrame(parent,x,y,z,w,h,cols,rows,{ angle,opaque:glass,border,rails:layout.rails });
}

function balcony(parent, x, y, front, w, d, wall, style) {
  box(parent,wall,x,y,front+d/2-.045,w,.127,d+.1);
  const lip = style === 'solid' ? .30 : .39;
  const frontEdge = front+d-.047;
  // Deck snow is shallow next to the wall, with a line of drift behind the railing.
  roofSnow(parent,(u,v,boundary) => {
    const edge = Math.min(u,1-u,v,1-v);
    const drift = .012 + .045*Math.exp(-((v-.88)**2)/.032);
    return [x+(u-.5)*(w-.10), y+.066+(boundary?0:drift*Math.min(1, edge/.071)),
      front+.025+v*(d-.065)];
  },20,12);
  if (style === 'solid') {
    box(parent,wall,x,y+lip/2+.065,frontEdge,w,.30,.083);
    box(parent,roofEdge,x,y+lip+.066,frontEdge,w+.033,.031,.108);
  } else {
    const material = style === 'wood' ? timberSiding : balconyRail;
    const railBase = y+.11;
    const count = Math.floor(w/(style === 'wood' ? .113 : .14));
    for (let i = 0; i <= count; i++) {
      const railX = x + (i/count-.5)*(w-.068);
      box(parent,material,railX,railBase+.156,frontEdge,style==='wood'?.037:.018,.34,.027);
    }
    box(parent,material,x,railBase+.32,frontEdge,w,.037,.044);
    box(parent,material,x,railBase+.042,frontEdge,w,.027,.032);
  }
  for (const edge of [-1,1]) {
    const railX = x+edge*(w/2-.035);
    box(parent,balconyRail,railX,y+lip+.045,front+d*.5,.027,.035,d-.035);
    box(parent,balconyRail,railX,y+.22,frontEdge,.046,.348,.046);
  }
}

function utilityBox(parent, x, y, z) {
  const unit = group(parent,x,y,z);
  softBox(unit,aluminiumFrame,0,0,0,.37,.245,.129,.024);
  for (let i = -2; i <= 2; i++) {
    box(unit,balconyRail,0,i*.030,.068,.253,.008,.009);
  }
  box(unit,roofEdge,0,-.139,0,.43,.044,.16);
}

function hillsideHome(index,x,z,w,d,h,elevation,design) {
  const home = stage('覆雪民居 ' + index,x,elevation,z,1.62+index*.20,1.35,index%2===0?.26:-.25);
  const wall = diffuse(design.color);
  const darkSiding = diffuse(design.accent);
  const sheetMetal = diffuse(design.roofColor);
  const outside = d/2;
  const fill = .12;
  const top = h+fill;
  softBox(home,frameBlue,0,.106,0,w+.105,.21,d+.098,.046);
  box(home,wall,0,h/2+fill,0,w,h,d);
  box(home,darkSiding,0,design.belt,0,w+.049,.117,d+.049);
  for (const side of [-1,1]) {
    const wallSide = side*(w/2+.009);
    for (let y=.35; y<top-.22; y+=design.pitch) {
      box(home,darkSiding,wallSide,y,0,.019,.012,d-.026);
    }
    box(home,darkSiding,wallSide,top*.49,-outside+.095,.036,top*.91,.076);
  }
  for (const [y,zOffset] of [[h*.39,.21],[h*.73,-.16]]) {
    homeWindow(home,{x:w/2+.013,y,z:zOffset,w:d*.29,h:.32,angle:Math.PI/2,cols:2});
    homeWindow(home,{x:-w/2-.013,y,z:-zOffset,w:d*.27,h:.39,angle:-Math.PI/2});
  }
  for (const rearWindow of design.rear) {
    const [x,y,w,h,cols] = rearWindow;
    homeWindow(home,{x,y,z:-outside-.017,w,h,cols,angle:Math.PI});
  }
  for (const [x,y,width,height,cols,rows] of design.windows) {
    homeWindow(home,{ x,y,z:outside+.014,w:width,h:height,cols,rows });
  }

  if (design.projectingBay) {
    const bay = design.projectingBay;
    const [x,y,w,h,d] = bay;
    const z = outside+d/2;
    box(home,aluminiumFrame,x,y,z,w,h,d);
    homeWindow(home,{x,y,z:outside+d+.014,w:w-.10,h:h-.16,cols:3,rows:2,glass:blueWindow});
    for (const side of [-1,1]) {
      homeWindow(home,{x:x+side*(w/2+.009),y,z,w:d*.81,h:h-.19,cols:1,angle:side*Math.PI/2});
    }
    box(home,darkSiding,x,y-h/2-.028,z,w+.13,.071,d+.14);
    leanTo(home,x,y+h/2,z,w+.10,d+.11,sheetMetal,index);
  }
  if (design.balcony) {
    balcony(home,...design.balcony.slice(0,2),outside,...design.balcony.slice(2,4),
      darkSiding,design.balcony[4]);
  }
  if (design.entry) {
    const [x,y] = design.entry;
    homeWindow(home,{x,y,z:outside+.017,w:.40,h:.78,cols:1,rows:2,border:darkSiding});
    box(home,frameBlue,x,.135,outside+.10,.54,.086,.29);
    leanTo(home,x,y+.43,outside+.14,.62,.34,sheetMetal,index*.74);
  }
  if (design.utility) utilityBox(home,design.utility[0],design.utility[1],outside+.062);

  if (design.form === 'parapet') {
    flatRoof(home,w,d,top,sheetMetal,index);
    box(home,roofEdge,.59,top+.093,-.35,.30,.095,.26);
    rod(home,roofEdge,[.59,top+.12,-.35],[.59,top+.43,-.35],.047);
    box(home,sheetMetal,.59,top+.43,-.35,.168,.055,.145);
  } else {
    const ridge = group(home,0,0,0);
    if (design.cross) ridge.rotation.y = Math.PI/2;
    roof(ridge,design.cross?d:w,design.cross?w:d,top,design.rise,sheetMetal,{
      gable:wall,grade:design.form==='shed'?design.grade:0,ridge:design.offset,
      guards:design.guards,snow:design.snow,phase:index*.71,overhang:.133,rake:.19
    });
  }
  return home;
}

const stone = diffuse(0x8395a1);
const mortar = diffuse(0xb2c3cc);
const hillside = stage('街区后方的阶梯雪坡', 0, 0, 0, .65, 1.32);

function terrace(outline, elevation, exposedEdges) {
  const profile = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const retaining = new THREE.ExtrudeGeometry(profile, {
    depth: elevation - .12, bevelEnabled: false
  });
  mesh(hillside, retaining, mortar, 0, .015, 0).rotation.x = -Math.PI / 2;
  const cap = new THREE.ExtrudeGeometry(profile, {
    depth: .075, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .045, bevelThickness: .043
  });
  mesh(hillside, cap, snow, 0, elevation - .096, 0).rotation.x = -Math.PI / 2;

  for (const [i, j] of exposedEdges) {
    const [x1, z1] = outline[i];
    const [x2, z2] = outline[j];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.hypot(dx, dz);
    const face = group(hillside, (x1 + x2) / 2, 0, (z1 + z2) / 2);
    face.rotation.y = -Math.atan2(dz, dx);
    const outward = .022;
    for (let row = 0, y = .12; y < elevation - .17; row++, y += .19) {
      for (let x = -length / 2 + .21 + (row % 2) * .16; x < length / 2 - .16; x += .39) {
        box(face, stone, x, y + range(-.012, .012), outward, range(.30,.35), .157, .046);
      }
    }
    bank(face, 0, elevation - .046, .015, length * .92, .044, .16, Math.max(3, Math.ceil(length * 2)));
  }
}

terrace([[-8.78,-3.68],[-5.36,-3.77],[-4.21,-4.04],[1.92,-4.17],
  [1.92,-8.76],[-8.78,-8.76]], .74, [[0,1],[1,2],[2,3]]);
terrace([[2.83,-4.55],[5.13,-4.50],[6.10,-4.75],[8.76,-4.84],
  [8.76,-8.76],[2.83,-8.76]], 1.03, [[0,1],[1,2],[2,3]]);
terrace([[-5.34,-6.83],[-1.03,-7.04],[1.83,-6.98],[2.20,-7.27],
  [2.20,-8.76],[-5.34,-8.76]], 1.64, [[0,1],[1,2],[2,3]]);
terrace([[2.83,-6.91],[5.43,-6.73],[6.86,-6.41],[8.76,-6.47],
  [8.76,-8.76],[2.83,-8.76]], 1.96, [[0,1],[1,2],[2,3]]);

const steps = group(hillside, 2.33, 0, -3.64);
const stairStone = diffuse(0xa8b9c4);
for (let i = 0; i < 12; i++) {
  const h = .134 * (i + 1);
  const z = -.308 * i;
  box(steps, stairStone, 0, h / 2, z, .86, h, .311);
  softBox(steps, snowBlue, 0, h + .012, z, .86, .039, .294, .015);
}
box(hillside, snowBlue, 2.33, .815, -7.53, 1.04, 1.64, .78);
for (const x of [-.425,.425]) {
  for (const i of [0, 4, 8, 11]) {
    rod(steps, iron, [x,.134*(i+1),-.308*i], [x,.134*(i+1)+.46,-.308*i], .021);
  }
  rod(steps, iron, [x,.59,0], [x,2.065,-3.39], .023);
}


house(0,-6.43,-.82,3.09,3.32,2.03,.07,houseColors[0],{ rise:.71,phase:.72 });
house(1,6.93,-2.56,2.82,3.10,2.39,.08,houseColors[1],{ rise:.57,phase:3.12 });

hillsideHome(2,-6.82,-5.51,2.67,2.57,2.17,.75,{
  color:0xbf9d89,accent:0x8a746b,roofColor:0x685060,
  form:'gable',cross:true,rise:.53,offset:-.21,snow:.128,guards:true,belt:1.14,pitch:.166,
  balcony:[-.30,1.19,1.65,.40,'wood'],entry:[.83,.57],utility:[-.90,.56],
  windows:[[-.30,1.68,1.33,.83,2,1],[-.73,.67,.67,.42,2,1],[.83,1.77,.43,.34,1,1]],
  rear:[[-.51,1.63,.97,.49,2],[.61,.72,.68,.51,2]]
});
house(3,-2.84,-5.47,2.51,2.02,1.97,.75,houseColors[3],{ rise:.61,phase:1.83 });
house(4,.41,-5.59,2.18,1.87,1.72,.75,houseColors[4],{ rise:.49,phase:3.74 });

const houseByLane = hillsideHome(5,4.66,-5.71,2.35,1.74,2.13,1.04,{
  color:0xa6b5b0,accent:0x73898b,roofColor:0x526876,
  form:'shed',cross:true,grade:1,rise:.40,snow:.119,belt:1.02,pitch:.205,
  balcony:[-.43,1.12,1.12,.32,'solid'],entry:[.66,.54],
  windows:[[-.43,1.55,.90,.74,2,1],[.71,1.69,.24,.43,1,1],[.34,1.69,.24,.43,1,1],[-.53,.62,.72,.29,2,1]],
  rear:[[-.47,.78,.70,.48,2],[.57,1.61,.76,.56,2]]
});

hillsideHome(6,7.34,-7.72,2.43,1.65,2.42,1.97,{
  color:0xb5bdca,accent:0x8898a9,roofColor:0x5c6479,
  form:'gable',rise:.44,snow:.11,belt:1.31,pitch:.193,
  balcony:[.44,1.36,1.15,.38,'metal'],projectingBay:[-.62,1.80,.74,.66,.15],
  windows:[[.44,1.78,.79,.72,2,1],[-.57,.72,.78,.43,2,1],[.59,.67,.53,.55,1,1]],
  rear:[[-.54,.63,.63,.44,2],[.52,1.89,.86,.49,2]]
});

hillsideHome(7,.25,-7.91,2.31,1.46,3.20,1.65,{
  color:0x9eadb7,accent:0x6c8090,roofColor:0x596977,
  form:'shed',grade:-1,rise:.47,snow:.125,belt:1.66,pitch:.234,
  projectingBay:[.34,2.20,1.26,.88,.29],balcony:[-.60,1.72,.57,.21,'metal'],
  windows:[[-.60,2.09,.37,.65,1,1],[-.63,.81,.58,.57,2,1],[.54,.78,.78,.48,2,1],[-.56,2.91,.49,.265,2,1]],
  rear:[[-.51,2.51,.58,.63,2],[.58,1.79,.56,.59,2],[-.56,.72,.52,.37,2]]
});

hillsideHome(8,-3.11,-7.93,2.58,1.44,2.61,1.65,{
  color:0xc8c6bb,accent:0x9a9b90,roofColor:0x87939a,
  form:'parapet',belt:1.38,pitch:.239,
  balcony:[.06,1.40,1.94,.37,'metal'],utility:[.89,2.13],
  windows:[[-.49,1.88,.74,.84,2,1],[.52,1.88,.67,.84,2,1],[-.74,.69,.63,.52,2,1],[.32,.74,.80,.44,2,1]],
  rear:[[-.63,.88,.61,.41,2],[.54,1.96,.96,.57,3]]
});

const tireRubber = diffuse(0x25303b);
const tireEdge = diffuse(0x343e49);
const wheelSilver = diffuse(0xaabdc4, { metalness: .40, roughness: .32 });
const wheelInset = diffuse(0x627987, { metalness: .34, roughness: .41 });
const carSeal = diffuse(0x233743, { roughness: .53, side: THREE.DoubleSide });
const carGlass = diffuse(0x38566a, { metalness: .24, roughness: .21, side: THREE.DoubleSide });
const carLens = diffuse(0xe6ecdd, { metalness: .14, roughness: .25 });
const carBrake = diffuse(0xad3d3f, { roughness: .3 });
const bodyGap = diffuse(0x657680);
const carSnow = diffuse(0xecf6ff, { side: THREE.DoubleSide });
const interpolate = THREE.MathUtils.lerp;

const hatchProfile = [
  [-1.16,.370,.454,.300,.455],[-1.115,.508,.543,.375,.577],
  [-1.035,.571,.614,.415,.718],[-.929,.585,.645,.432,.959],
  [-.747,.594,.662,.460,1.171],[-.52,.595,.658,.475,1.225],
  [-.14,.591,.649,.474,1.230],[.233,.587,.639,.456,1.192],
  [.345,.588,.634,.444,1.149],[.543,.590,.623,.445,.911],
  [.705,.587,.604,.456,.704],[.924,.566,.578,.441,.646],
  [1.067,.510,.532,.398,.589],[1.133,.423,.467,.331,.469]
];
const vanProfile = [
  [-1.246,.410,.490,.321,.49],[-1.212,.534,.613,.426,.778],
  [-1.148,.569,.658,.444,1.063],[-1.04,.583,.678,.472,1.288],
  [-.889,.589,.682,.498,1.380],[-.59,.591,.676,.496,1.402],
  [-.10,.591,.674,.492,1.400],[.314,.590,.674,.480,1.384],
  [.506,.592,.673,.466,1.319],[.638,.596,.658,.461,1.108],
  [.787,.595,.633,.461,.788],[.968,.574,.610,.454,.693],
  [1.130,.529,.559,.400,.614],[1.193,.410,.473,.333,.476]
];

// Interpolate the cross sections while preserving the extrema at each station.
function stationAt(profile, z) {
  const last = profile.length - 1;
  const end = profile.findIndex(station => station[0] >= z);
  const index = end < 0 ? last - 1 : Math.max(0, end - 1);
  const before = profile[Math.max(0, index - 1)];
  const a = profile[index];
  const b = profile[index + 1];
  const after = profile[Math.min(last, index + 2)];
  const span = b[0] - a[0];
  const t = THREE.MathUtils.clamp((z - a[0]) / span, 0, 1);
  const t2 = t*t;
  const t3 = t2*t;
  return a.slice(1).map((value, column) => {
    const i = column + 1;
    const rise = (b[i] - value) / span;
    const slope = (u, v) => u * v > 0 ? 2 * u * v / (u + v) : 0;
    const entry = a === before ? rise : slope(rise, (value - before[i]) / (a[0] - before[0]));
    const exit = b === after ? rise : slope(rise, (after[i] - b[i]) / (after[0] - b[0]));
    return (2*t3 - 3*t2 + 1)*value + (t3 - 2*t2 + t)*span*entry +
      (-2*t3 + 3*t2)*b[i] + (t3 - t2)*span*exit;
  });
}

function carSurface(station, z, u) {
  const [width, belt, roofWidth, roof] = station;
  const t = Math.abs(u);
  if (t <= .74) return [Math.sign(u)*roofWidth*t/.74, roof - .034*(t/.74)**2, z];
  const shoulder = (t - .74) / .26;
  return [Math.sign(u)*interpolate(roofWidth, width, shoulder),
    interpolate(roof - .034, belt, shoulder**1.13), z];
}

function shellGeometry(profile, axles, wheelY) {
  const radial = 48;
  const longitudinal = 174;
  const first = profile[0][0];
  const last = profile.at(-1)[0];
  const vertices = [];
  const indices = [];
  const crossSections = radial + 9;
  for (let row = 0; row <= longitudinal; row++) {
    const z = interpolate(first, last, row / longitudinal);
    const section = stationAt(profile, z);
    const [width, belt] = section;
    const distance = Math.min(...axles.map(axle => Math.abs(z - axle)));
    const endTaper = Math.max(0, (Math.abs(z) - .92) * .23);
    const arch = Math.sqrt(Math.max(0, 1 - (distance / .251)**2));
    const low = interpolate(.189 + endTaper, wheelY + .254, arch);
    const flank = [
      [width-.112, low-.018], [width-.041, low-.002],
      [width-.012, low+.022], [width+.008, interpolate(low,belt,.45)]
    ];
    for (const [x,y] of flank) vertices.push(-x,y,z);
    for (let col = 0; col <= radial; col++) {
      vertices.push(...carSurface(section, z, -1 + 2 * col / radial));
    }
    for (let i = flank.length - 1; i >= 0; i--) vertices.push(...flank[i],z);

    if (row > 0) {
      for (let col = 0; col < crossSections; col++) {
        const a = (row - 1) * crossSections + col;
        const b = (row - 1) * crossSections + (col + 1) % crossSections;
        const c = a + crossSections;
        const d = b + crossSections;
        indices.push(a,c,b,b,c,d);
      }
    }
  }
  const startCap = vertices.length / 3;
  for (const z of [first, last]) {
    const [, belt] = stationAt(profile, z);
    vertices.push(0, belt*.75, z);
  }
  for (let i = 0; i < crossSections; i++) {
    const end = longitudinal * crossSections;
    const next = (i + 1) % crossSections;
    indices.push(startCap,i,next,startCap+1,end+next,end+i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Round-ended patches follow the same surface as the stamped body.
function surfacePatch(parent, material, sample, exponent = 7) {
  const vertices = sample(0, 0, 0);
  const indices = [];
  const steps = 64;
  const rings = 9;
  for (let ring = 1; ring <= rings; ring++) {
    const r = ring / rings;
    for (let i = 0; i < steps; i++) {
      const angle = 2 * Math.PI * i / steps;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      const stretch = (Math.abs(x)**exponent + Math.abs(y)**exponent)**(-1/exponent);
      vertices.push(...sample(x*r*stretch, y*r*stretch, r));
      const a = 1 + (ring-1)*steps + i;
      const b = 1 + (ring-1)*steps + (i+1)%steps;
      if (ring === 1) indices.push(0,b,a);
      else indices.push(a,a-steps,b,b,a-steps,b-steps);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const patch = mesh(parent, geometry, material, 0, 0, 0);
  patch.castShadow = material === carSnow;
  return patch;
}

function car(name, x, z, heading, paint, start, van = false) {
  const vehicle = stage(name, x, .026, z, start, 1.14, .38);
  vehicle.rotation.y = heading;
  const body = diffuse(paint, { roughness:.36, metalness:.23 });
  const trimDark = diffuse(van ? 0x486577 : 0x71595d, { roughness:.48 });
  const profile = van ? vanProfile : hatchProfile;
  const axles = van ? [-.797,.791] : [-.744,.700];
  const wheelY = .227;
  const surface = (z, u, raise = 0) => {
    const position = carSurface(stationAt(profile,z), z, u);
    position[0] += raise * Math.sign(u) * Math.abs(u)**3 * .86;
    position[1] += raise * (1 - Math.abs(u)**4 * .49);
    return position;
  };
  mesh(vehicle, shellGeometry(profile, axles, wheelY), body, 0, 0, 0);
  softBox(vehicle, tireEdge, 0,.230,0,.90,.138,van?2.22:2.03,.053);

  for (const side of [-1,1]) {
    const sideRanges = van
      ? [[-.997,-.329,-.988,-.35],[-.295,.075,-.311,.072],[.106,.475,.114,.682]]
      : [[-.827,-.393,-.928,-.385],[-.354,-.014,-.351,.015],[.027,.311,.049,.565]];
    for (const [roofStart, roofEnd, beltStart, beltEnd] of sideRanges) {
      const glazing = (margin, raised) => (u, v) => {
        const t = .5 + v * (.5 - margin);
        const low = interpolate(roofStart,beltStart,t);
        const high = interpolate(roofEnd,beltEnd,t);
        const z = interpolate(low, high, .5 + u * (.5 - margin));
        return surface(z, side * interpolate(.792,.962,t), raised);
      };
      surfacePatch(vehicle, carSeal, glazing(0,.013), 5);
      surfacePatch(vehicle, carGlass, glazing(.056,.018), 5);
    }

    for (const z of (van ? [-.329,.086,.688] : [-.388,.026,.561])) {
      const [width,belt] = stationAt(profile, z);
      tube(vehicle, bodyGap, [[side*(width+.005),belt+.006,z],[side*(width+.009),.534,z+.012],
        [side*(width+.008),.428,z+.012],[side*(width-.008),.353,z-.010]], .006);
    }
    for (const z of (van ? [-.402,.146] : [-.470,.066])) {
      const [width] = stationAt(profile,z);
      softBox(vehicle, trimDark, side*(width+.014),.592,z,.025,.026,.115,.012);
    }

    const mirrorZ = van ? .659 : .552;
    rod(vehicle, trimDark, [side*.560,.684,mirrorZ-.02],[side*.677,.754,mirrorZ], .035, .030);
    const mirror = softBox(vehicle, body, side*.695,.768,mirrorZ,.154,.092,.117,.041);
    mirror.rotation.y = side*.18;
    softBox(vehicle, carLens, side*.701,.768,mirrorZ-.055,.096,.052,.014,.006).rotation.y = side*.18;

    for (const axle of axles) {
      rod(vehicle, tireRubber, [side*.445,wheelY,axle],[side*.584,wheelY,axle], .222,.225,32);
      const tireShoulder = mesh(vehicle,new THREE.TorusGeometry(.196,.028,10,36),tireEdge,
        side*.581,wheelY,axle);
      tireShoulder.rotation.y = Math.PI / 2;
      rod(vehicle, wheelInset, [side*.584,wheelY,axle],[side*.601,wheelY,axle],.139,.139,28);
      const rim = mesh(vehicle,new THREE.TorusGeometry(.130,.013,8,28),wheelSilver,
        side*.601,wheelY,axle);
      rim.rotation.y = Math.PI / 2;
      for (let i = 0; i < 5; i++) {
        const angle = .25 + i * 2 * Math.PI / 5;
        const cy = Math.cos(angle);
        const sz = Math.sin(angle);
        rod(vehicle, wheelSilver, [side*.604,wheelY+.025*cy,axle+.025*sz],
          [side*.603,wheelY+.12*cy,axle+.12*sz], .019,.014,7);
      }
      rod(vehicle, wheelSilver, [side*.600,wheelY,axle],[side*.617,wheelY,axle],.049,.041,16);
    }
  }

  const glazing = (start, end, width, margin, raise) => (u,v) => {
    const t = .5 + v * (.5 - margin);
    const curvature = .038*u*u*(1 - t);
    return surface(interpolate(start,end,t) + curvature, u * width*(1-margin), raise);
  };
  const front = van ? [.494,.766] : [.377,.664];
  const rear = van ? [-1.154,-.967] : [-1.054,-.790];
  for (const [limits, width] of [[front,.882],[rear,.871]]) {
    surfacePatch(vehicle, carSeal, glazing(...limits,width,0,.014), 5);
    surfacePatch(vehicle, carGlass, glazing(...limits,width,.062,.022), 5);
  }

  const frontZ = profile.at(-1)[0] -.031;
  const rearZ = profile[0][0] + .028;
  softBox(vehicle, trimDark, 0,.31,frontZ+.016,.88,.155,.17,.058);
  softBox(vehicle, trimDark, 0,.313,rearZ-.012,.89,.126,.13,.048);
  softBox(vehicle, carSeal, 0,.391,frontZ+.051,.39,.125,.074,.030);
  for (let i = 0; i < 3; i++) {
    box(vehicle, wheelInset, 0,.365+i*.023,frontZ+.092,.297,.008,.014);
  }
  for (const side of [-1,1]) {
    const lamp = group(vehicle, side*.359,.505,frontZ-.025);
    lamp.rotation.y = side*.44;
    softBox(lamp, trimDark, 0,0,0,.240,.114,.114,.05);
    softBox(lamp, carLens, 0,.003,.050,.205,.078,.042,.019);
    box(lamp, white, -.013,.017,.073,.133,.014,.010);
    const rearLamp = group(vehicle, side*.412,van?.571:.512,rearZ+.028);
    rearLamp.rotation.y = -side*.43;
    softBox(rearLamp, carBrake, 0,0,0,.153,van?.190:.096,.091,.040);
    box(rearLamp, carLens, 0,-.022,-.048,.080,.020,.009);
  }
  lettering(vehicle,0,.316,frontZ+.109,.236,.093,[['22-11',.53,.66]],'#414948','#e7cf75');
  lettering(vehicle,0,.386,rearZ-.089,.236,.093,[['22-11',.53,.66]],'#414948','#e7cf75').rotation.y = Math.PI;

  const snowCover = (start,end,width,depth) => (u,v,r) => {
    const wave = 1 + .038*Math.sin(13*v+4*u)*r + .028*Math.cos(8*u-3*v)*r;
    const z = interpolate(start,end,.5 + v*wave*.5);
    return surface(z,u*width*wave,.010 + depth * Math.sqrt(Math.max(0,1-r*r)));
  };
  surfacePatch(vehicle, carSnow, snowCover(van?-.961:-.713,van?.489:.328,.742,.111), 5.5);
  surfacePatch(vehicle, carSnow, snowCover(van?.810:.708,van?1.135:1.065,.741,.055), 4.7);
  contact(vehicle,0,-.008,0,1.93,2.96,.80);
}

car('邮局旁覆雪轻型车', 4.09, .31, -.18, 0x7698a9, 3.08, true);
car('雪街边停放的私家车', -5.96, 5.30, Math.PI / 2 + .24, 0xa38183, 3.49);

const boundary = stage('覆雪挡墙与栏杆', 0, 0, 0, 3.96, 1.28);
for (const [x, z, length] of [[-5.96,2.61,3.87],[6.66,2.37,3.68]]) {
  box(boundary, mortar, x, .29, z, length, .56, .31);
  for (let row = 0; row < 3; row++) {
    for (let dx = -length / 2 + .24 + (row % 2) * .18; dx < length / 2 - .13; dx += .37) {
      box(boundary, stone, x + dx, .105 + row * .18, z + .16, .342, .15, .022);
    }
  }
  bank(boundary, x, .52, z, length * .96, .14, .39, 12);
}

const drifts = stage('街边松软雪堆', 0, 0, 0, 4.34, 1.43, -.12);
for (const [x,z,w,h,d] of [
  [-7.12, 2.97, 2.47,.39,1.13], [-4.48,3.31,2.45,.29,.86], [.84,3.64,2.78,.26,.71],
  [2.63,3.64,1.02,.32,.76], [6.88,3.35,3.14,.36,1.04], [8.18,1.80,1.13,.44,1.04],
  [-7.42,7.59,2.55,.35,.86], [-4.19,7.76,3.08,.32,.76], [-.99,7.81,3.03,.19,.71],
  [2.46,7.93,3.75,.31,.73], [6.27,7.63,3.69,.42,1.08], [-8.12,-3.23,1.1,.43,2.32],
  [-4.13,.4,.92,.48,2.60], [3.02,-3.21,1.23,.46,1.37],
  [5.62,-1.32,.94,.41,1.77], [8.13,-5.72,.97,.36,1.55]
]) {
  bank(drifts, x, .014, z, w, h, d);
  contact(drifts, x, .026, z, w * 1.4, d * 1.42, .39);
}


const cedarBark = diffuse(0x526057);
const cedarGreen = [diffuse(0x294e49),diffuse(0x365e53),diffuse(0x497264)];
const cedarSnow = [diffuse(0xe4eff7),snow,snow];

function crownLayer(parent, material, y, width, rise, phase, cover) {
  const vertices = [];
  const indices = [];
  const steps = 36;
  const rings = cover
    ? [[.79,-.027],[.96,.014],[1.027,.075],[.864,.317],[.624,.535],[.356,.827],[.117,1.012],[.001,1.04]]
    : [[.001,-.15],[.66,-.16],[.98,-.067],[1.0,.017],[.82,.28],[.59,.48],[.32,.77],[.001,.98]];
  for (let row = 0; row < rings.length; row++) {
    const [radius, height] = rings[row];
    for (let i = 0; i < steps; i++) {
      const angle = 2 * Math.PI * i / steps;
      const lobe = 1 + .088 * Math.sin(6 * angle + phase) +
        .052 * Math.cos(3 * angle + phase*.71) + .028 * Math.sin(11 * angle - phase);
      const drape = cover ? .044 * radius**3 * Math.cos(5 * angle + phase) : 0;
      const r = radius * width * lobe;
      vertices.push(Math.cos(angle) * r,
        y + rise * (height + radius * (.08 * Math.sin(7 * angle + phase) + drape)),
        Math.sin(angle) * r * .95);
      if (row > 0) {
        const a = (row - 1) * steps + i;
        const b = (row - 1) * steps + (i + 1) % steps;
        const c = a + steps;
        const d = b + steps;
        indices.push(a,c,b,b,c,d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material, 0, 0, 0);
}

function cedar(x, z, y, height, start, twist) {
  const tree = stage('覆雪雪松', x, y, z, start, 1.25, 0);
  const width = height * .309;
  rod(tree, cedarBark, [0,-.035,0], [0,height*.89,0], width*.14, width*.065);
  const layers = [
    [.24,1.0,.32], [.39,.86,.32], [.54,.70,.30], [.68,.50,.25], [.80,.32,.20]
  ];
  for (const [index, [baseY, radius, rise]] of layers.entries()) {
    const lobePhase = twist + index * 1.9;
    const level = group(tree, Math.sin(lobePhase)*width*.065, height * baseY,
      Math.cos(lobePhase)*width*.063);
    const color = index % cedarGreen.length;
    crownLayer(level, cedarGreen[color], 0, width * radius, height * rise, lobePhase, false);
    crownLayer(level, cedarSnow[color], height * .005, width * radius,
      height * rise, lobePhase, true);
  }
  bank(tree, 0, .013, 0, width * 1.60, .11, width * 1.43, 5);
}
cedar(7.54, .99, .018, 2.41, 3.83, .20);
cedar(-7.88, -8.02, .743, 2.30, 3.94, 2.30);
cedar(3.45, -7.72, 1.963, 2.78, 4.09, 4.40);
cedar(-7.78, 6.98, .018, 2.22, 4.15, 3.00);
cedar(4.67, -7.88, 1.963, 1.76, 4.23, 5.70);


const poleMat = diffuse(0x788791);
const cableMat = diffuse(0x4a5b69);
const hazard = diffuse(0xe3b55e);
const polePositions = [
  [-8.23,2.86,4.37], [-5.19,2.78,4.59], [4.94,2.96,4.85],
  [5.15,-.74,4.95], [5.24,-4.12,5.13]
];
const poles = polePositions.map(([x,z,h],i) => {
  const base = stage('电线杆 ' + (i + 1),x,0,z,4.05+i*.13,1.13,i%2?-.18:.15);
  rod(base,poleMat,[0,0,0],[0,h,0],.087,.058,14);
  rod(base,ink,[0,.26,0],[0,1.04,0],.088,.082,14);
  for (const dx of [-.044,0,.044]) box(base,hazard,dx,.65,.087,.018,.61,.015);
  rod(base,iron,[0,h-.018,0],[0,h+.009,0],.073,.061,14);

  if (i === 1) {
    const sign = group(base,0,1.95,.135);
    mesh(sign,new THREE.CircleGeometry(.218,30),postalRed,0,0,.03);
    mesh(sign,new THREE.CircleGeometry(.172,30),white,0,0,.034);
    lettering(sign,0,0,.039,.30,.29,[['30',.52,.60]],'#437a9c');
  }
  if (i === 4) {
    rod(base,iron,[.23,h-1.02,-.01],[.23,h-.56,-.01],.124,.124,16);
    box(base,iron,.116,h-.94,-.01,.24,.054,.12);
    tube(base,cableMat,[[.23,h-.57,-.01],[.23,h-.43,-.026],
      [.16,h-.39,-.033],[.044,h-.37,-.033]],.012);
  }
  return { base,x,z,h };
});

const wires = stage('沿街电线与坡道支路',0,0,0,5.38,.93);
function suspendedCable(start,end,sag,radius) {
  const points = [];
  for (let i = 0; i <= 10; i++) {
    const t = i/10;
    const [x,y,z] = start.map((value,axis)=>THREE.MathUtils.lerp(value,end[axis],t));
    points.push([x,y-4*sag*t*(1-t),z]);
  }
  const wire = tube(wires,cableMat,points,radius);
  wire.castShadow = false;
}
function circuit(route,orientation,levels) {
  const alongX = orientation === 'x';
  const anchors = route.map((pole,i) => {
    const y = pole.h - levels[i];
    box(pole.base,iron,0,y-.127,0,alongX?.64:.058,.047,alongX?.058:.64);
    rod(pole.base,iron,[alongX?-.29:0,y-.128,alongX?0:-.29],[0,y-.346,0],.013);
    rod(pole.base,iron,[alongX?.29:0,y-.128,alongX?0:.29],[0,y-.346,0],.013);
    return [-.247,0,.247].map(offset=>{
      const x = alongX?offset:0;
      const z = alongX?0:offset;
      rod(pole.base,white,[x,y-.106,z],[x,y,z],.029);
      return [pole.x+x,y-.006,pole.z+z];
    });
  });
  for (let i = 1; i < route.length; i++) {
    const distance = Math.hypot(route[i].x-route[i-1].x,route[i].z-route[i-1].z);
    for (let j = 0; j < 3; j++) {
      suspendedCable(anchors[i-1][j],anchors[i][j],Math.min(.44,distance*.042)*(1+j*.032),
        j===1?.010:.0085);
    }
  }
  return anchors;
}

const curbRun = circuit(poles.slice(0,3),'z',[.18,.18,.17]);
const laneRun = circuit(poles.slice(2),'x',[.57,.18,.18]);
for (let i = 0; i < 3; i++) {
  const from = curbRun[2][i];
  const to = laneRun[0][i];
  const corner = poles[2];
  const loop = tube(wires,cableMat,[from,[corner.x+.35-i*.12,from[1]-.16,corner.z+.24-i*.095],to],.0085);
  loop.castShadow = false;
}

// Lower communication cable follows the curb, under the three supply conductors.
const telecom = poles.slice(0,3).map(pole=>{
  rod(pole.base,iron,[0,pole.h-.91,0],[0,pole.h-.91,.12],.012);
  return [pole.x,pole.h-.91,pole.z+.12];
});
for (let i = 1; i < telecom.length; i++) {
  suspendedCable(telecom[i-1],telecom[i],i===1?.12:.32,.011);
}

function serviceEntry(home,x,y,z) {
  box(home,iron,x,y,z+.014,.074,.068,.082);
  oval(home,aluminiumFrame,x,y,z+.068,.029,.022,.028);
}
serviceEntry(houseByLane,-.79,1.84,.87);
const lastPole = poles.at(-1);
rod(lastPole.base,iron,[0,3.57,0],[-.085,3.57,-.064],.018);
suspendedCable([lastPole.x-.085,3.57,lastPole.z-.064],[3.87,2.88,-4.772],.109,.009);

// The snowfall lives in world space and is clipped to the footprint of the model.
const flakeCount = 710;
const flakeData = Array.from({ length: flakeCount }, () => ({
  x: range(-8.83,8.83), z: range(-8.83,8.83), y: range(0,9.8),
  phase: range(0,6.28), fall: range(.39,.80), size: range(.021,.056)
}));
const flakesGeo = new THREE.BufferGeometry();
const flakePositions = new Float32Array(flakeCount * 3);
flakesGeo.setAttribute('position', new THREE.BufferAttribute(flakePositions, 3).setUsage(THREE.DynamicDrawUsage));
flakesGeo.setAttribute('size', new THREE.Float32BufferAttribute(flakeData.map(flake => flake.size), 1));
const snowMaterial = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { pixelScale: { value: 1 }, opacity: { value: 0 } },
  vertexShader: `
    attribute float size;
    uniform float pixelScale;
    varying float softAlpha;
    void main() {
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      gl_PointSize = clamp(size * pixelScale * (1. - gl_Position.z * .20), 1., 9.);
      softAlpha = smoothstep(0., .9, position.y) * (1. - smoothstep(8., 9.8, position.y));
    }`,
  fragmentShader: `
    uniform float opacity;
    varying float softAlpha;
    void main() {
      float edge = length(gl_PointCoord - .5);
      gl_FragColor = vec4(.96,.99,1.,opacity * softAlpha * (1. - smoothstep(.11,.5,edge)));
    }`
});
const particles = new THREE.Points(flakesGeo, snowMaterial);
particles.frustumCulled = false;
scene.add(particles);
const wrap = (v, size) => ((v % size) + size) % size;


// Batch repeated opaque pieces within each independently animated assembly.
function batchRepeatedGeometry(root) {
  root.updateWorldMatrix(true, true);
  const rootInverse = root.matrixWorld.clone().invert();
  const buckets = new Map();
  root.traverse(object => {
    if (!object.isMesh || object.material.transparent ||
        (object.geometry !== boxShape && object.geometry !== ballShape)) return;
    const key = [object.geometry.id, object.material.id, object.castShadow, object.receiveShadow].join(':');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(object);
  });
  for (const objects of buckets.values()) {
    if (objects.length < 3) continue;
    const first = objects[0];
    const batch = new THREE.InstancedMesh(first.geometry, first.material, objects.length);
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    const relativeMatrix = new THREE.Matrix4();
    objects.forEach((object, i) => {
      batch.setMatrixAt(i, relativeMatrix.multiplyMatrices(rootInverse, object.matrixWorld));
      object.removeFromParent();
    });
    batch.computeBoundingSphere();
    root.add(batch);
  }
}
for (const { object } of parts) {
  if (object !== catStage) batchRepeatedGeometry(object);
}


const focus = new THREE.Vector3(0, 1.70, -.22);
const view = { azimuth: .36, elevation: .47, zoom: 1 };
const target = { ...view };
const aim = focus.clone();
const aimTarget = focus.clone();
const pointers = new Map();
const right = new THREE.Vector3();
const up = new THREE.Vector3();
let aspect = 1;
const span = 24.2;

function resize() {
  aspect = innerWidth / Math.max(1, innerHeight);
  renderer.setSize(innerWidth, innerHeight);
}
window.addEventListener('resize', resize);
resize();

function zoom(factor) {
  target.zoom = THREE.MathUtils.clamp(target.zoom * factor, .59, 5.6);
}
function pan(dx, dy) {
  const scale = span / Math.min(innerWidth, innerHeight) / view.zoom;
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  up.setFromMatrixColumn(camera.matrixWorld, 1);
  aimTarget.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale);
  aimTarget.clamp(new THREE.Vector3(-12,-3,-12), new THREE.Vector3(12,10,12));
}
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
canvas.addEventListener('pointerdown', (event) => {
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
});
canvas.addEventListener('pointermove', (event) => {
  const previous = pointers.get(event.pointerId);
  if (!previous) return;
  const dx = event.clientX - previous.x;
  const dy = event.clientY - previous.y;
  const second = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
  if (second) {
    const distance = Math.hypot(previous.x - second.x, previous.y - second.y);
    const next = Math.hypot(event.clientX - second.x, event.clientY - second.y);
    if (distance > 5 && next > 5) zoom(next / distance);
    pan(dx / 2, dy / 2);
  } else if (event.buttons & 6 || event.shiftKey) {
    pan(dx, dy);
  } else {
    target.azimuth -= dx * .008;
    target.elevation = THREE.MathUtils.clamp(target.elevation + dy * .006, .075, 1.49);
  }
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
});
for (const type of ['pointerup','pointercancel','lostpointercapture']) {
  canvas.addEventListener(type, (event) => pointers.delete(event.pointerId));
}
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
  zoom(Math.exp(-delta * .0014));
}, { passive: false });

let assemblyStart = performance.now();
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyR' && !event.repeat) assemblyStart = performance.now();
  if (event.code === 'Home') {
    Object.assign(target, { azimuth:.36, elevation:.47, zoom:1 });
    aimTarget.copy(focus);
  }
});

let previousFrame = assemblyStart;
function animate(now) {
  const dt = Math.min(.1, Math.max(0, (now - previousFrame) / 1000));
  previousFrame = now;
  const time = (now - assemblyStart) / 1000;
  const blend = 1 - Math.exp(-dt * 15);
  for (const key of ['azimuth','elevation','zoom']) view[key] += (target[key] - view[key]) * blend;
  aim.lerp(aimTarget, blend);
  const vertical = span / Math.min(aspect, 1) / 2;
  camera.left = -vertical * aspect;
  camera.right = vertical * aspect;
  camera.top = vertical;
  camera.bottom = -vertical;
  camera.zoom = view.zoom;
  camera.updateProjectionMatrix();
  const level = Math.cos(view.elevation);
  camera.position.copy(aim).add(new THREE.Vector3(
    Math.sin(view.azimuth) * level, Math.sin(view.elevation), Math.cos(view.azimuth) * level
  ).multiplyScalar(41));
  camera.lookAt(aim);

  for (const part of parts) {
    const progress = THREE.MathUtils.clamp((time - part.start) / part.duration, 0, 1);
    const eased = progress * progress * (3 - 2 * progress);
    part.object.visible = progress > 0;
    if (!part.object.visible) continue;
    part.object.position.set(part.x + part.drift * (1 - eased), part.y * eased, part.z);
    const scale = .065 + .935 * eased;
    part.object.scale.setScalar(scale);
    if (part.y < .12) part.object.position.y -= (1 - eased) * .24;
  }
  catBody.scale.y = 1 + Math.sin(time * 2.6) * .034;
  head.position.y = .255 + Math.sin(time * 2.6 - .58) * .005;

  particles.visible = time > 6.36;
  if (particles.visible) {
    const fallTime = time - 6.36;
    snowMaterial.uniforms.opacity.value = Math.min(.91, fallTime * .43);
    snowMaterial.uniforms.pixelScale.value = innerHeight * renderer.getPixelRatio() * view.zoom / (vertical * 2) * 1.38;
    for (let i = 0; i < flakeCount; i++) {
      const flake = flakeData[i];
      flakePositions[3 * i] = wrap(flake.x + 8.85 + fallTime * .105 +
        Math.sin(fallTime * .57 + flake.phase) * .28, 17.7) - 8.85;
      flakePositions[3 * i + 1] = wrap(flake.y - fallTime * flake.fall, 9.8);
      flakePositions[3 * i + 2] = flake.z + Math.sin(fallTime * .48 + flake.phase) * .24;
    }
    flakesGeo.attributes.position.needsUpdate = true;
  }
  // At rest the shadows are static. The body motion is small enough to reuse the map.
  renderer.shadowMap.autoUpdate = time < 6.5;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);











