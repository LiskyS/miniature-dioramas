'use strict';
const PROJECT = {"kind": "harbor", "fixed": true, "fov": 44, "distance": 20, "pitch": 0.044, "yaw": 0.0, "focus": [0, 2.09, -6]};

/* global THREE, PROJECT */
const T=THREE;
const scene=new T.Scene();
const viewport=document.querySelector('#view');
const renderer=new T.WebGLRenderer({antialias:!PROJECT.pixel,alpha:true,powerPreference:'high-performance'});
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.19;
renderer.shadowMap.enabled=!PROJECT.pixel;
renderer.shadowMap.type=T.PCFSoftShadowMap;
viewport.prepend(renderer.domElement);
const orthographic=PROJECT.ortho||PROJECT.pixel;
const camera=orthographic?new T.OrthographicCamera(-8,8,8,-8,.06,140):new T.PerspectiveCamera(PROJECT.fov||35,1,.08,160);
const world=new T.Group();
scene.add(world);
const updates=[],interactions=[],panTarget=new T.Vector3(...(PROJECT.focus||[0,2,0]));
let yaw=PROJECT.yaw??.44,pitch=PROJECT.pitch??.37,distance=PROJECT.distance||23;
const home={yaw,pitch,distance,focus:panTarget.clone()};
const ambient=new T.HemisphereLight(0xffeee8,0x67766d,2.0);
const sun=new T.DirectionalLight(0xffefd5,2.45);
sun.position.set(-8,14,8);
sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:44});
sun.shadow.normalBias=.037;
sun.shadow.bias=-.0002;
scene.add(ambient,sun);
const lamps=[];
const palettes=[
 {sky:0xf0f2ee,lower:0xd9d6e7,light:0xffedcb,fill:0xe9e7ff,intensity:2.5,shade:2.0},
 {sky:0xdba4a7,lower:0xedd4b8,light:0xffb06a,fill:0xf3b9d6,intensity:2.05,shade:1.48},
 {sky:0x171c3d,lower:0x373452,light:0x8eaefa,fill:0x6274bd,intensity:1.13,shade:.78}
].map(p=>({...p,sky:new T.Color(p.sky),lower:new T.Color(p.lower),light:new T.Color(p.light),fill:new T.Color(p.fill)}));
let period=0,targetPeriod=0,paused=false,auto=false,windAt=-999,sim=0,raining=false,solar=true;
let seed=317;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const between=(a,b)=>a+(b-a)*random();
const mix=T.MathUtils.lerp;
function material(color,options={}){
 return new T.MeshStandardMaterial({color,roughness:.82,...options});
}
const geomBox=new T.BoxGeometry(1,1,1);
const geomBall=new T.SphereGeometry(1,14,9);
const geomRock=new T.DodecahedronGeometry(1,0);
function group(parent=world,x=0,y=0,z=0){
 const obj=new T.Group();obj.position.set(x,y,z);parent.add(obj);return obj;
}
function mesh(parent,geometry,mat,x=0,y=0,z=0){
 const obj=new T.Mesh(geometry,mat);
 obj.position.set(x,y,z);obj.castShadow=!mat.transparent;obj.receiveShadow=!mat.transparent;
 parent.add(obj);return obj;
}

