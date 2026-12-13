/* global THREE */
'use strict';

const scene = new THREE.Scene();
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.10;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const canvas = renderer.domElement;
canvas.setAttribute('aria-label', '雪夜森林小屋三维景观');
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

const moonlight = new THREE.DirectionalLight(0x94bcff,2.15);
moonlight.position.set(-6,13,8);
moonlight.castShadow = true;
moonlight.shadow.mapSize.set(1536,1536);
Object.assign(moonlight.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.5,far:45});
moonlight.shadow.normalBias=.032;
moonlight.shadow.bias=-.0002;
moonlight.shadow.radius=4;
scene.add(moonlight);
scene.add(new THREE.HemisphereLight(0x789bcf,0x263851,1.03));
const rimLight=new THREE.DirectionalLight(0x84a8fa,1.15);
rimLight.position.set(7,9,-9);
scene.add(rimLight);

const gradientMap = new THREE.DataTexture(new Uint8Array([55,130,211,255]),4,1,THREE.RedFormat);
gradientMap.needsUpdate=true;
gradientMap.minFilter=gradientMap.magFilter=THREE.NearestFilter;
const beam=new THREE.MeshToonMaterial({color:0x45281e,gradientMap});
const oak=diffuse(0xb47d44);
const oakDark=diffuse(0x765039);
const stone=diffuse(0x8c8e93);
const stoneDark=diffuse(0x454955);
const mortar=diffuse(0x4d4c50);
const brass=diffuse(0xb68645,{metalness:.65,roughness:.28});
const ember=diffuse(0xffb345,{emissive:0xff9325,emissiveIntensity:2});
const trim=diffuse(0xcd9b59);
const cream=diffuse(0xf0d8a5);
const teal=diffuse(0x4e8388);
const upholstery=diffuse(0xb2694d);
function edgeLines(object,threshold=36) {
  const line=new THREE.LineSegments(new THREE.EdgesGeometry(object.geometry,threshold),
    new THREE.LineBasicMaterial({color:0x273146,transparent:true,opacity:.34}));
  object.add(line);
}
const grainMap=paintedTexture(1024,128,(ctx,w,h)=>{
  ctx.fillStyle='#b17b47';ctx.fillRect(0,0,w,h);
  for(let i=0;i<82;i++){
    const y=range(0,h);
    ctx.strokeStyle=i%3?'#62402355':'#edbd7955';
    ctx.lineWidth=range(.6,2.8);
    ctx.beginPath();ctx.moveTo(0,y);
    for(let x=0;x<=w;x+=32)ctx.lineTo(x,y+Math.sin(x/70+i)*range(1,4));
    ctx.stroke();
  }
  for(let i=0;i<6;i++){
    ctx.strokeStyle='#573b2b66';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(range(0,w),range(12,h-12),range(8,23),range(2,5),0,0,Math.PI*2);ctx.stroke();
  }
});
const logs=diffuse(0xcba071,{map:grainMap});
const base=stage('完整正方形雪地底座',0,0,0,0,1.05);
softBox(base,diffuse(0x23384c),0,-.64,0,17,.94,17,.16);
softBox(base,diffuse(0x546c89),0,-.24,0,17,.18,17,.08);
softBox(base,snowBlue,0,-.12,0,16.97,.18,16.97,.07);
softBox(base,snow,0,-.016,0,16.92,.10,16.92,.04);
box(base,diffuse(0x6b88aa),0,-.53,8.50,16.65,.036,.012);
box(base,diffuse(0x6b88aa),8.50,-.53,0,.012,.036,16.65);

const ground=stage('森林坡地与雪路',0,0,0,.42,1.3);
function woodlandSnow(bounds,center,spread,height,phase){
 windblownSnow(ground,bounds,()=>.031,(x,z)=>{
  const [left,right,front,back]=bounds;
  const edge=Math.min(x-left,right-x,z-front,back-z);
  const drift=height*driftShape((x-center[0])/spread[0])*driftShape((z-center[1])/spread[1]);
  const ripple=.87+.14*Math.sin(x*2.8+z*2.1+phase)+.093*Math.cos(x*4-z*2.2);
  return Math.min(drift*ripple-.013,edge*.43);
 },55,52);
}
woodlandSnow([-6.6,6.4,-8.42,-4.2],[-.35,-6.40],[4.2,1.43],.62,1.7);
woodlandSnow([4.94,8.42,-4.8,3.05],[6.83,-1.22],[1.29,2.64],.42,2.7);
woodlandSnow([-8.43,-5.01,-4.67,3.84],[-6.78,-.52],[1.33,2.85],.39,4.2);
const pathMat=diffuse(0xbacfe2);
const trailPoints = [[-1.48,.037,2.86],[-1.08,.037,4.15],[-1.56,.037,5.43],[-1.70,.037,6.04],[-1.58,.037,7.60],[-1.47,.037,8.42]];
const trail = new THREE.CatmullRomCurve3(trailPoints.map(p=>new THREE.Vector3(...p)));
const trailVertices=[],trailTriangles=[];
for(let i=0;i<=60;i++){
 const t=i/60,p=trail.getPoint(t),v=trail.getTangent(t);
 for(const side of [-1,1])trailVertices.push(p.x+v.z*side*.42,p.y,p.z-v.x*side*.42);
 if(i)trailTriangles.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2);
}
const trailGeometry=new THREE.BufferGeometry();
trailGeometry.setAttribute('position',new THREE.Float32BufferAttribute(trailVertices,3));
trailGeometry.setIndex(trailTriangles);trailGeometry.computeVertexNormals();
pathMat.side=THREE.DoubleSide;
mesh(ground,trailGeometry,pathMat,0,0,0);
for(let i=0;i<15;i++){
  const t=i/14;
  const step=oval(ground,diffuse(0x9fb8d0),-1.61+Math.sin(t*4)*.31+(i%2)*.20,.043,3.21+t*3.85,.063,.009,.135);
  step.rotation.y=range(-.2,.2);
}