// Round all twelve edges in world units, keeping thin frames thin.
const moulds=new Map();
function mould(w,h,d,r){
 const key=[w,h,d,r].join('/');
 if(!moulds.has(key)){
  const g=new T.BoxGeometry(w,h,d,6,6,6),a=g.attributes.position,n=g.attributes.normal;
  const size=new T.Vector3(w/2,h/2,d/2),inner=size.clone().addScalar(-r),lo=inner.clone().negate(),v=new T.Vector3(),p=v.clone();
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i);
   for(const k of ['x','y','z'])if(Math.abs(v[k])>1e-6&&Math.abs(v[k])<size[k]*.99)
    v[k]=Math.sign(v[k])*(inner[k]+(Math.abs(v[k])>size[k]*.5?.55:0)*r);
   p.copy(v).clamp(lo,inner);v.sub(p).normalize();n.setXYZ(i,v.x,v.y,v.z);
   p.addScaledVector(v,r);a.setXYZ(i,p.x,p.y,p.z);
  }
  moulds.set(key,g);
 }
 return moulds.get(key);
}
function shade(parent,x,y,z,w,d,opacity=.4){
 const map=paint(96,96,c=>{const g=c.createRadialGradient(48,48,1,48,48,48);g.addColorStop(0,'#1a122b');g.addColorStop(.51,'#241c3399');g.addColorStop(1,'#27182a00');c.fillStyle=g;c.fillRect(0,0,96,96)});
 const m=mesh(parent,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false}),x,y,z);m.rotation.x=-Math.PI/2;
}
function box(parent,mat,x,y,z,w,h,d){
 const r=Math.min(.105,Math.min(w,h,d)*.28);
 if(r>.008&&Math.max(w,h,d)<7&&!mat.transparent)return mesh(parent,mould(w,h,d,r),mat,x,y,z);

 const obj=mesh(parent,geomBox,mat,x,y,z);obj.scale.set(w,h,d);return obj;
}
function oval(parent,mat,x,y,z,w,h,d){
 const obj=mesh(parent,geomBall,mat,x,y,z);obj.scale.set(w,h,d);return obj;
}
function stick(parent,mat,a,b,r,end=r,sides=8){
 const p=new T.Vector3(...a),q=new T.Vector3(...b),dir=q.clone().sub(p);
 const c=p.lerp(q,.5);
 const obj=mesh(parent,new T.CylinderGeometry(end,r,dir.length(),sides),mat,c.x,c.y,c.z);
 obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return obj;
}
function line(parent,mat,points,r=.025,segments=24){
 const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
 return mesh(parent,new T.TubeGeometry(curve,segments,r,6,false),mat);
}
function deck(parent,w,d,top=0x9cad96){
 const edge=box(parent,material(0x684940),0,-.32,0,w,.58,d);
 box(parent,material(0xb88b6f),0,-.14,0,w+.04,.12,d+.04);
 box(parent,material(top),0,-.049,0,w-.025,.102,d-.025);
 return edge;
}
function paint(width,height,painter){
 const c=document.createElement('canvas');c.width=width;c.height=height;
 painter(c.getContext('2d'),width,height,c);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 return tex;
}
function sign(parent,x,y,z,w,h,paintFn){
 return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:paint(400,440,paintFn),transparent:true,side:T.DoubleSide}),x,y,z);
}
const timber=material(0x775449), timberDark=material(0x493537), cream=material(0xf5e4c8);
const metal=material(0x465166,{metalness:.52,roughness:.39});
const gold=material(0xc49c62,{metalness:.46,roughness:.36});
const purple=material(0x9d83bd);
const glass=new T.MeshPhysicalMaterial({color:0x9ec6d8,transparent:true,opacity:.19,roughness:.22,metalness:.23,side:T.DoubleSide,depthWrite:false});
const tile=material(0x56677f);
const snow=material(0xf0f8ff);
const green=material(0x71956f);
const warm=material(0xffd696,{emissive:0xffae51,emissiveIntensity:.2});
function lamp(parent,x,y,z,height=2){
 const obj=group(parent,x,y,z);

 const turn=(prof,mat,n=32)=>mesh(obj,new T.LatheGeometry(prof.map(v=>new T.Vector2(...v)),n),mat);
 turn([[.133,0],[.133,.048],[.105,.065],[.105,.097],[.087,.123],[.069,.38],[.082,.406],[.082,.43],[.05,.48],[.029,height-.32],[.061,height-.30],[.05,height-.26],[.118,height-.21],[.118,height-.19]],metal);
 turn([[.098,height-.193],[.154,height+.105]],warm,8);
 turn([[.16,height+.09],[.193,height+.105],[.193,height+.13],[.139,height+.152],[.078,height+.213],[.045,height+.224],[.04,height+.268],[.013,height+.30],[0,height+.325]],metal,8);
 for(let j=0;j<8;j++){
  const x=Math.sin(j*Math.PI/4),z=Math.cos(j*Math.PI/4);
  stick(obj,metal,[x*.1,height-.19,z*.1],[x*.155,height+.1,z*.155],.009);
 }
 const light=new T.PointLight(0xffbe79,0,3.6,1.75);light.position.y=height;obj.add(light);lamps.push(light);
 return obj;
}
function bench(parent,x,y,z,turn=0,color=purple){
 const p=group(parent,x,y,z);p.rotation.y=turn;

 const wood=material(0xcfabee,{roughness:.55,map:paint(512,64,c=>{
  c.fillStyle='#d1bdde';c.fillRect(0,0,512,64);
  for(let i=0;i<103;i++){
   c.strokeStyle=i%3?'#4b244722':'#fff4ea55';c.lineWidth=.4+i%4*.2;
   c.beginPath();c.moveTo(0,i*.64);c.bezierCurveTo(156,i*.64+5*Math.sin(i),305,i*.64-3,512,i*.64);c.stroke();
  }
 })});
 const frame=material(0x33434c,{roughness:.41,metalness:.34});
 for(const a of [-.71,.71]){
  const bend=(pts,r)=>line(p,frame,pts.map(([y,z])=>[a,y,z]),r);
  bend([[0,-.31],[.18,-.217],[.34,-.18],[.49,-.224],[.72,-.306],[1.06,-.397]],.029);
  bend([[0,.304],[.18,.218],[.328,.174],[.378,.088],[.373,-.09],[.34,-.18]],.029);
  bend([[.32,.18],[.52,.237],[.641,.206],[.685,.03],[.682,-.288]],.022);
  bend([[.28,-.18],[.164,-.071],[.206,.032],[.281,-.004],[.257,-.055]],.016);
  for(let z of [-.31,.304])box(p,frame,a,.013,z,.095,.028,.12);
  for(let j=0;j<5;j++)oval(p,gold,a,.593+j*.102,-.294-j*.03,.015,.015,.014);
 }
 stick(p,frame,[-.71,.329,-.18],[.71,.329,-.18],.016);
 for(let i=0;i<6;i++)box(p,wood,0,.405+.004*(i-2)**2,-.208+i*.085,1.88,.046,.078).rotation.x=-.084*(i-2);
 for(let i=0;i<5;i++)box(p,wood,0,.594+i*.102,-.233-i*.03,1.88,.094,.046).rotation.x=-.286;
 return p;
}
function stone(parent,x,y,z,r,color=0x82918c){
 const p=mesh(parent,geomRock,material(color),x,y,z);
 p.scale.set(r,between(.42,.71)*r,.82*r);p.rotation.set(between(-.3,.3),between(0,7),between(-.2,.2));
 return p;
}
function action(obj,fn){
 interactions.push({obj,fn});return obj;
}
const ray=new T.Raycaster(),pointer=new T.Vector2();
function pick(e){
 const rect=renderer.domElement.getBoundingClientRect();
 pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
 ray.setFromCamera(pointer,camera);
 const hit=ray.intersectObjects(interactions.map(a=>a.obj),true)[0];
 if(!hit)return;
 let p=hit.object;
 while(p){
  const found=interactions.find(a=>a.obj===p);
  if(found){found.fn(hit,e);return;}
  p=p.parent;
 }
}
const controls=document.querySelector('#controls');
function button(label,fn){
 const b=document.createElement('button');b.type='button';b.textContent=label;
 b.addEventListener('click',()=>fn(b));controls.append(b);return b;
}
function times(labels=['白天','黄昏','夜晚']){
 labels.forEach((label,i)=>button(label,()=>{auto=false;targetPeriod=i;document.querySelectorAll('button[data-cycle]').forEach(b=>b.textContent='轮播');}));
}
function slider(label,fn){
 const wrap=document.createElement('label');wrap.className='slider';wrap.append(label);
 const input=document.createElement('input');input.type='range';input.min=0;input.max=2;input.step=.01;input.value=0;
 input.addEventListener('input',()=>fn(+input.value));wrap.append(input);controls.append(wrap);return input;
}
function reset(){
 yaw=home.yaw;pitch=home.pitch;distance=home.distance;panTarget.copy(home.focus);
}
function quiet(){
 document.body.classList.toggle('quiet');
}
document.addEventListener('keydown',event=>{
 if(event.key==='Escape')document.body.classList.remove('quiet');
 if(event.key==='Home')reset();
});
let sheet=document.querySelector('#sheet');
function showSheet(content){
 sheet.replaceChildren(content);sheet.showModal();
}
function panel(text){
 const div=document.createElement('div');div.className='card';
 const heading=document.createElement('h2');heading.textContent=text;div.append(heading);
 const exit=document.createElement('button');exit.className='close';exit.textContent='返回';exit.onclick=()=>sheet.close();div.append(exit);
 return div;
}
let pointers=new Map(),pointerStart=null;
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
renderer.domElement.addEventListener('pointerdown',e=>{
 renderer.domElement.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
 pointerStart=[e.clientX,e.clientY];
});
renderer.domElement.addEventListener('pointermove',e=>{
 const p=pointers.get(e.pointerId);
 if(!p||PROJECT.fixed||PROJECT.game)return;
 const dx=e.clientX-p[0],dy=e.clientY-p[1];
 const other=Array.from(pointers.entries()).find(([id])=>id!==e.pointerId)?.[1];
 if(other){
  const before=Math.hypot(p[0]-other[0],p[1]-other[1]);
  const next=Math.hypot(e.clientX-other[0],e.clientY-other[1]);
  if(before>15&&next>15)distance=T.MathUtils.clamp(distance*before/next,7,42);
 }else if(e.buttons===2||e.shiftKey){
  panTarget.x-=dx*.012;panTarget.y+=dy*.012;
 }else{
  yaw-=dx*.006;pitch=T.MathUtils.clamp(pitch+dy*.005,PROJECT.lowPitch??.02,1.18);
  if(PROJECT.limited){yaw=T.MathUtils.clamp(yaw,home.yaw-.38,home.yaw+.38);pitch=Math.min(pitch,.61);}
 }
 pointers.set(e.pointerId,[e.clientX,e.clientY]);
});
renderer.domElement.addEventListener('pointerup',e=>{
 pointers.delete(e.pointerId);
 if(pointerStart&&Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])<7)pick(e);
});
renderer.domElement.addEventListener('pointercancel',e=>pointers.delete(e.pointerId));
renderer.domElement.addEventListener('wheel',e=>{
 if(PROJECT.fixed||PROJECT.game)return;
 e.preventDefault();distance=T.MathUtils.clamp(distance*Math.exp(e.deltaY*.0011),PROJECT.limited?12:7,PROJECT.limited?27:42);
},{passive:false});
let aspect=1;
function resize(){
 const w=viewport.clientWidth,h=viewport.clientHeight;
 if(!w||!h)return;
 aspect=w/h;
 const scale=Math.min(devicePixelRatio,1.65);
 renderer.setPixelRatio(scale);renderer.setSize(w,h);
 camera.aspect=aspect;camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize);
resize();
const colorMix=new T.Color(),colorMix2=new T.Color();
function lighting(){
 const index=Math.min(1,Math.floor(Math.max(0,period))),t=period-index;
 const a=palettes[index],b=palettes[index+1];
 sun.color.copy(a.light).lerp(b.light,t);ambient.color.copy(a.fill).lerp(b.fill,t);
 sun.intensity=(solar?1:.50)*mix(a.intensity,b.intensity,t);ambient.intensity=mix(a.shade,b.shade,t);
 sun.position.set(mix(-8,-13,Math.min(1,period)),mix(14,5,Math.min(1,period)),8);
 const warmth=Math.max(0,period-.69);
 warm.emissiveIntensity=.18+warmth*1.39;lamps.forEach(light=>light.intensity=warmth*2.6);
 if(PROJECT.theme==='plum'||PROJECT.pixel)return;
 viewport.style.setProperty('--sky',colorMix.copy(a.sky).lerp(b.sky,t).getStyle());
 viewport.style.setProperty('--lower',colorMix2.copy(a.lower).lerp(b.lower,t).getStyle());
}
let last=0,first=true,frame=0;
function animate(ms){
 requestAnimationFrame(animate);
 if(document.hidden){last=ms;return;}
 const dt=Math.min((ms-last)/1000,.05);last=ms;
 if(!paused)sim+=dt;
 if(auto)targetPeriod=(1-Math.cos(sim*.19));
 period=T.MathUtils.damp(period,targetPeriod,3,dt);
 lighting();
 if(!PROJECT.game){
  const effective=distance*(aspect<.59?1.19:1);
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
   .multiplyScalar(effective).add(panTarget);
  camera.lookAt(panTarget);
  if(orthographic){
   const span=(PROJECT.span||9.7)*distance/home.distance/(aspect<1?aspect:1);
   Object.assign(camera,{left:-span*aspect,right:span*aspect,top:span,bottom:-span});camera.updateProjectionMatrix();
  }
 }
 for(const fn of updates)fn(sim,paused?0:dt);
 renderer.shadowMap.autoUpdate=first||frame++%12===0;
 renderer.render(scene,camera);
 first=false;
}