for(let i=0;i<4;i++){
 oval(ground,diffuse(0xa8bfd5),-1.50+(i%2?.115:-.115),.047,7.72+i*.175,.063,.010,.101);
}
const stream=stage('冰裂、岸霜与溪石',0,0,0,.71,1.2);
const creekPoints=[[-8.45,.055,4.60],[-6.4,.055,4.1],[-4.5,.055,4.9],[-2.8,.055,6.43],[.1,.055,6.83],[3.1,.055,6.65],[5.9,.055,5.78],[8.43,.055,6.08]];
const creekCurve=new THREE.CatmullRomCurve3(creekPoints.map(p=>new THREE.Vector3(...p)));
const creekWidth=t=>.49+.093*Math.sin(t*12)+.053*Math.sin(t*37+.8);
const iceMap=paintedTexture(2048,256,(ctx,w,h)=>{
 const bed=ctx.createLinearGradient(0,0,0,h);
 for(const [offset,color] of [[0,'#c2d5dc'],[.17,'#749aaf'],[.43,'#3c657f'],[.72,'#567d9b'],[.89,'#aec9d4'],[1,'#e2eced']]){
  bed.addColorStop(offset,color);
 }
 ctx.fillStyle=bed;ctx.fillRect(0,0,w,h);
 // Translucent cloudy inclusions and crystals trapped below the surface.
 for(let i=0;i<390;i++){
  const x=range(0,w),y=range(0,h),r=range(6,69);
  const cloud=ctx.createRadialGradient(x,y,0,x,y,r);
  cloud.addColorStop(0,i%3?'#b3d1de40':'#203d5f64');
  cloud.addColorStop(1,'#92bcdd00');
  ctx.fillStyle=cloud;ctx.fillRect(x-r,y-r,2*r,2*r);
 }
 function scratch(points,color,width){
  ctx.beginPath();ctx.moveTo(...points[0]);
  for(const point of points.slice(1))ctx.lineTo(...point);
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
 }
 for(let i=0;i<25;i++){
  const x=i*87+range(-36,38),y=range(12,110),z=range(-125,140);
  const fracture=[[x-61,y-47],[x-27,y+2],[x+3,y+13],[x+31+z*.20,y+51],
    [x+39+z*.39,y+92],[x+72+z*.66,y+161]];
  scratch(fracture,'#203e59a0',6);
  scratch(fracture.map(([x,y])=>[x+2,y-2]),'#cdeefaad',2.4);
  for(const [point,direction] of [[fracture[1],-1],[fracture[3],1],[fracture[4],-1]]){
   scratch([point,[point[0]+direction*range(16,48),point[1]+range(-23,13)],
     [point[0]+direction*range(57,104),point[1]+range(-42,23)]],'#d7eff3a0',1.6);
  }
 }
 for(const side of [0,1]){
  ctx.beginPath();
  ctx.moveTo(0,side*h);ctx.lineTo(w,side*h);
  for(let x=w;x>=0;x-=13){
   const frost=18+11*Math.sin(x*.029+side)+12*Math.sin(x*.012)+range(0,17);
   ctx.lineTo(x,side?h-frost:frost);
  }
  ctx.closePath();ctx.fillStyle='#d5e5ea9c';ctx.fill();
  for(let i=0;i<290;i++){
   const x=range(0,w),y=side?h-range(2,52):range(2,52);
   const length=range(4,21)*(side?-1:1);
   scratch([[x,y],[x-5,y+length*.45],[x-3,y+length]],'#e9f7f5a6',range(.7,1.6));
   if(i%2===0)scratch([[x-5,y+length*.45],[x+3,y+length*.83]],'#e6f5f184',.9);
  }
 }
});
const iceVertices=[],iceIndices=[],iceUV=[];
for(let i=0;i<=150;i++){
 const t=i/150,p=creekCurve.getPoint(t),v=creekCurve.getTangent(t);
 for(const side of [-1,1]){
  const width=creekWidth(t)+side*.029*Math.sin(t*90);
  iceVertices.push(THREE.MathUtils.clamp(p.x+v.z*side*width,-8.46,8.46),p.y,p.z-v.x*side*width);
  iceUV.push(t,(side+1)/2);
 }
 if(i)iceIndices.push(i*2-2,i*2,i*2-1,i*2-1,i*2,i*2+1);
}
const iceGeo=new THREE.BufferGeometry();
iceGeo.setAttribute('position',new THREE.Float32BufferAttribute(iceVertices,3));
iceGeo.setAttribute('uv',new THREE.Float32BufferAttribute(iceUV,2));
iceGeo.setIndex(iceIndices);iceGeo.computeVertexNormals();
mesh(stream,iceGeo,diffuse(0xc2dbe8,{map:iceMap,roughness:.44,metalness:.12,
 emissive:0x344e67,emissiveIntensity:.27}),0,0,0);