const bark=material(0x624957);
const shrub=material(0x6d936c);
const petalMat=material(0xffaeb8,{side:T.DoubleSide});
const blossoms=[
 [0x6653a2,0x8b72d0,0xae93e3,0xdbc3f5],
 [0xc17c94,0xe9a9be,0xf6c8d2,0xffe7da]
];
const flowerGeo=(()=>{
 const p=[];
 for(let i=0;i<5;i++){
  const a=i*Math.PI*2/5,c=Math.cos(a),s=Math.sin(a);
  const tip=[c*.86,.37,s*.86];
  const q=[Math.cos(a-.37)*.58,.09,Math.sin(a-.37)*.58];
  const r=[Math.cos(a+.37)*.58,.11,Math.sin(a+.37)*.58];
  p.push(0,-.46,0,...tip,...q,0,-.46,0,...r,...tip);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.computeVertexNormals();return geo;
})();
const dummy=new T.Object3D();
function flowers(parent,clusters,palette,population=34){
 const trumpet=new T.LatheGeometry([[.08,.42],[.13,.04],[.25,-.26],[.41,-.38]].map(v=>new T.Vector2(...v)),10);
 const a=trumpet.attributes.position;
 for(let i=3;i<a.count;i+=4)a.setY(i,-.38+.09*Math.cos(Math.PI*(i-3)/4));
 trumpet.computeVertexNormals();
 const petals=new T.InstancedMesh(trumpet,material(0xffffff,{side:T.DoubleSide,emissive:0x60418e,emissiveIntensity:.4}),clusters.length*population);
 const c=new T.Color();
 let index=0;
 for(const [x,y,z,size] of clusters){
  let bx,by,bz;
  for(let i=0;i<population;i++){
   if(i%6===0){bx=between(-.84,.84)*size;by=between(-.46,.44)*size;bz=between(-.84,.84)*size;}
   const angle=between(0,Math.PI*2),r=Math.sqrt(random())*size;
   const scale=between(.043,.094)*(1+size*.37);
   dummy.position.set(x+bx+Math.cos(angle)*.082,y+by-.039*(i%6),z+bz+Math.sin(angle)*.082);
   dummy.rotation.set(between(-.9,.9),between(0,8),between(-1,1));dummy.scale.setScalar(scale);
   dummy.updateMatrix();petals.setMatrixAt(index,dummy.matrix);
   c.set(palette[Math.floor(random()*palette.length)]).multiplyScalar(.87+.24*(dummy.position.y-y)/size);petals.setColorAt(index++,c);
  }
 }
 parent.add(petals);petals.receiveShadow=true;petals.castShadow=!PROJECT.pixel;
 return petals;
}
function floweringTree(parent,x,z,height,kind=0,lean=.3,y=0,spread=1){
 const tree=group(parent,x,y,z);
 const clusters=[];
 const p0=[0,0,0],p1=[lean*.28,height*.34,-.13],p2=[lean,height*.64,.04],p3=[lean*.75,height*.83,.12];
 
 function limb(pts,r,tip){
  const curve=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));
  const g=new T.TubeGeometry(curve,15,1,9,false),a=g.attributes.position;
  for(let k=0;k<=15;k++){
   const t=k/15,center=curve.getPointAt(t);
   for(let j=0;j<=9;j++){
    const v=new T.Vector3().fromBufferAttribute(a,k*10+j).sub(center);
    const radius=mix(r,tip,t)*(1+.073*Math.sin(j*4.18879+t*5)+.04*Math.cos(t*14));
    v.multiplyScalar(radius).add(center);a.setXYZ(k*10+j,v.x,v.y,v.z);
   }
  }
  g.computeVertexNormals();mesh(tree,g,bark);
 }
 p1[0]+=.16*Math.sin(x*3);p1[1]+=Math.cos(x*2)*.25;p2[2]+=.27*Math.sin(z+x);
 limb([p0,p1,p2,p3],height*.047,height*.008);
 for(const sign of [-1,1])stick(tree,bark,[.39*sign,.014,.16],[0,.36,0],.035,height*.037);
 const branches=8;
 for(let i=0;i<branches;i++){
  const angle=i*2.399+lean+.51*Math.sin(x+z);
  const start=i<2?p1:p2;
  const radial=height*(i<3?.395:.32)*spread;
  const mid=[start[0]+Math.cos(angle)*radial*.52,start[1]+height*.15,Math.sin(angle)*radial*.57];
  const end=[start[0]+Math.cos(angle)*radial,Math.min(height*.97,start[1]+height*between(.23,.33)),Math.sin(angle)*radial];
  mid[1]+=.28*Math.cos(angle*4);mid[2]+=.2*Math.cos(x+angle);
  limb([start,mid,end],height*(i<2?.024:.018),height*.004);
  for(let j=0;j<4;j++){
   const direction=angle+(j-1.5)*.45;
   const twig=[mix(mid[0],end[0],j/4)+Math.cos(direction)*height*.17*spread,
    mix(mid[1],end[1],j/4)+height*between(.04,.16),mix(mid[2],end[2],j/4)+Math.sin(direction)*height*.18*spread];
   stick(tree,bark,j===3?end:mid,twig,height*.0075,height*.0025,5);
   clusters.push([...twig,height*between(.093,.144)]);
   clusters.push([twig[0]+Math.cos(direction)*height*.075,twig[1]-.12,twig[2]+Math.sin(direction)*height*.075,height*between(.058,.107)]);
  }
 }
 clusters.push([...p3,height*.145]);
 const canopy=flowers(tree,clusters,blossoms[kind],177);
 updates.push(t=>{canopy.position.x=.036*Math.sin(t*1.45+x)+.082*Math.exp(-Math.max(0,t-windAt)*1.8)*Math.sin(t*8);canopy.position.z=.023*Math.sin(t*1.17+z);});
 action(canopy,()=>{windAt=sim;festivalBurst.set(x,height*.7+y,z);burstTime=sim;});
 return tree;
}
const festivalBurst=new T.Vector3();
let burstTime=-100;
function falling(parent,count,area,mode='petal'){
 const nodes=new T.InstancedMesh(mode==='petal'?flowerGeo:geomBall,mode==='petal'?petalMat:snow,count);
 parent.add(nodes);
 const scatter=Array.from({length:count},()=>[random(),random(),random(),between(.21,.68),between(.02,.061)]);
 updates.push(t=>{
  const age=t-burstTime;
  scatter.forEach(([x,y,z,speed,size],i)=>{
   const fallingY=((y-t*speed/area[4])%1+1)%1;
   let px=mix(area[0],area[1],x)+Math.sin(t*speed+y*8)*.37;
   let py=fallingY*area[4]+.04;
   let pz=mix(area[2],area[3],z)+Math.sin(t*.54+z*22)*.34;
   if(i<42&&age>0&&age<2.6){
    px=festivalBurst.x+(x-.5)*(1.2+age);
    py=Math.max(.04,festivalBurst.y+y*.92-age*(.45+speed));
    pz=festivalBurst.z+(z-.5)*(1.4+age);
   }
   dummy.position.set(px,py,pz);
   dummy.rotation.set(t*speed+x*7,y*6,t*.33);
   dummy.scale.setScalar(size*(mode==='snow'?.77:1));dummy.updateMatrix();nodes.setMatrixAt(i,dummy.matrix);
  });
  nodes.instanceMatrix.needsUpdate=true;
 });
 nodes.frustumCulled=false;
 return nodes;
}
function groundFlowers(parent,count,w,d,y=.02){
 const data=new T.InstancedMesh(flowerGeo,petalMat,count);
 for(let i=0;i<count;i++){
  const x=between(-w/2,w/2),z=between(-d/2,d/2);
  dummy.position.set(x,y+between(.003,.012),z);dummy.rotation.set(between(-.2,.2),between(0,7),0);
  dummy.scale.setScalar(between(.035,.085));dummy.updateMatrix();data.setMatrixAt(i,dummy.matrix);
 }
 data.receiveShadow=true;parent.add(data);
}
function grass(parent,count,bounds){
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([-.08,0,0,.08,0,0,.05,.71,0,.05,.71,0,.08,0,0,.32,1,0],3));
 geometry.computeVertexNormals();
 const mat=material(0xffffff,{side:T.DoubleSide});
 const burn={value:0};
 mat.onBeforeCompile=s=>{
  s.uniforms.windClock=burn;
  s.vertexShader='uniform float windClock;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n transformed.x+=position.y*position.y*.24*sin(windClock*1.8+instanceMatrix[3].x*.9+instanceMatrix[3].z);');
 };
 const blades=new T.InstancedMesh(geometry,mat,count);
 for(let i=0;i<count;i++){
  dummy.position.set(between(bounds[0],bounds[1]),.014,between(bounds[2],bounds[3]));
  dummy.rotation.set(0,between(0,7),between(-.35,.21));dummy.scale.setScalar(between(.035,.135));
  dummy.updateMatrix();blades.setMatrixAt(i,dummy.matrix);
  blades.setColorAt(i,new T.Color().setHSL(between(.23,.31),between(.22,.48),between(.27,.57)));
 }
 parent.add(blades);updates.push(t=>{burn.value=t+(t-windAt<2?t*.92:0);});return blades;
}
function water(parent,bounds,curve){
 const {x=0,z=0,w,d,y=.01}=bounds;
 const surface=new T.PlaneGeometry(w,d,48,64);
 surface.rotateX(-Math.PI/2);
 if(curve){
  const positions=surface.attributes.position;
  for(let i=0;i<positions.count;i++){
   const z=positions.getZ(i),u=z/d+.5;
   positions.setX(i,positions.getX(i)*curve(u)[1]+curve(u)[0]);
  }
 }
 const mirror=new T.WebGLRenderTarget(512,672);const reflectionCam=camera.clone();
 const uniforms={mirror:{value:mirror.texture},resolution:{value:new T.Vector2()},time:{value:0},period:{value:0},strike:{value:new T.Vector3(0,0,-100)},rain:{value:0},opacity:{value:1}};
 const shader=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:`
  uniform float time;varying vec3 p;
  void main(){p=position;vec3 q=position;q.y+=.021*sin(position.x*3.2+position.z*2.5-time*2.0)
  +.012*sin(position.z*7.0+time*2.6);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);}
 `,
 fragmentShader:`
  uniform sampler2D mirror;uniform vec2 resolution;uniform float time,period,rain,opacity;uniform vec3 strike;varying vec3 p;
  void main(){
   vec3 day=vec3(.33,.62,.66), dusk=vec3(.63,.41,.54),night=vec3(.091,.18,.34);
   vec3 color=mix(mix(day,dusk,clamp(period,0.,1.)),night,max(0.,period-1.));
   float wobble=.19*sin(p.z*14.+time*2.7)+.13*sin(p.x*5.+p.z*19.-time);
   float shore=exp(-abs(p.z-2.)*.14);
   float sails=exp(-abs(p.x+2.7+wobble*3.)*.68);
   float windows=pow(max(0.,sin(p.x*5.2+wobble*6.)),4.);
   color*=.76+.13*sin(.39*p.z+.3*sin(p.x+time))+.12*sin(9.*p.z+wobble*6.);
   
   float bands=sin(p.z*24.+sin(p.x*4.8+timestep())*1.8+time*3.0);
   float grain=sin(p.x*18.+sin(p.z*12.7)*3.9+p.z*9.-time*1.9);
   float glitter=pow(max(0.,bands),8.)*smoothstep(.41,.96,grain)*(.26+.74*pow(.5+.5*sin(p.x*2.39+p.z*.47),2.));
   float r=length(p.xz-strike.xy);float age=time-strike.z;
   float ripple=(1.-smoothstep(.026,.11,abs(r-age*.78)))*exp(-age*.83);
   float reflection=pow(max(0.,sin(p.z*16.+time*2.+p.x*3.)),7.)*exp(-abs(sin(p.x*.77))*7.);
   float drops=pow(max(0.,sin(29.*length(fract(p.xz*2.8)-.5)-time*10.)),13.)*rain;
   color+=glitter*vec3(.24,.27,.26)+reflection*mix(vec3(.17,.22,.23),vec3(.34,.19,.08),period/2.)
    +(ripple*.27+drops*.12)*vec3(.8,.91,.94);
   vec2 uv=gl_FragCoord.xy/resolution;
   vec2 wave=vec2(grain*.004,wobble*.084+bands*.004);
   vec3 sky=texture2D(mirror,vec2(uv.x,1.-uv.y)+wave).rgb;
   color=mix(color*vec3(.66,.9,1.03),pow(sky,vec3(.55)),.15+.52*smoothstep(-.5,8.,-p.z));
   gl_FragColor=vec4(color+.105*glitter,opacity);
  }
 `.replace('timestep()','time*.65')});
 const obj=mesh(parent,surface,shader,x,y,z);obj.castShadow=false;
 updates.push(()=>{
  renderer.getDrawingBufferSize(uniforms.resolution.value);
  reflectionCam.copy(camera);reflectionCam.position.y=2*y-camera.position.y;
  reflectionCam.lookAt(0,2*y-panTarget.y,panTarget.z);
  obj.visible=false;renderer.setRenderTarget(mirror);renderer.render(scene,reflectionCam);
  renderer.setRenderTarget(null);obj.visible=true;
 });
 action(obj,hit=>uniforms.strike.value.set(hit.point.x-x,hit.point.z-z,sim));
 updates.push(t=>{uniforms.time.value=t;uniforms.period.value=period;uniforms.rain.value=raining?1:0;});
 return {obj,uniforms};
}
function woodenBridge(parent,x,z,width,length){
 const b=group(parent,x,0,z);
 for(let i=0;i<14;i++){
  const z0=(i/13-.5)*length;
  const h=.22+.47*(1-(z0/(length*.5))**2);
  box(b,timber,0,h,z0,width,.113,length/14*.96);
 }
 for(const sign of [-1,1]){
  const x=width*.49*sign,points=[];
  for(let i=0;i<7;i++){
   const u=i/6*2-1,h=.23+.47*(1-u*u),z=u*length/2;
   box(b,timberDark,x,h+.35,z,.076,.67,.065);points.push([x,h+.65,z]);
  }
  line(b,timberDark,points,.044);
  for(const z of [-length*.48,length*.48])box(b,material(0x7e8380),x,.081,z,.27,.23,.38);
 }
 return b;
}
function paperLantern(parent,x,y,z){
 const o=group(parent,x,y,z);
 oval(o,warm,0,0,0,.145,.21,.13);
 for(const k of [-.17,.17])box(o,timberDark,0,k,0,.208,.035,.18);
 stick(o,timberDark,[0,.19,0],[0,.31,0],.009);
 return o;
}
function ribbon(parent,x,y,z,color=0xb66177){
 const meshObject=mesh(parent,new T.PlaneGeometry(.088,.46,1,6),material(color,{side:T.DoubleSide}),x,y,z);
 updates.push(t=>{meshObject.rotation.y=.33*Math.sin(t*2+x);meshObject.rotation.z=.14*Math.sin(t*2.3+z);});
 return meshObject;
}
function moss(parent,x,z,y=.028){
 for(let i=0;i<4;i++){
  const g=oval(parent,shrub,x+between(-.21,.21),y,z+between(-.21,.21),between(.11,.29),between(.045,.12),between(.13,.23));
  g.rotation.y=between(0,6);
 }
}
function stripeRoof(parent,w,d,y,rise,color=tile,cover=false){
 const ridge=group(parent,0,y,0);
 const width=w/2+.26;
 for(const side of [-1,1]){
  const length=Math.hypot(width,rise);
  const roof=group(ridge,side*width/2,rise/2,0);
  roof.rotation.z=-side*Math.atan2(rise,width);
  box(roof,color,0,0,0,length,.13,d+.52);
  for(let row=0;row<6;row++){
   const x=side*(row/5-.5)*length;
   for(let col=0;col<Math.floor(d/.25)+2;col++){
    if(cover&&row<5&&col%5!==2)continue;
    oval(roof,color,x,.064,-d/2-.13+col*.25,.29,.040,.115);
   }
  }
  box(roof,timberDark,0,-.016,(d+.52)/2,length+.11,.16,.075);
  if(cover){
   for(let l=0;l<9;l++)oval(roof,snow,-.14+.15*Math.sin(l*1.8),.15,-d*.42+l*d*.106,length*.42,.11,d*.121);
  }
 }
 stick(ridge,color,[0,rise+.07,-d/2-.28],[0,rise+.07,d/2+.27],.092);
 return ridge;
}
function japaneseHome(parent,x,z,snowRoof=false){
 const house=group(parent,x,0,z);
 const walls=material(0xf0ddbd), paper=material(0xf4dfb8,{emissive:0xf3a34b,emissiveIntensity:.10,transparent:true,opacity:.76});
 box(house,timberDark,0,.18,0,6.55,.35,3.75);
 box(house,timber,0,.37,.35,6.65,.14,4.48);
 for(let i=0;i<24;i++)box(house,timberDark,-3.20+i*.277,.449,2.18,.013,.010,1.48);
 box(house,walls,0,1.58,-1.86,6.32,2.31,.125);
 for(const sign of [-1,1]){
  box(house,walls,sign*3.14,1.60,-.36,.15,2.31,3.03);
  box(house,timberDark,sign*3.24,1.67,1.65,.18,2.50,.15);
 }
 for(const x of [-2.1,0,2.1])box(house,timberDark,x,1.62,1.56,.13,2.43,.13);
 box(house,timberDark,0,2.79,1.56,6.45,.16,.19);
 box(house,timberDark,0,.53,1.54,6.29,.073,.105);
 const doors=[];
 for(const x of [-2.61,-.57,1.53,2.58]){
  const door=group(house,x,1.65,1.53);
  box(door,paper,0,0,0,.96,2.17,.037);
  for(const a of [-.47,-.15,.15,.47])box(door,timberDark,a,0,.02,.041,2.21,.058);
  for(let i=0;i<7;i++)box(door,timberDark,0,-1.07+i*.355,.027,1.00,.032,.050);
  if(x===-.57)doors.push(door);
 }
 let open=true;
 doors.forEach(door=>{
  action(door,()=>{open=!open;});
  updates.push((t,dt)=>{door.position.x=T.MathUtils.damp(door.position.x,open?-1.07:-.08,5,dt);});
 });
 stripeRoof(house,6.65,4.07,2.83,1.23,tile,snowRoof);
 const tatami=material(0xb3a178),edge=material(0x677078);
 for(let i=0;i<5;i++)for(let j=0;j<3;j++){
  box(house,tatami,-2.5+i*1.25,.455,-1.3+j*.93,1.212,.043,.91);
  box(house,edge,-3.09+i*1.25,.482,-1.3+j*.93,.025,.012,.91);
 }
 const indigo=material(0x516287);
 box(house,timberDark,.46,.742,-.45,1.48,.12,.94);
 box(house,indigo,.46,.643,-.45,1.63,.15,1.08);
 for(const x of [-.47,1.48])box(house,indigo,x,.50,-.43,.54,.10,.40);
 box(house,timberDark,-2.38,.87,-1.27,.91,.77,.61);
 for(let i=0;i<4;i++)box(house,cream,-2.69+i*.17,1.36,-1.25,.11,.31,.33);
 sign(house,-.10,1.94,-1.76,.76,.94,(ctx,w,h)=>{
  ctx.fillStyle='#f5e9d1';ctx.fillRect(0,0,w,h);ctx.fillStyle='#a9b3a8';ctx.beginPath();
  ctx.moveTo(0,h*.8);ctx.lineTo(w*.52,h*.29);ctx.lineTo(w,h*.72);ctx.fill();
 });
 const pot=material(0x827a66);
 oval(house,pot,-.05,.525,2.21,.135,.115,.125);
 for(const x of [-.31,.21])oval(house,cream,x,.493,2.18,.064,.039,.062);
 box(house,cream,.47,.478,2.17,.28,.026,.22);
 for(const x of [-2.76,2.74])paperLantern(house,x,2.36,1.88);
 box(house,timber,0,.17,2.53,1.49,.28,.49);
 lamp(house,2.23,.46,2.19,.48);
 return house;
}
function sceneBackdrop(){
 if(!PROJECT.paper)return;
 viewport.classList.add('paper');
 const screen=document.createElement('div');screen.className='screenprint';screen.setAttribute('aria-hidden','true');viewport.append(screen);
}



function harborScene(){
 palettes[0].sky.set(0x91bfd3);palettes[0].lower.set(0xf2e6ce);
 palettes[1].sky.set(0xd38ca8);palettes[1].lower.set(0xffb17c);
 palettes[2].sky.set(0x171b37);palettes[2].lower.set(0x624b79);
 const horizon=new T.Mesh(new T.PlaneGeometry(104,44),new T.ShaderMaterial({
  uniforms:{stageTime:{value:0}},depthWrite:false,
  vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
   varying vec2 p;uniform float stageTime;
   void main(){
    float dusk=clamp(stageTime,0.,1.),night=max(0.,stageTime-1.);
    vec3 bottom=mix(mix(vec3(.83,.91,.91),vec3(.99,.54,.36),dusk),vec3(.33,.25,.47),night);
    vec3 top=mix(mix(vec3(.34,.65,.83),vec3(.57,.31,.57),dusk),vec3(.087,.10,.22),night);
    vec3 color=mix(bottom,top,smoothstep(.02,.82,p.y));
    float haze=sin(p.x*55.+cos(p.y*37.)*1.3)*.25+sin(p.x*90.+p.y*48.)*.2;
    float cloud=pow(max(0.,sin(p.y*61.+sin(p.x*17.)+haze)),8.)*(.5+.5*sin(p.x*12.));
    color=mix(color,mix(vec3(.89,.92,.91),vec3(1.,.638,.60),dusk),cloud*.12*(1.-night));
    gl_FragColor=vec4(color,1.);
   }`
 }));
 horizon.position.set(0,15,-48);horizon.renderOrder=-5;world.add(horizon);
 updates.push(()=>horizon.material.uniforms.stageTime.value=period);
 const sea=water(world,{w:73,d:49,z:-16,y:-.05});
 const lawn=box(world,material(0x85a778),0,-.102,12.25,30,.24,15.5);
 action(lawn,()=>{windAt=sim;burstTime=sim;festivalBurst.set(2.2,6.3,11.5);});
 grass(world,12800,[-5,5,4.6,10]);
 shade(world,.78,.023,6.97,3.1,1.29,.67);
 const lawnMap=paint(512,512,c=>{
  c.fillStyle='#a2b58b';c.fillRect(0,0,512,512);
  for(let i=0;i<3400;i++){
   c.fillStyle=i%3?'#37543621':'#eedb8461';c.beginPath();
   c.ellipse(256+251*Math.sin(i*23.3),256+253*Math.sin(i*1.12),3+i%8,2+i%5,0,0,6.29);c.fill();
  }
 });lawn.material.map=lawnMap;
 const tree=floweringTree(world,3.00,7.83,5.74,0,-1.03,0,1.36);
 floweringTree(world,-3.87,7.29,7.43,0,1.41,0,1.14);
 bench(world,.78,.02,6.97,Math.PI-.09);
 lamp(world,1.86,.024,7.42,3.29);
 // Blurred shoreline silhouettes sit behind the restaurants and opera house.
 for(let i=0;i<12;i++)oval(world,material(0x879daa),-28+i*5.6,-.21,-37,5.1,.83+random()*.68,2.3);
 box(world,material(0x979d9e),7.3,.09,-17,38,.27,4.1);
 const tideWall=material(0x6f777c);
 box(world,tideWall,6.9,.10,-14.94,37.7,.32,.18);
 const ivoryShop=material(0xe8dac4);const facade=[0xd9bb9e,0xa997a6,0xafa8a3,0xd4c3ac,0xb0bbc0];
 for(let i=0;i<17;i++){
  const x=-11.1+i*1.38,h=between(1.09,1.96);if(x>=-7&&x<.8)continue;if(x>1.4&&x<8.4)continue;
  box(world,material(facade[i%5]),x,h/2,-17,1.36,h,1.59);
   for(let j=-1;j<=1;j++){
    box(world,metal,x+j*.39,.51,-16.19,.35,.66,.04);
    box(world,ivoryShop,x+j*.39,.83,-16.14,.39,.06,.09);
    if(h>1.34)box(world,metal,x+j*.39,1.18,-16.19,.29,.39,.04);
   }
   for(let side of [-1,1])box(world,ivoryShop,x+side*.62,h*.5,-16.17,.083,h,.14);
  box(world,timberDark,x,h+.035,-17,1.31,.08,1.68);
  const canopy=material([0xab6966,0x507b82,0xe1be8f][i%3]);
  box(world,canopy,x,.86,-16,1.21,.074,.47).rotation.x=.3;
  if(i%2)for(const side of [-1,1])box(world,tile,x+side*.318,h+.14,-17,.75,.083,1.69).rotation.z=-side*.45;
  for(let j=0;j<3;j++){
   box(world,warm,x-.39+j*.38,.44,-16.15,.22,.41,.032);
   if(h>1.3)box(world,glass,x-.39+j*.38,1.10,-16.17,.22,.34,.053);
  }
  for(let s=0;s<3;s++)oval(world,warm,x-.45+s*.45,.89,-15.90,.028,.029,.029);
  if(i%3===0)lamp(world,x,0,-15.48,1.12);
 }
 for(let i=0;i<25;i++){
  const x=-12+i*1.45+between(-.25,.22),h=between(1.73,5.4);
  if(x>-.6)continue;const z=-27-between(0,7);
  const w=between(.71,1.59),dep=between(.75,1.73),floors=Math.round(h/.34);
  const map=paint(144,32*floors,(c,a,b)=>{
   const grad=c.createLinearGradient(0,0,0,b);grad.addColorStop(0,'#b4c4d5');grad.addColorStop(1,'#757997');c.fillStyle=grad;c.fillRect(0,0,a,b);
   for(let j=0;j<floors;j++)for(let k=0;k<6;k++){
    c.fillStyle=(k*7+j*3+i)%9===0?'#efd3a1':(j+k)%3?'#68869a':'#86a0b6';
    c.fillRect(k*24+2,j*32+3,20,22);
   }
  });
  const high=material([0xe3dbde,0xdde4ee,0xc5e3ea,0xf7f2f1][i%4],{map,emissiveMap:map,emissive:0xffbd88,emissiveIntensity:0});
  updates.push(()=>high.emissiveIntensity=Math.max(0,period-1)*.45);
  if(i%4===2)stick(world,high,[x,0,z],[x,h,z],w*.54,w*.46,24);
  else box(world,high,x,h/2,z,w,h,dep);
  box(world,tideWall,x,h+.12,z,w*.71,.24,dep*.59);
  if(i%3===0)stick(world,metal,[x,h,z],[x,h+.76,z],.04,.013);
 }
 const opera=group(world,-3.1,.33,-12.93);
 const ivory=material(0xf5e9d0);
 box(opera,material(0xb5a391),0,.21,0,7.4,.49,4.42);
 

 // Paired vaults with radial seams and recessed glass at the open end
 const pane=material(0x394f5c,{side:T.DoubleSide,metalness:.21,roughness:.22});
 const shell=material(0xfff7dc,{side:T.DoubleSide,roughness:.43,emissive:0xf1e3c2,emissiveIntensity:.16});
 const edge=material(0xd5c4a7);
 function sail(x,z,h,w,d,turn){
  const g=group(opera,x,.115,z);g.rotation.y=turn;
  function P(u,v){
   const a=u*1.21,arc=Math.cos(v*Math.PI*.5);
   return [w*v*(.78+.22*u),h*Math.sin(a)*arc/.935,d*(.56-Math.cos(a)*.92+.39*u*arc**1.55)];
  }
  function surface(fn,mat,n,m){
   const xyz=[],idx=[];
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    xyz.push(...fn(j/m,2*i/n-1));let k=j*(n+1)+i;
    if(i&&j)idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setIndex(idx);geo.computeVertexNormals();mesh(g,geo,mat);
  }
  surface(P,shell,40,26);
  const windowPoint=(u,v)=>{let [a,b,c]=P(1,v);return [a,b*u,c-.33*(1-u)]};
  surface(windowPoint,pane,40,2);
  for(let j=-9;j<=9;j++){
   let v=j/10;
   line(g,edge,Array.from({length:15},(_,k)=>P(k/14,v)),.009,16);
   stick(g,edge,windowPoint(0,v),windowPoint(1,v),.014);
  }
  line(g,ivory,Array.from({length:41},(_,k)=>P(1,k/20-1)),.045,40);
 }
 [[-2.38,.05,1.43,.91,1.9,1.47],[-1.59,-.12,2.21,1.12,2.54,1.51],[-.55,-.22,2.94,1.24,3.03,1.49],[.73,.41,2.3,1.04,2.46,-1.52],[1.65,.39,1.75,.92,2.04,-1.49],[2.38,.37,1.11,.78,1.88,-1.5]].forEach(p=>sail(...p));
 box(opera,edge,0,-.21,0,7.48,.44,4.66);
 for(let i=0;i<17;i++)box(opera,i%2?edge:ivory,0,.11-i*.031,2.04+i*.09,4.18,.054,.14);
 for(const side of [-1,1]){
  box(opera,pane,side*2.91,-.146,2.36,1.57,.34,.08);
  for(let j=0;j<9;j++)box(opera,edge,side*(2.14+j*.19),-.15,2.42,.056,.36,.11);
  box(opera,edge,side*2.91,.041,2.43,1.63,.09,.18);
 }
 const bridge=group(world,6.13,0,-23.6);bridge.scale.set(.61,1.05,.84);
 const bridgeColor=material(0x56667a);
 box(bridge,bridgeColor,0,1.30,0,21,.24,1.05);
 for(const z of [-.63,.63]){
  const arc=[];
  for(let i=0;i<=22;i++){
   const u=i/22*2-1;const x=u*10.1,y=1.47+3.62*(1-u*u);arc.push([x,y,z]);
   stick(bridge,bridgeColor,[x,1.32,z],[x,y,z],.024);
   
  }
  line(bridge,bridgeColor,arc,.09,38);
  const upper=arc.map(([x,y,z])=>[x,y+.44+.27*Math.pow(x/10,2),z]);
  line(bridge,bridgeColor,upper,.084,38);
  for(let j=1;j<upper.length;j++)stick(bridge,bridgeColor,upper[j],arc[j-1],.039);
 }
 for(const x of [-9.7,9.7]){
  box(bridge,material(0x9d9b9c),x,1.56,0,.78,3.16,1.38);
  box(bridge,material(0xaaa8a6),x,3.16,0,.93,.28,1.48);
 }
 const boats=[];
 for(let i=0;i<5;i++){
  const boat=group(world,0,0,0);boat.rotation.y=Math.PI/2;

  const ferry=i%2,navy=material(ferry?0x125348:0x183850),trim=material(0xf4b142),white=material(0xfff6e1),dark=material(0x213645);
  const fabric=material(i===2?0xe4a16c:0xb6ceda,{side:T.DoubleSide});
  function grid(m,n,f,mat){
   const xyz=[],idx=[];
   for(let j=0;j<=n;j++)for(let k=0;k<=m;k++){
    xyz.push(...f(k/m,j/n));let a=xyz.length/3-1;
    if(j&&k)idx.push(a-m-2,a-m-1,a,a-m-2,a,a-1);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(idx);g.computeVertexNormals();
   mat.side=T.DoubleSide;return mesh(boat,g,mat);
  }
  const path=(mat,fn,r)=>line(boat,mat,Array.from({length:23},(_,k)=>fn(k/22)),r,28);
  function chine(u,v){
   const t=u*2-1;
   const w=ferry?.291*(1-.78*t**6):.231*(1-.18*t-.82*t**2);
   return [v*w,.146+.064*t*t,t];
  }
  grid(32,2,(u,v)=>chine(u,2*v-1),white);
  for(let d of [-1,1]){
   grid(32,8,(u,v)=>{let [x,y,z]=chine(u,d);return [x*Math.sqrt(v),-.118+v*(y+.118),z*(.79+.21*v)]},navy);
   path(ferry?trim:white,u=>chine(u,d),.016);
   path(metal,u=>{let [x,y,z]=chine(u,d);return [x,y+.079,z]},.005);
   for(let k=0;k<=10;k++){let [x,y,z]=chine(k/10,d);stick(boat,metal,[x,y,z],[x,y+.08,z],.005)}
  }
  function cabin(y,w,l,h,mat){
   const ring=(u,v)=>{let a=u*2*Math.PI;const f=x=>Math.sign(x)*Math.abs(x)**.39;return [w*f(Math.sin(a))*(1-.08*v),y+h*v,l*f(Math.cos(a))*(1-.13*v)]};
   grid(48,1,ring,mat);
   grid(48,4,(u,v)=>{let [x,b,z]=ring(u,1);return [x*v,b+.02*(1-v*v),z*v]},white);
   for(let d of [-1,1])for(let k=-4;k<=4;k++)box(boat,dark,d*w*.963,y+h*.56,k*l*.162,.018,h*.58,l*.135).rotation.z=d*.09;
  }
  if(ferry){
   cabin(.148,.258,.81,.214,trim);cabin(.366,.231,.697,.17,white);
   for(let d of [-1,1]){
    stick(boat,navy,[0,.54,d*.23],[0,.68,d*.23],.073,.066,18);
    stick(boat,trim,[0,.64,d*.23],[0,.673,d*.23],.069);
    for(let k of [-1,1])mesh(boat,new T.TorusGeometry(.043,.011,8,22),material(0xe65827),d*.274,.267,k*.59).rotation.y=Math.PI/2;
   }
   stick(boat,metal,[0,.54,0],[0,.825,0],.012,.007);
  }else{
   cabin(.151,.156,.411,.114,white);
   stick(boat,metal,[0,.154,.08],[0,1.51,.08],.014,.009);
   stick(boat,metal,[0,.344,.08],[0,.344,-.8],.012);
   for(let d of [-1,1]){
    const sail=(u,v)=>[.157*Math.sin(Math.PI*u)*(1-v),.36+v*(d>0?.998:1.113)+u*.042,.08+d*(.016+.813*u*(1-v)+(d>0?.069*v:0))];
    grid(16,18,sail,d>0?fabric:white);
    path(navy,v=>sail(1,v),.005);
    for(let k=1;k<5;k++)path(ivory,u=>sail(u,k/5),.003);
    stick(boat,metal,[0,1.49,.08],[0,.21,d*.98],.004);
   }
  }
  const wake=[];
  for(let d of [-1,1])for(let k=0;k<3;k++){
   const foam=new T.MeshBasicMaterial({color:0xedffff,transparent:true,depthWrite:false,side:T.DoubleSide});
   wake.push(grid(28,1,(u,v)=>[d*(.196+u*(.39+k*.085)+.029*Math.sin(u*31+k)+.054*v*(1-u)),.014,-.51-u*1.58],foam));
  }
  boats.push({boat,wake});
 }
 const travelers=[];
 for(let i=0;i<23;i++){
  const person=group(world,0,.26,-15.21-between(0,.48));
  oval(person,material(i%2?0x987990:0x928579),0,.11,0,.041,.093,.036);
  oval(person,ivory,0,.218,0,.027,.027,.027);
  travelers.push(person);
 }
 const gulls=[];
 for(let i=0;i<3;i++){
  const gull=group(world);
  const wings=[-1,1].map(side=>{const upper=group(gull);oval(upper,ivory,side*.17,.015,0,.20,.024,.057);return upper;});
  gulls.push({gull,wings});
 }
 const stars=new T.BufferGeometry();
 stars.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:95},()=>[between(-33,33),between(9,30),-37]).flat(),3));
 const starField=new T.Points(stars,new T.PointsMaterial({color:0xffecca,size:.085,transparent:true,opacity:0}));world.add(starField);
 updates.push(t=>{
  boats.forEach(({boat,wake},i)=>{
   const d=i%2?1:-1;const travel=((i*7+t*(.7+i*.15))%32+32)%32;
   boat.position.set(d*(travel-16),.025+.036*Math.cos(t*2+i),-1.1-i*2.0);
   boat.rotation.y=Math.PI/2*d;boat.rotation.z=.04*Math.sin(t*1.2+i);
   wake.forEach((part,j)=>{part.material.opacity=(.18-j*.02)*(.8+.2*Math.sin(t*4+j));});
  });
  travelers.forEach((p,i)=>{p.position.x=-10+(i*2.79+t*(i%2?.37:-.19)+333)%31;p.position.y=.23+.016*Math.cos(t*8+i);});
  gulls.forEach(({gull,wings},i)=>{
   gull.visible=period<.85;gull.position.set(-14+(t*1.6+i*2.2)%31,1.41+i*.34+.20*Math.sin(t*.64+i),-5.6-i*1.3);
   wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*(.15+.42*Math.sin(t*7+i*.7)));
  });
  starField.material.opacity=Math.max(0,period-1.32)*(.75+.17*Math.sin(t*1.8));
 });
 const hazeMap=paint(128,256,(ctx,w,h)=>{
  for(let y=0;y<h;y++){
   const vertical=Math.sin(y/h*Math.PI)**1.25;
   const cross=ctx.createLinearGradient(0,0,w,0);
   cross.addColorStop(0,'#fff6d900');cross.addColorStop(.46,'#fff6d91a');cross.addColorStop(.57,'#fff6d91a');cross.addColorStop(1,'#fff6d900');
   ctx.globalAlpha=vertical;
   ctx.fillStyle=cross;ctx.fillRect(0,y,w,1);
  }
 });
 for(let i=0;i<3;i++){
  const beam=mesh(world,new T.PlaneGeometry(1.35+i*.28,5.85),new T.MeshBasicMaterial({
   map:hazeMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }),.82-i*.78,2.82,7.48-i*.48);
  beam.rotation.z=-.14+i*.035;
  updates.push(t=>{beam.material.opacity=(solar?Math.max(0,1-period/1.39):0)*(.50+.19*Math.sin(t*1.42+i*.91));});
 }
 const grassLight=new T.SpotLight(0xffe5bf,12,14,.47,.79,1);
 grassLight.position.set(1.2,9,7.5);grassLight.target.position.set(-.7,0,10.5);world.add(grassLight,grassLight.target);
 updates.push(t=>{grassLight.visible=period<1.7&&solar;grassLight.intensity=11*(1-period/1.7);grassLight.target.position.x=-.7+.26*Math.sin(t*1.45);});
 falling(world,145,[-10,10,3,16,9]);
 times(['午后','傍晚','夜晚']);
 const cycle=button('轮播',b=>{auto=!auto;b.textContent=auto?'停止轮播':'轮播';});cycle.dataset.cycle='yes';
 button('暂停',b=>{paused=!paused;b.textContent=paused?'继续':'暂停';});
 button('阳光',b=>{solar=!solar;b.textContent=solar?'阳光':'恢复阳光';});
 button('纯享',quiet);button('全屏',()=>{if(document.fullscreenElement)document.exitFullscreen();else viewport.requestFullscreen?.();});
}


harborScene();
requestAnimationFrame(animate);