function snowShore(side) {
 const vertices=[], indices=[];
 const across=13, rows=146;
 for(let row=0;row<=rows;row++){
  const t=row/rows,p=creekCurve.getPoint(t),tangent=creekCurve.getTangent(t);
  const wave=.56+.23*Math.sin(t*24+side)+.20*Math.cos(t*49-side);
  const terrain=.10+.064*Math.sin(t*29+side)+.036*Math.cos(t*73);
  for(let col=0;col<=across;col++){
   const u=col/across;
   const distance=creekWidth(t)-.037+u*(wave+.28);
   const x=THREE.MathUtils.clamp(p.x+tangent.z*side*distance,-8.456,8.456);
   const z=p.z-tangent.x*side*distance;
   const approach=THREE.MathUtils.smoothstep(Math.abs(x+1.69),.45,.99);
   const ridge=Math.sin(Math.PI*u)**1.25 * (terrain+.055*Math.sin(t*67+u*5+side)**2);
   const glaze=(.052-.018*u);
   const y=glaze+ridge*approach-(u>.86?(u-.86)*.035:0);
   vertices.push(x,y,z);
   if(row&&col){
    const a=(row-1)*(across+1)+col-1,b=a+1,c=a+across+1,d=c+1;
    if(side===1)indices.push(a,c,b,b,c,d);else indices.push(a,b,c,b,d,c);
   }
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 mesh(stream,geometry,snow,0,0,0);
}
snowShore(-1);
snowShore(1);



const riverRock=[diffuse(0x657482),diffuse(0x4d5969),diffuse(0x81868a)];
function creekBank(t,side,radius,cluster){
 const p=creekCurve.getPoint(t),v=creekCurve.getTangent(t);
 const offset=creekWidth(t)+range(.09,.19);
 const x=p.x+side*v.z*offset,z=p.z-side*v.x*offset;
 for(let i=0;i<cluster;i++){
  const scale=radius*(i===0?1:range(.29,.62));
  const shift=i===0?0:(i%2?1:-1)*scale*(1.4+i*.48);
  const rock=mesh(stream,new THREE.DodecahedronGeometry(scale,0),riverRock[i%3],
    x+v.x*shift,scale*.13+.017,z+v.z*shift);
  rock.rotation.set(range(-.2,.28),range(0,6.28),range(-.26,.26));
  rock.scale.set(range(.9,1.3),range(.46,.72),range(.75,1.06));
  if(i===0||i%2===0){
   const cap=oval(stream,snow,rock.position.x-.05,scale*.61+.014,rock.position.z-.025,
    scale*.67,scale*.14,scale*.54);
   cap.rotation.z=-.15;
  }
 }

}
for(const [t,side,size,cluster] of [
 [.032,-1,.26,3],[.090,1,.33,4],[.162,-1,.36,4],[.204,1,.24,2],[.269,-1,.19,3],
 [.321,1,.30,3],[.472,-1,.26,3],[.523,1,.23,2],[.595,-1,.33,4],[.656,1,.22,4],
 [.744,-1,.29,3],[.812,1,.34,4],[.882,-1,.23,4],[.935,1,.27,3]
])creekBank(t,side,size,cluster);

const bridge=stage('连接雪径的小木桥',-1.69,0,6.63,3.42,1.41,.16);
bridge.rotation.y=.13;
const bridgeHeight=z=>.19+.15*(1-(z/1.00)**2);
for(const x of [-.365,.365]){
 const points=Array.from({length:9},(_,i)=>{
  const z=-1.01+i*.2525;
  return [x,bridgeHeight(z)-.059,z];
 });
 tube(bridge,oakDark,points,.057);
 for(const z of [-.90,.90])softBox(bridge,stone,x,.097,z,.27,.16,.29,.045);
}
for(let i=0;i<14;i++){
 const z=-.98+i*.15;
 const y=bridgeHeight(z);
 const board=softBox(bridge,logs,0,y,z,1.025,.081,.139,.018);
 board.rotation.x=-.30*z;
 for(const x of [-.36,.36])oval(bridge,iron,x,y+.043,z,.012,.006,.012);
 if(i<3||i>10){
  const x=i%2?.37:-.38;
  oval(bridge,snow,x,y+.043,z,.153,.028,.12);
 }
}
for(const side of [-1,1]){
 const x=side*.51;
 for(const z of [-.91,0,.91]){
  const y=bridgeHeight(z);
  box(bridge,logs,x,y+.25,z,.105,.57,.11);
  oval(bridge,snow,x,y+.54,z,.065,.033,.066);
 }
 for(const offset of [.29,.49]){
  const points=Array.from({length:9},(_,i)=>{
   const z=-.91+i*.2275;
   return [x,bridgeHeight(z)+offset,z];
  });
  tube(bridge,offset>.4?logs:oakDark,points,.037);
 }
}


const floor=stage('小屋基台与木地板',0,.19,-.68,.7,1.2);
softBox(floor,stoneDark,0,.04,0,6.35,.30,4.70,.09);
for(let row=0;row<4;row++)for(let col=0;col<13;col++){
 box(floor,stone,-3.02+col*.50,.017+row*.045,2.375,.46,.14,.10);
}
box(floor,beam,0,.23,0,6.16,.16,4.54);
for(let i=0;i<20;i++)box(floor,logs,-2.94+i*.31,.324,0,.294,.026,4.45);
const cabin=stage('厚木墙和结构木梁',0,.49,-.68,1.04,1.5,-.23);
const h=3.14;
function logWall(parent,x,y,z,w,d,rotate=false){
 const log=box(parent,logs,x,y,z,w,.19,d);
 if(rotate)log.rotation.y=Math.PI/2;
 return log;
}
for(let i=0;i<16;i++){
 const y=.105+i*.19;
 logWall(cabin,0,y,-2.21,6.26,.23);
 logWall(cabin,-3.02,y,0,4.47,.22,true);
 // Large front windows occupy the spans between these jambs.
 for(const [x,w] of [[-2.91,.27],[-1.35,.19],[-.03,.15],[2.91,.25]]){
   logWall(cabin,x,y,2.21,w,.23);
 }
 if(y<.43||y>2.63)logWall(cabin,1.46,y,2.21,2.78,.23);
 if(y<.40||y>2.59)logWall(cabin,-2.15,y,2.21,1.36,.23);
 for(const [z,d] of [[-1.81,.83],[-.41,.19],[1.94,.63]]){
   logWall(cabin,3.02,y,z,d,.22,true);
 }
 if(y<.48||y>2.55)logWall(cabin,3.02,y,.77,3.05,.22,true);
}
for(const x of [-3.12,-1.35,-.03,3.12])box(cabin,beam,x,1.60,2.25,.19,3.24,.22);
for(const x of [-3.12,3.12])box(cabin,beam,x,1.60,-2.25,.20,3.24,.23);
box(cabin,beam,0,3.13,2.23,6.42,.21,.28);
box(cabin,beam,3.06,3.13,0,.24,.21,4.61);
box(cabin,beam,0,.13,2.25,6.42,.18,.25);

function archShape(w,h) {
 const shape=new THREE.Shape();const radius=w/2;
 shape.moveTo(-radius,-h/2);shape.lineTo(radius,-h/2);
 shape.lineTo(radius,h/2-radius);
 shape.absarc(0,h/2-radius,radius,0,Math.PI,false);
 shape.lineTo(-radius,-h/2);return shape;
}
function archPane(parent,x,y,z,w,h,options={}) {
 const frame=group(parent,x,y,z);frame.rotation.y=options.angle||0;
 const surround=new THREE.ShapeGeometry(archShape(w+.17,h+.17),28);
 mesh(frame,surround,beam,0,0,-.035);
 // Interior visibility is kept through actual openings, including the arch crown.
 const face=mesh(frame,new THREE.ShapeGeometry(archShape(w,h),28),glass,0,0,.012);
 // Solid wooden spandrels close the corners above the curved opening.
 for(const side of [-1,1]){
   const radius=w/2;
   const spring=h/2-radius;
   const panel=new THREE.Shape();
   panel.moveTo(side*radius,spring);
   panel.lineTo(side*radius,h/2+.12);
   panel.lineTo(0,h/2+.12);
   panel.lineTo(0,h/2);
   panel.absarc(0,spring,radius,Math.PI/2,side===1?0:Math.PI,side===1);
   panel.closePath();
   mesh(frame,new THREE.ExtrudeGeometry(panel,{depth:.12,bevelEnabled:false}),logs,0,0,-.14);
 }

 face.material=glass;
 const curvePoints=[[-w/2,-h/2,.055],[-w/2,h/2-w/2,.055]];
 for(let i=0;i<=24;i++){
  const a=Math.PI-i*Math.PI/24;
  curvePoints.push([Math.cos(a)*w/2,h/2-w/2+Math.sin(a)*w/2,.055]);
 }
 curvePoints.push([w/2,-h/2,.055]);
 tube(frame,trim,curvePoints,.055);
 box(frame,trim,0,-h/2,.055,w+.12,.11,.12);
 if(options.door){
   mesh(frame,new THREE.ShapeGeometry(archShape(w-.02,h-.02),28),oakDark,0,0,-.012);
   for(let i=-2;i<=2;i++)box(frame,beam,i*.14,-.37,.008,.013,.92,.022);
   const upper=mesh(frame,new THREE.CircleGeometry(.25,32),ember,0,.48,.028);
   upper.scale.y=1.2;
   box(frame,beam,0,.48,.043,.037,.62,.032);box(frame,beam,0,.48,.043,.5,.037,.032);
   oval(frame,brass,w*.31,-.22,.09,.042,.042,.041);
 } else {
   // Remove backing so every clear pane is a view into the furnished room.
   frame.remove(frame.children[0]);
   box(frame,trim,0,-.05,.055,.062,h-.18,.08);
   box(frame,trim,0,-.36,.055,w,.044,.08);
   const frost=graphic(frame,0,-h*.38,.028,w-.05,h*.20,(ctx,cw,ch)=>{
     const mist=ctx.createLinearGradient(0,0,0,ch);mist.addColorStop(0,'#d3edff00');mist.addColorStop(1,'#d3edff89');
     ctx.fillStyle=mist;ctx.fillRect(0,0,cw,ch);
     ctx.strokeStyle='#edfaff77';ctx.lineWidth=1.2;
     for(let i=0;i<30;i++){const px=range(0,cw),py=range(ch*.3,ch);ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+8,py-22);ctx.moveTo(px,py-9);ctx.lineTo(px-6,py-17);ctx.stroke();}
   });
 }
 return frame;
}
glass.color.set(0x9dc7e1);glass.opacity=.075;
const frames=stage('拱形门窗与霜花玻璃',0,.49,-.68,2.45,1.22,.15);
archPane(frames,1.45,1.54,2.36,2.53,2.11);
archPane(frames,-2.15,1.54,2.36,1.23,2.11);
archPane(frames,-.69,1.27,2.38,1.10,2.45,{door:true});
archPane(frames,3.16,1.53,.81,2.10,1.99,{angle:Math.PI/2});
archPane(frames,3.16,1.53,-1.05,.91,1.95,{angle:Math.PI/2});

const roofStage=stage('高坡屋顶与风积雪',0,.49,-.68,4.42,1.55,-.17);
roof(roofStage,6.43,4.81,3.23,1.80,beam,{gable:logs,snow:.235,phase:3.68,guards:true,rake:.26,overhang:.24});
for(const side of [-1,1]){
 rod(roofStage,beam,[0,5.02,2.58],[side*3.53,3.23,2.58],.094);
 rod(roofStage,beam,[0,3.25,2.57],[0,4.98,2.57],.071);
 rod(roofStage,beam,[0,3.42,2.57],[side*1.51,4.18,2.57],.065);
}
const loft=archPane(roofStage,0,3.99,2.57,.77,.87);
mesh(loft,new THREE.ShapeGeometry(archShape(.75,.85),24),ember,0,0,-.06);


const inside=stage('乡村家居厨房与壁灯',0,.49,-.68,2.02,1.49,-.14);
const interiorWood=diffuse(0xb78146,{emissive:0x43230d,emissiveIntensity:.21});
const ivory=diffuse(0xf3dfb0);
const bookColors=[diffuse(0x994b43),diffuse(0x476d78),diffuse(0xc89d5c),diffuse(0x758653)];
// Kitchen along the left wall, shelving on the back wall.
box(inside,teal,-2.59,.58,-.39,.69,1.02,2.56);
box(inside,stoneDark,-2.55,1.12,-.39,.83,.12,2.68);
for(const z of [-1.25,-.43,.42]){
 box(inside,oakDark,-2.207,.58,z,.027,.79,.69);
 box(inside,brass,-2.175,.77,z,.033,.042,.16);
}
softBox(inside,iron,-2.52,1.181,-1.12,.54,.032,.612,.016);
softBox(inside,stoneDark,-2.52,1.200,-1.12,.41,.013,.470,.006);
rod(inside,iron,[-2.50,1.208,-1.125],[-2.50,1.217,-1.125],.034,.034,14);
box(inside,logs,-2.47,1.20,.64,.41,.035,.29);
rod(inside,ivory,[-2.43,1.222,.66],[-2.43,1.36,.66],.066,.088,20);
rod(inside,iron,[-2.78,1.17,-1.09],[-2.78,1.46,-1.09],.026);
tube(inside,iron,[[-2.78,1.43,-1.09],[-2.76,1.52,-1.09],[-2.63,1.52,-1.09],[-2.60,1.43,-1.09]],.025);
for(const z of [-.35,.21]){
 rod(inside,dark,[-2.51,1.19,z],[-2.51,1.22,z],.17,.17,20);
}
rod(inside,iron,[-2.51,1.22,.21],[-2.51,1.41,.21],.145,.13,20);
oval(inside,iron,-2.51,1.44,.21,.14,.038,.14);
tube(inside,dark,[[-2.51,1.44,.13],[-2.51,1.60,.13],[-2.51,1.60,.29],[-2.51,1.44,.29]],.021);
for(const y of [1.64,2.22]){
 box(inside,oakDark,-2.66,y,-.49,.60,.075,2.23);
 for(let i=0;i<7;i++){
  const z=-1.37+i*.28;
  rod(inside,i%2?ivory:bookColors[i%4],[-2.46,y+.042,z],[-2.46,y+.22+range(0,.14),z],.070,.058,14);
 }
}
const shelf=group(inside,-1.15,0,-1.91);
box(shelf,oakDark,0,1.28,0,1.48,2.45,.31);
for(const y of [.20,.82,1.44,2.07,2.50])box(shelf,interiorWood,0,y,.16,1.58,.075,.57);
for(const side of [-1,1])box(shelf,interiorWood,side*.77,1.36,.15,.075,2.43,.55);
for(let row=0;row<3;row++){
 for(let col=0;col<(row===1?4:row===0?5:7);col++){
  const height=range(.28,.43);
  const book=box(shelf,bookColors[(row+col)%4],-.63+col*.19,.24+row*.62+height/2,.25,.135,height,.31);
  book.rotation.z=col===6?-.13:0;
  box(shelf,brass,-.63+col*.19,.31+row*.62,.412,.091,.014,.009);
 }
}
rod(shelf,teal,[.41,.87,.29],[.41,1.10,.29],.093,.116,20);
rod(shelf,ivory,[.41,1.10,.29],[.41,1.15,.29],.065,.075,16);
for(let i=0;i<3;i++)box(shelf,bookColors[i],.356,.248+i*.049,.30,.173,.039,.19);
const rug=box(inside,diffuse(0xa54b38),.70,.041,.79,2.51,.025,2.13);
for(const x of [-.46,1.86])box(inside,ivory,x,.057,.79,.057,.013,2.01);
for(const z of [-.18,1.76])box(inside,ivory,.70,.058,z,2.32,.013,.049);
const dining=group(inside,-.60,0,.16);
softBox(dining,logs,0,.866,0,1.23,.09,.78,.032);
for(const x of [-.49,.49])for(const z of [-.286,.286]){
 rod(dining,oakDark,[x,.035,z],[x,.831,z],.033,.047,8);
}
for(const z of [-.309,.309])box(dining,oakDark,0,.778,z,1.01,.095,.065);
for(const x of [-.51,.51])box(dining,oakDark,x,.778,0,.061,.095,.59);
for(const x of [-.33,.32]){
 rod(dining,ivory,[x,.913,.028],[x,.938,.028],.131,.137,24);
 rod(dining,bookColors[1],[x,.914,-.19],[x,.906+.155,-.19],.045,.057,20);
 const handle=mesh(dining,new THREE.TorusGeometry(.039,.009,6,14),bookColors[1],x+.051,1.007,-.19);
 handle.rotation.y=.16;
}
function chair(parent,x,z,turn) {
 const seat=group(parent,x,0,z);
 seat.rotation.y=turn;
 softBox(seat,logs,0,.479,0,.46,.072,.445,.023);
 softBox(seat,teal,0,.533,.018,.400,.055,.375,.022);
 for(const dx of [-.179,.179])for(const dz of [-.179,.179]){
   const rear=dz<0;
   rod(seat,oakDark,[dx*1.12,.036,dz*1.10],[dx,rear?1.13:.48,rear?-.228:dz],.022,.027,8);
 }
 softBox(seat,logs,0,1.080,-.223,.411,.111,.060,.020);
 for(const dx of [-.091,0,.091])rod(seat,oakDark,[dx,.521,-.198],[dx,1.04,-.218],.013,.016,8);
 box(seat,oakDark,0,.235,-.18,.39,.042,.042);
}
chair(inside,-1.59,.11,Math.PI/2+.19);
chair(inside,-.54,1.09,Math.PI-.21);
const sofa=group(inside,2.17,0,-.18);sofa.rotation.y=-Math.PI/2;
softBox(sofa,oakDark,0,.31,0,1.17,.36,.71,.10);
for(const x of [-.46,.46])for(const z of [-.23,.24]){
 rod(sofa,oakDark,[x,.038,z],[x,.185,z],.029,.043,8);
}
softBox(sofa,cream,.21,.69,-.084,.29,.27,.119,.052).rotation.z=-.23;
softBox(sofa,upholstery,0,.52,.04,1.11,.17,.68,.072);
softBox(sofa,upholstery,0,.77,-.29,1.11,.61,.20,.08);
for(const x of [-.58,.58])softBox(sofa,oakDark,x,.62,.02,.15,.50,.76,.06);
const blanket=diffuse(0x597780);
softBox(sofa,blanket,-.24,.84,-.19,.46,.43,.21,.033);
box(sofa,blanket,-.24,.636,.12,.46,.022,.44);
for(let i=0;i<5;i++)box(sofa,ivory,-.43+i*.089,.66,.33,.017,.032,.046);
function plant(parent,x,y,z,scale) {
 const p=group(parent,x,y,z);p.scale.setScalar(scale);
 rod(p,diffuse(0xa85e43),[0,0,0],[0,.27,0],.17,.22,16);
 rod(p,oakDark,[0,.27,0],[0,.31,0],.192,.192,16);
 for(let i=0;i<7;i++){
  const a=i*2.4;
  const leaf=oval(p,diffuse(0x65894f),Math.cos(a)*.15,.43+range(0,.16),Math.sin(a)*.15,.065,.24,.047);
  leaf.rotation.z=Math.sin(a)*.54;leaf.rotation.x=Math.cos(a)*.52;
 }
}
plant(inside,2.68,.55,1.23,.76);
box(inside,oakDark,2.65,.48,1.23,.54,.093,.46);
plant(inside,-1.75,2.54,-1.83,.62);
for(const [x,y,z] of [[-.07,2.13,-1.95],[-2.75,2.06,1.43],[2.85,2.33,-1.71]]){
 box(inside,brass,x,y,z,.10,.31,.12);
 oval(inside,ember,x,y+.095,z+.12,.12,.11,.10);
 const light=new THREE.PointLight(0xffbe70,8,5,1.8);
 light.position.set(x,y,z+.17);inside.add(light);
}
const hearth=stage('石质壁炉',1.15,.49,-1.40,2.24,1.38,.22);
softBox(hearth,stoneDark,0,.10,0,1.79,.21,1.01,.08);
box(hearth,dark,0,.77,-.23,1.32,1.15,.18);
for(const side of [-1,1]){
 for(let i=0;i<5;i++)softBox(hearth,i%2?stone:stoneDark,side*.65,.25+i*.23,.04,.31,.207,.48,.035);
}
for(let i=0;i<5;i++)softBox(hearth,stone,-.64+i*.32,1.38,.045,.30,.30,.51,.028);
box(hearth,beam,0,1.61,.09,1.73,.18,.70);
for(let row=0;row<4;row++)for(let col=0;col<4;col++){
 softBox(hearth,stoneDark,-.53+col*.35,1.84+row*.23,-.12,.328,.207,.45,.025);
}
rod(hearth,dark,[-.37,.26,.19],[.31,.26,-.12],.095,.084);
rod(hearth,dark,[-.32,.28,-.13],[.36,.28,.16],.096,.084);
for(let i=0;i<6;i++)oval(hearth,ember,range(-.36,.36),.30,range(-.16,.21),.083,.036,.070);

const flames=stage('跳动火焰',1.15,.49,-1.40,3.02,1.17);
const fireClock={value:0};
const flameShape=new THREE.CylinderGeometry(1,1,1,18,20,true);
function flame(seed,x,z,width,height){
 const material=new THREE.ShaderMaterial({
  uniforms:{ time:fireClock, seed:{value:seed} },
  transparent:true,depthWrite:false,side:THREE.FrontSide,
  vertexShader:`
   uniform float time,seed;
   varying float heightAlong, warmth;
   void main(){
    float h=uv.y;
    float wind=sin(time*4.3+seed+h*6.0)*0.55+sin(time*7.9-seed+h*10.0)*0.19;
    float pulse=0.88+0.19*sin(time*4.7+seed)+0.12*sin(time*9.1+seed*2.0);
    float taper=pow(max(0.003,1.0-h),1.28)*smoothstep(-0.1,0.24,h);
    vec3 p=position;
    p.xz*=taper*(1.0+0.15*sin(h*17.0+seed-time*8.0));
    p.x+=h*h*(wind+0.24);
    p.z+=h*h*0.29*cos(time*5.2+seed+h*3.0);
    p.y=h*pulse;
    heightAlong=h;
    warmth=sin(h*15.0-time*8.1+seed+position.x*1.3);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
   }`,
  fragmentShader:`
   varying float heightAlong,warmth;
   void main(){
    float h=heightAlong;
    vec3 yellow=vec3(1.0,0.86,0.41);
    vec3 orange=vec3(1.0,0.31,0.033);
    vec3 red=vec3(0.90,0.10,0.008);
    vec3 color=mix(yellow,orange,smoothstep(0.13,0.63,h+0.09*warmth));
    color=mix(color,red,smoothstep(0.59,0.97,h));
    float alpha=smoothstep(0.01,0.13,h)*(1.0-smoothstep(0.64,1.0,h));
    gl_FragColor=vec4(color,alpha*0.91);
   }`
 });
 const tongue=mesh(flames,flameShape,material,x,.31,z);
 tongue.scale.set(width,height,width*.87);
 tongue.frustumCulled=false;
}
flame(1.2,-.24,.07,.25,.61);
flame(3.8,-.06,-.03,.28,.89);
flame(6.7,.17,.12,.23,.68);
flame(8.4,.31,-.08,.17,.47);
flame(11.8,.02,.20,.17,.46);

const sparks=[];
for(let i=0;i<12;i++){
 const glow=new THREE.MeshBasicMaterial({color:i%3?0xff982c:0xffdf80,transparent:true,depthWrite:false});
 sparks.push(oval(flames,glow,0,0,0,.012,.017,.012));
}
const fireLight=new THREE.PointLight(0xff9c48,14,5.5,1.68);
fireLight.position.set(.99,1.12,-1.01);scene.add(fireLight);
const emberLight=new THREE.PointLight(0xff641e,3.4,2.9,1.78);
emberLight.position.set(1.42,.89,-1.18);scene.add(emberLight);
const hearthGlowMap=paintedTexture(128,128,(ctx)=>{
 const g=ctx.createRadialGradient(64,64,2,64,64,64);
 g.addColorStop(0,'#fff2caa0');g.addColorStop(.5,'#ffc46a55');g.addColorStop(1,'#ffc46a00');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
});
const floorGlow=mesh(flames,new THREE.PlaneGeometry(2.8,2.4),new THREE.MeshBasicMaterial({
 map:hearthGlowMap,color:0xffa94c,transparent:true,opacity:.23,depthWrite:false,blending:THREE.AdditiveBlending
}),0,.044,1.14);
floorGlow.rotation.x=-Math.PI/2;
function animateFire(time){
 fireClock.value=Math.max(0,time);
 const flicker=.88+.16*Math.sin(time*3.7)+.12*Math.sin(time*6.9+1.1)+.065*Math.sin(time*14.1);
 fireLight.visible=emberLight.visible=flames.visible;
 fireLight.intensity=13*flicker;
 fireLight.position.x=1.04+.15*Math.sin(time*4.2);
 fireLight.position.y=1.10+.11*Math.sin(time*5.3+.45);
 emberLight.intensity=3.4*(1+.25*Math.sin(time*8.2+1.6));
 floorGlow.material.opacity=.23*flicker;
 sparks.forEach((spark,i)=>{
  const age=((time*(.49+i%3*.11)+i*.293)%1+1)%1;
  spark.position.set(.29*Math.sin(i*2.39)+age*.11*Math.sin(i+age*5),
    .43+age*.87,.09+.15*Math.cos(i*3.4)+age*.11);
  spark.material.opacity=.76*Math.sin(Math.PI*age)*(1-age*.65);
 });
}

const chimney=stage('砌石烟囱',1.30,.49,-1.62,4.82,1.37,-.13);
box(chimney,mortar,0,3.65,0,.74,3.20,.78);
for(let row=0;row<13;row++){
 const y=2.16+row*.235;
 for(const side of [-1,1]){
  for(let col=0;col<2;col++){
   softBox(chimney,row%3?stone:stoneDark,-.18+col*.36,y,side*.40,.332,.205,.095,.022);
   softBox(chimney,row%2?stoneDark:stone,side*.38,y,-.19+col*.37,.091,.205,.34,.022);
  }
 }
}
box(chimney,stoneDark,0,5.32,0,.94,.19,.98);
box(chimney,dark,0,5.43,0,.50,.028,.52);
for(const side of [-1,1])softBox(chimney,snow,side*.37,5.44,0,.16,.092,.85,.034);
softBox(chimney,snow,0,5.44,-.37,.79,.08,.13,.034);

const smokeMaterial=new THREE.MeshBasicMaterial({color:0xc4d7eb,transparent:true,opacity:.06,depthWrite:false});
const smoke=stage('烟囱缓缓上升的白烟',1.30,6.06,-2.30,6.51,.9);
const puffs=[];
for(let i=0;i<13;i++){
 const puff=oval(smoke,smokeMaterial.clone(),0,0,0,.14,.19,.14);
 puffs.push(puff);
}
function animateSmoke(time){
 puffs.forEach((p,i)=>{
  const t=((time*.14+i/13)%1+1)%1;
  p.position.set(t*.84+Math.sin(t*8+i)*.06,t*2.1,-t*.33);
  p.scale.set(.11+t*.32,.16+t*.23,.11+t*.32);
  p.material.opacity=Math.sin(t*Math.PI)*.088;
 });
}


const porch=stage('木门廊与覆雪石阶',0,.18,1.89,1.65,1.3,.18);
box(porch,beam,-.90,.20,.45,3.52,.26,1.52);
for(let i=0;i<14;i++)box(porch,oak,-2.55+i*.255,.346,.45,.239,.036,1.51);
for(const x of [-2.58,.82]){
 box(porch,beam,x,1.29,1.03,.15,2.52,.16);
 box(porch,beam,x,2.40,.49,.16,.15,1.25);
}
box(porch,beam,-.88,2.55,1.03,3.68,.16,.22);
const porchRoof=stage('门廊低坡屋顶',-.88,2.66,2.31,4.10,1.26,.13);
porchRoof.rotation.y=Math.PI/2;
roof(porchRoof,1.56,3.58,0,.33,beam,{grade:1,snow:.15,phase:1.97,overhang:.10,rake:.20});
for(const [i,width] of [[0,1.12],[1,1.22],[2,1.36]]){
 const y=.13+i*.145;
 softBox(porch,stone,-.69,y,1.99-i*.36,width,.29,.42,.036);
 softBox(porch,snowBlue,-.69,y+.151,1.99-i*.36,width-.025,.045,.37,.017);
}
function lantern(parent,x,y,z,size=1){
 const lamp=group(parent,x,y,z);lamp.scale.setScalar(size);
 rod(lamp,brass,[0,.27,0],[0,.42,0],.024);
 const cap=mesh(lamp,new THREE.ConeGeometry(.20,.15,4),brass,0,.28,0);
 cap.rotation.y=Math.PI/4;
 box(lamp,brass,0,-.04,0,.29,.06,.24);
 box(lamp,ember,0,.09,0,.15,.23,.14);
 for(const a of [-1,1])for(const b of [-1,1])box(lamp,beam,a*.126,.104,b*.105,.023,.27,.022);
 const light=new THREE.PointLight(0xffb95f,3.0,3.15,1.8);
 light.position.set(0,.10,.04);lamp.add(light);
 return lamp;
}
tube(porch,beam,[[.82,2.43,1.03],[.64,2.43,1.03],[.58,2.30,1.03]],.028);
lantern(porch,.58,1.94,1.03,.83);
lantern(porch,-2.25,.72,.66,.73);
const outdoors=stage('木柴斧头雪橇与乡间木牌',0,0,0,3.68,1.28);

const barkMap=paintedTexture(512,256,(ctx,w,h)=>{
 ctx.fillStyle='#604332';ctx.fillRect(0,0,w,h);
 for(let i=0;i<155;i++){
  const x=range(0,w),offset=range(2,12);
  ctx.strokeStyle=i%3===0?'#b28b5e77':i%3===1?'#33282299':'#785944cf';
  ctx.lineWidth=range(.8,7);
  ctx.beginPath();ctx.moveTo(x,0);
  for(let y=16;y<=h;y+=16)ctx.lineTo(x+Math.sin(y*.04+i)*offset,y);
  ctx.stroke();
 }
});
const crosscutMap=paintedTexture(512,512,(ctx,w,h)=>{
 const centerX=w*.47,centerY=h*.55;
 ctx.fillStyle='#e7bc7e';ctx.fillRect(0,0,w,h);
 for(let i=1;i<=29;i++){
  const radius=i*9;
  ctx.beginPath();
  for(let j=0;j<=90;j++){
   const a=j/90*Math.PI*2;
   const ripple=1+.052*Math.sin(a*3+.21*i)+.029*Math.cos(a*7-i*.3);
   const x=centerX+Math.cos(a)*radius*ripple,y=centerY+Math.sin(a)*radius*.91*ripple;
   if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.strokeStyle=i%4?'#9c633b77':'#9c633ba0';ctx.lineWidth=i%4?1.5:3;ctx.stroke();
 }
 for(const angle of [.43,2.05,3.21,5.44]){
  ctx.strokeStyle='#634028bf';ctx.lineWidth=2.7;ctx.beginPath();
  for(let i=0;i<6;i++){
   const radius=range(2,7)+i*20+150;
   const a=angle+range(-.027,.027);
   const x=centerX+Math.cos(a)*radius,y=centerY+Math.sin(a)*radius;
   if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.stroke();
 }
});
const bark=diffuse(0xcab597,{map:barkMap,bumpMap:barkMap,bumpScale:.047});
const crosscut=diffuse(0xffedce,{map:crosscutMap});
function roughTimber(parent,x,y,z,bottom,top,height,phase,stumpBase=false){
 const geometry=new THREE.CylinderGeometry(top,bottom,height,36,7);
 const vertices=geometry.attributes.position;
 for(let i=0;i<vertices.count;i++){
  let vx=vertices.getX(i),vy=vertices.getY(i),vz=vertices.getZ(i);
  const angle=Math.atan2(vz,vx);
  const grooves=.063*Math.sin(angle*9+phase)+.041*Math.cos(angle*15-phase)+.030*Math.sin(angle*5+vy*13+phase);
  const root=stumpBase?.18*Math.max(0,1-((vy+height/2)/height)*3)*Math.cos(angle*5+phase):0;
  vertices.setXYZ(i,vx*(1+grooves+root),vy,vz*(1+grooves+root));
 }
 geometry.computeVertexNormals();
 return mesh(parent,geometry,[bark,crosscut,crosscut],x,y,z);
}

const firewood=group(outdoors,-4.06,0,1.14);
for(let row=0;row<4;row++)for(let col=0;col<5-row;col++){
 const x=-.65+col*.31+row*.156+range(-.034,.033);
 const y=.184+row*.259+range(-.018,.022),length=range(.75,1.13);
 const log=roughTimber(firewood,x,y,range(-.17,.11),range(.139,.168),
   range(.124,.151),length,row+col*.77);
 log.rotation.set(Math.PI/2+range(-.095,.095),range(-.07,.07),0,'YXZ');
 log.rotateY(range(0,6.28));
}
for(const x of [-.88,.88]){
 box(firewood,logs,x,.64,-.55,.108,1.28,.098);
 box(firewood,oakDark,x,.068,.03,.159,.112,1.26);
}
softBox(firewood,logs,0,1.32,-.04,2.02,.095,1.38,.024);
windblownSnow(firewood,[-1,1,-.68,.60],()=>1.369,(x,z)=>
 .076+.022*Math.sin(x*9+z*7)-Math.max(0,Math.abs(x)-.88)*.8,38,26);

const stump=group(outdoors,-4.55,0,2.95);
roughTimber(stump,0,.268,0,.422,.335,.56,1.83,true);
for(const a of [.44,1.70,3.36,4.77]){
 const root=oval(stump,bark,Math.cos(a)*.30,.11,Math.sin(a)*.30,.26,.135,.14);
 root.rotation.y=-a;
}
const axe=group(stump,.009,.547,.027);
axe.rotation.y=-.36;
axe.rotation.z=-.14;
const axeProfile=new THREE.Shape();
axeProfile.moveTo(-.235,-.039);
axeProfile.quadraticCurveTo(-.285,.104,-.234,.237);
axeProfile.lineTo(.047,.177);
axeProfile.lineTo(.129,.153);
axeProfile.lineTo(.129,.072);
axeProfile.lineTo(-.066,.059);
axeProfile.closePath();
const axeSteel=diffuse(0x89949c,{metalness:.58,roughness:.32});
mesh(axe,new THREE.ExtrudeGeometry(axeProfile,{depth:.068,bevelEnabled:true,
 bevelSize:.011,bevelThickness:.008,bevelSegments:2,curveSegments:12}),axeSteel,0,0,-.034);
const cuttingEdge=diffuse(0xd8e5e9,{metalness:.61,roughness:.26});
tube(axe,cuttingEdge,[[-.235,-.029,.045],[-.261,.057,.045],
 [-.263,.145,.045],[-.234,.225,.045]],.009);
tube(axe,oak,[[.069,.109,0],[.112,.31,.006],[.171,.53,.019],
 [.167,.728,.045],[.125,.821,.069]],.034);
oval(axe,oak,.124,.816,.068,.043,.064,.032);
bank(stump,-.35,.019,.095,.46,.12,.35,4);


const sled=group(outdoors,3.90,.04,2.86);sled.rotation.y=-.38;
for(const x of [-.36,.36]){
 tube(sled,diffuse(0x9e4541),[[x,.06,-.75],[x,.06,.57],[x,.16,.86],[x,.35,.93]],.034);
 rod(sled,iron,[x,.09,-.49],[x,.35,-.49],.020);
 rod(sled,iron,[x,.09,.46],[x,.35,.46],.020);
}
for(let i=0;i<5;i++)box(sled,oak,-.34+i*.17,.36,0,.148,.055,1.32);
tube(sled,oakDark,[[-.34,.38,.67],[0,.12,1.17],[.34,.38,.67]],.015);
bank(sled,0,.39,-.21,.57,.06,.59,5);

const sign=group(outdoors,-3.14,0,4.13);
box(sign,beam,0,.552,-.105,.15,1.15,.15);
softBox(sign,stoneDark,0,.075,-.105,.25,.16,.25,.035);
const signBoard=group(sign,0,.961,.058);
signBoard.rotation.z=-.042;
softBox(signBoard,oakDark,0,0,0,1.26,.37,.106,.028);
box(signBoard,logs,0,.009,.054,1.205,.307,.018);
lettering(signBoard,0,.010,.065,1.12,.283,
 [['PINE HOLLOW',.35,.31],['CABIN No. 08',.77,.22]],'#fff1c7');
for(const y of [-.103,.107])rod(signBoard,iron,[0,y,-.111],[0,y,.069],.020,.025);
box(sign,oakDark,0,.957,-.037,.24,.27,.075);
bank(signBoard,0,.192,0,1.08,.047,.136,7);
const hanging=group(outdoors,.85,2.29,2.94);
tube(hanging,beam,[[0,0,0],[.34,.17,0],[.48,0,0],[.41,-.11,0]],.029);
rod(hanging,iron,[.39,-.08,0],[.39,-.33,0],.011);
plant(hanging,.39,-.73,0,.57);

const fence=stage('乡村木栅栏',0,0,0,4.49,1.16);
function fenceRun(x,z,count,turn) {
 const row=group(fence,x,0,z);row.rotation.y=turn;
 for(let i=0;i<count;i++){
  const x=i*.49;
  box(row,beam,x,.47,0,.095,.94,.11);
  const point=mesh(row,new THREE.ConeGeometry(.075,.16,4),beam,x,1.02,0);
  point.rotation.y=Math.PI/4;
  oval(row,snow,x,1.02,.01,.091,.070,.091);
 }
 for(const y of [.36,.72]){
  box(row,oakDark,(count-1)*.245,y,0,(count-1)*.49,.085,.10);
  for(let i=0;i<count-1;i++)oval(row,snow,i*.49+.24,y+.055,0,.25,.035,.079);
 }
}
fenceRun(3.30,3.68,7,-.18);
fenceRun(-6.40,2.81,5,.10);
fenceRun(5.72,.17,5,Math.PI/2);

const forest=stage('雪岩石和低矮灌丛',0,0,0,4.60,1.5);
function rock(parent,x,z,r){
 const boulder=mesh(parent,new THREE.DodecahedronGeometry(r,1),stoneDark,x,r*.41,z);
 boulder.scale.set(1,.70,.83);boulder.rotation.set(.23,range(0,3),.13);
 edgeLines(boulder);
 oval(parent,snow,x-.04,r*.76,z-.02,r*.82,r*.20,r*.69);
}
for(const [x,z,r] of [[-6.7,5.75,.74],[5.59,4.9,.62],[6.82,6.81,.70],[-3.7,6.52,.36],[-6,-2.6,.51],[4.69,-4.5,.49],[7.43,-1.39,.53],[-7.40,-5.80,.74]]){
 rock(forest,x,z,r);
}
for(const [x,z] of [[-5.8,6.61],[7.26,3.76],[4.60,4.68],[-5.22,-3.96],[-6.05,.80],[6.40,-4.76]]){
 for(let i=0;i<5;i++){
  const dx=range(-.31,.31),dz=range(-.31,.31);
  oval(forest,diffuse(0x3c5d5a),x+dx,.22,z+dz,.22,.28,.22);
  oval(forest,snow,x+dx,.40,z+dz,.23,.13,.23);
 }
}
cedar(-5.87,-4.61,.17,5.08,3.75,.33);
cedar(-7.28,-.27,.06,3.85,4.09,1.91);
cedar(-7.18,6.12,.025,2.60,4.28,5.10);
cedar(6.85,-2.67,.10,4.56,4.03,3.15);
cedar(6.45,-6.44,.30,5.21,3.70,1.26);
cedar(2.83,-6.41,.46,4.13,4.25,4.41);
cedar(-1.35,-6.82,.43,4.40,4.44,2.93);
cedar(-4.31,-7.12,.35,3.33,4.54,5.28);
cedar(7.22,2.55,.02,2.75,4.70,4.76);

// Warm pools on the snow remain local to the windows and porch.
const windowLight=new THREE.PointLight(0xffad55,8.3,5.0,1.8);
windowLight.position.set(1.27,1.63,2.15);scene.add(windowLight);
const sideLight=new THREE.PointLight(0xffbb71,5.0,4.2,1.9);
sideLight.position.set(3.35,1.49,.30);scene.add(sideLight);
const shadowMap=paintedTexture(128,128,(ctx)=>{
 const fill=ctx.createRadialGradient(64,64,15,64,64,64);
 fill.addColorStop(0,'#020812b0');fill.addColorStop(1,'#02081200');
 ctx.fillStyle=fill;ctx.fillRect(0,0,128,128);
});
const shadow=mesh(scene,new THREE.PlaneGeometry(26,25),
 new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.79,depthWrite:false}),.45,-1.16,.66);
shadow.rotation.x=-Math.PI/2;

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
  if (object !== flames) batchRepeatedGeometry(object);
}


const focus = new THREE.Vector3(0, 1.55, 0);
const view = { azimuth: .57, elevation: .46, zoom: 1 };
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
    Object.assign(target, { azimuth:.57, elevation:.46, zoom:1 });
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
  windowLight.visible=frames.visible;sideLight.visible=frames.visible;
  animateFire(time);
  animateSmoke(time);

  particles.visible = time > 7.4;
  if (particles.visible) {
    const fallTime = time - 7.4;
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
  renderer.shadowMap.autoUpdate = time < 7.5;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
















