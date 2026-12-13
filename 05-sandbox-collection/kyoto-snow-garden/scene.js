'use strict';
const PROJECT = {"kind": "kyoto", "paper": true, "distance": 26, "pitch": 0.37, "focus": [0, 2.28, 0.16]};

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
function box(parent,mat,x,y,z,w,h,d){
 if(Math.min(w,h,d)>.049)return mesh(parent,bevel(w,h,d),mat,x,y,z);const obj=mesh(parent,geomBox,mat,x,y,z);obj.scale.set(w,h,d);return obj;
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
 stick(obj,metal,[0,0,0],[0,height,0],.038);
 box(obj,metal,0,.058,0,.17,.12,.17);
 box(obj,warm,0,height-.05,0,.22,.24,.22);
 const top=mesh(obj,new T.ConeGeometry(.20,.15,4),metal,0,height+.16,0);
 top.rotation.y=Math.PI/4;
 const light=new T.PointLight(0xffbe79,0,3.6,1.75);light.position.y=height;obj.add(light);lamps.push(light);
 return obj;
}
function bench(parent,x,y,z,turn=0,color=purple){
 const p=group(parent,x,y,z);p.rotation.y=turn;
 for(const a of [-.69,.69]){
  stick(p,metal,[a,0,-.25],[a,.44,-.22],.035);
  stick(p,metal,[a,0,.22],[a,.44,.23],.035);
  stick(p,metal,[a,.39,-.23],[a,1.08,-.26],.032);
 }
 for(let i=0;i<5;i++)box(p,color,0,.43,-.205+i*.10,1.86,.062,.085);
 for(let i=0;i<4;i++)box(p,color,0,.69+i*.105,-.251,1.86,.079,.060);
 return p;
}
function stone(parent,x,y,z,r,color=0x82918c){
 const geo=new T.DodecahedronGeometry(1,1),a=geo.attributes.position;
 for(let i=0;i<a.count;i++){
  let v=new T.Vector3().fromBufferAttribute(a,i);v.multiplyScalar(.99+.114*Math.sin(v.x*4+x)*Math.cos(v.y*4+z)+.074*Math.sin(v.z*7+x));a.setXYZ(i,...v.toArray());
 }
 const p=mesh(parent,geo,material(color),x,y,z);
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
let dotSize=3;
const target=PROJECT.dots?new T.WebGLRenderTarget(640,800,{minFilter:T.LinearFilter,magFilter:T.LinearFilter}):null;
const pixelTarget=PROJECT.pixel?new T.WebGLRenderTarget(480,320,{minFilter:T.NearestFilter,magFilter:T.NearestFilter}):null;
const screen=new T.Scene();
const screenCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
const pixelSize=new T.Vector2();
if(pixelTarget){
 const square=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:pixelTarget.texture,depthTest:false}));
 screen.add(square);
}
if(target){
 const filter=new T.ShaderMaterial({
  uniforms:{image:{value:target.texture},pixels:{value:pixelSize},grain:{value:dotSize}},
  vertexShader:'varying vec2 tex; void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   uniform sampler2D image;uniform vec2 pixels;uniform float grain; varying vec2 tex;
   void main(){
    vec2 grid=max(pixels/grain,vec2(1.));vec2 cell=floor(tex*grid);vec2 f=fract(tex*grid)-.5;
    vec3 base=texture2D(image,(cell+.5)/grid).rgb;
    float n=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
    float stroke=1.-smoothstep(.24,.53,length(vec2(f.x,f.y*.78+f.x*.25)));
    float ink=mix(.63,.88,n)+stroke*.54;
    gl_FragColor=vec4(pow(max(base,vec3(0.)),vec3(.74))*ink,1.);
   }`
 });
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),filter));
 button('字符精细度',b=>{dotSize=dotSize===3?5:3;filter.uniforms.grain.value=dotSize;b.textContent=dotSize===3?'字符 · 细':'字符 · 粗';});
}
function resize(){
 const w=viewport.clientWidth,h=viewport.clientHeight;
 if(!w||!h)return;
 aspect=w/h;
 const scale=Math.min(devicePixelRatio,1.65);
 renderer.setPixelRatio(scale);renderer.setSize(w,h);
 if(pixelTarget)pixelTarget.setSize(Math.max(1,Math.round(w*.43)),Math.max(1,Math.round(h*.43)));
 if(target){target.setSize(Math.round(w*scale),Math.round(h*scale));pixelSize.set(w*scale,h*scale);}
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
  const effective=distance*(aspect<.80&&!PROJECT.dots?1.19:1);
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
 if(target){
  const old=scene.background;
  scene.background=colorMix.copy(palettes[0].sky).lerp(palettes[2].sky,period/2);
  renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);
  scene.background=old;renderer.render(screen,screenCamera);
 }else if(pixelTarget){
  renderer.setRenderTarget(pixelTarget);renderer.render(scene,camera);renderer.setRenderTarget(null);
  renderer.render(screen,screenCamera);
 }else renderer.render(scene,camera);
 first=false;
}



const bark=material(0x624957);
const shrub=material(0x6d936c);
const petalMat=material(0xffaeb8,{side:T.DoubleSide});
const blossoms=[
 [0x9171ad,0xb191cf,0xceafe1,0xe5c4e9],
 [0xcd8c99,0xf0bdc3,0xffdee1,0xfff3ea]
];
const flowerGeo=(()=>{
 const p=[];
 for(let i=0;i<5;i++){
  const a=i*Math.PI*2/5,c=Math.cos(a),s=Math.sin(a);
  const tip=[c*.81,.17,s*.81];
  const q=[Math.cos(a-.37)*.58,.09,Math.sin(a-.37)*.58];
  const r=[Math.cos(a+.37)*.58,.11,Math.sin(a+.37)*.58];
  p.push(0,-.14,0,...q,...tip,0,-.14,0,...tip,...r);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.computeVertexNormals();return geo;
})();
const dummy=new T.Object3D();
function flowers(parent,clusters,palette,population=34){
 const petals=new T.InstancedMesh(flowerGeo,material(0xffffff,{side:T.DoubleSide}),clusters.length*population);
 const c=new T.Color();
 let index=0;
 for(const [x,y,z,size] of clusters){
  for(let i=0;i<population;i++){
   const angle=between(0,Math.PI*2),r=Math.sqrt(random())*size;
   const scale=between(.063,.142)*(1+size*.29);
   dummy.position.set(x+Math.cos(angle)*r,y+between(-1,.65)*size*.59,z+Math.sin(angle)*r*.83);
   dummy.rotation.set(between(-.9,.9),between(0,8),between(-1,1));dummy.scale.setScalar(scale);
   dummy.updateMatrix();petals.setMatrixAt(index,dummy.matrix);
   c.set(palette[Math.floor(random()*palette.length)]);petals.setColorAt(index++,c);
  }
 }
 parent.add(petals);petals.receiveShadow=true;
 return petals;
}
function limb(p,pts,r,end){
 const branch=line(p,bark,pts,r,10),g=branch.geometry,curve=g.parameters.path,a=g.attributes.position;
 for(let j=0;j<=10;j++){
  const u=j/10,v=curve.getPointAt(u);
  for(let i=j*7;i<j*7+7;i++){
   const q=new T.Vector3().fromBufferAttribute(a,i).sub(v).multiplyScalar(mix(1,end/r,u)).add(v);
   a.setXYZ(i,q.x,q.y,q.z);
  }
 }
 g.computeVertexNormals();return curve;
}
function floweringTree(parent,x,z,height,kind=0,lean=.3,y=0,spread=1){
 const tree=group(parent,x,y,z);
 contact(tree,0,.023,0,height*.49,height*.49);const clusters=[];
 const p0=[0,0,0],p1=[lean*.28,height*.34,-.13],p2=[lean,height*.64,.04],p3=[lean*.75,height*.83,.12];
 const trunk=line(tree,bark,[p0,p1,p2,p3],height*.042,24);
 const path=trunk.geometry.parameters.path,verts=trunk.geometry.attributes.position;
 for(let i=0;i<verts.count;i++){
  const u=Math.floor(i/7)/24,p=path.getPointAt(u),v=new T.Vector3().fromBufferAttribute(verts,i);
  v.sub(p).multiplyScalar(1.07-.72*u+.71*Math.exp(-u*22)).add(p);verts.setXYZ(i,...v.toArray());
 }
 trunk.geometry.computeVertexNormals();
 for(let i=0;i<8;i++){
  const a=i*2.399;stick(tree,bark,[.08*Math.cos(a),.42,.08*Math.sin(a)],[.54*Math.cos(a),.019,.54*Math.sin(a)],.129,.021);
 }
 for(const sign of [-1,1])stick(tree,bark,[.39*sign,.014,.16],[0,.36,0],.035,height*.037);
 const branches=9;
 for(let i=0;i<branches;i++){
  const angle=i*2.399+lean+.18*Math.cos(z*3+i);
  const start=path.getPointAt(.29+i*.071).toArray();
  const radius=height*(.452-.021*i)*spread,up=height*(.285-.013*i);
  const pt=(t,a,h)=>[start[0]+Math.cos(a)*radius*t,start[1]+up*h,start[2]+Math.sin(a)*radius*t];
  const mid=pt(.52,angle+.13,.62),end=pt(1,angle,1.09);
  const branchPath=limb(tree,[start,pt(.26,angle+.17,.41),mid,pt(.81,angle-.05,.754),end],height*.023,height*.004);
  for(let j=0;j<5;j++){
   const d=angle+(j-2)*.48,u=.37+.125*j;
   const root=branchPath.getPointAt(u).toArray();
   const tip=[root[0]+Math.cos(d)*height*.165*spread,root[1]+height*(.04+.16*Math.sin(j*13+i*8)**2),root[2]+Math.sin(d)*height*.167*spread];
   limb(tree,[root,[mix(root[0],tip[0],.52),tip[1]-.051,mix(root[2],tip[2],.43)],tip],height*.008,height*.001);
   clusters.push([...tip,height*between(.073,.135)]);
   clusters.push([tip[0]+Math.cos(d)*height*.074,tip[1]-.13,tip[2]+Math.sin(d)*height*.073,height*between(.048,.088)]);
  }
 }
 clusters.push([...p3,height*.145]);
 const canopy=flowers(tree,clusters,blossoms[kind],58);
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
function grass(parent,count,bounds,zRange){
 if(zRange)bounds=bounds.concat(zRange);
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
  dummy.rotation.set(0,between(0,7),between(-.35,.21));dummy.scale.setScalar(between(.055,.22));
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
 const reflected=new T.PerspectiveCamera(),reflectionTarget=new T.WebGLRenderTarget(448,256);
 const reflectionMatrix=new T.Matrix4();
 const uniforms={reflectionImage:{value:reflectionTarget.texture},reflectionMatrix:{value:reflectionMatrix},time:{value:0},period:{value:0},strike:{value:new T.Vector3(0,0,-100)},rain:{value:0},opacity:{value:1}};
 const shader=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:`
  uniform mat4 reflectionMatrix;varying vec4 mirrorPosition;uniform float time;varying vec3 p;
  void main(){p=position;vec3 q=position;q.y+=.021*sin(position.x*3.2+position.z*2.5-time*2.0)
  +.012*sin(position.z*7.0+time*2.6);mirrorPosition=reflectionMatrix*modelMatrix*vec4(q,1.0);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);}
 `,
 fragmentShader:`
  uniform sampler2D reflectionImage;varying vec4 mirrorPosition;uniform float time,period,rain,opacity;uniform vec3 strike;varying vec3 p;
  void main(){
   vec3 day=vec3(.22,.46,.51), dusk=vec3(.63,.41,.54),night=vec3(.091,.18,.34);
   vec3 color=mix(mix(day,dusk,clamp(period,0.,1.)),night,max(0.,period-1.));
   float bands=sin(p.z*24.+sin(p.x*4.8+timestep())*1.8+time*3.0);
   float grain=sin(p.x*18.+sin(p.z*12.7)*3.9+p.z*9.-time*1.9);
   float glitter=pow(max(0.,bands),8.)*smoothstep(.41,.96,grain)*(.26+.74*pow(.5+.5*sin(p.x*2.39+p.z*.47),2.));
   float caustic=.5+.5*cos(3.5*p.x+sin(p.z*2.6+time*.48)+.54*sin(4.3*p.z+time*.7)+.32*bands);
   color+=caustic*vec3(.074,.107,.089)+vec3(.041,.052,.048)*sin(1.53*p.z+.57*p.x+bands*.24);
   float r=length(p.xz-strike.xy);float age=time-strike.z;
   float ripple=(1.-smoothstep(.026,.11,abs(r-age*.78)))*exp(-age*.83);
   float reflection=pow(max(0.,sin(p.z*16.+time*2.+p.x*3.)),7.)*exp(-abs(sin(p.x*.77))*7.);
   float drops=pow(max(0.,sin(29.*length(fract(p.xz*2.8)-.5)-time*10.)),13.)*rain;
   color+=glitter*vec3(.24,.27,.26)+reflection*mix(vec3(.17,.22,.23),vec3(.34,.19,.08),period/2.)
    +(ripple*.27+drops*.12)*vec3(.8,.91,.94);
   vec2 uv=mirrorPosition.xy/mirrorPosition.w*.5+.5;
   uv+=vec2(grain*.004,.008*bands+.005*sin(p.x*8.+time));
   vec4 reflectedColor=texture2D(reflectionImage,uv);
   color=mix(color,pow(max(reflectedColor.rgb,vec3(.0)),vec3(.45)),reflectedColor.a*.44);
   gl_FragColor=vec4(color,opacity);
  }
 `.replace('timestep()','time*.65')});
 const obj=mesh(parent,surface,shader,x,y,z);obj.castShadow=false;
 const clipPlane=new T.Plane(new T.Vector3(0,1,0),-y-.006);
 updates.push(()=>{
  if(!first&&frame%3)return;
  reflected.copy(camera);reflected.position.y=2*y-camera.position.y;
  reflected.up.set(0,-1,0);reflected.lookAt(panTarget.x,2*y-panTarget.y,panTarget.z);
  reflected.updateMatrixWorld();reflectionMatrix.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
  const prev=renderer.getRenderTarget(),old=renderer.clippingPlanes,shadows=renderer.shadowMap.autoUpdate;
  obj.visible=false;renderer.shadowMap.autoUpdate=false;
  renderer.clippingPlanes=[clipPlane];renderer.setRenderTarget(reflectionTarget);renderer.render(scene,reflected);
  renderer.setRenderTarget(prev);renderer.clippingPlanes=old;renderer.shadowMap.autoUpdate=shadows;obj.visible=true;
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
  box(b,timber,0,h,z0,width,.113,length/13*.986).rotation.x= Math.atan(3.76*z0/(length*length));
 }
 for(const sign of [-1,1]){
  const x=width*.49*sign,points=[];
  for(let i=0;i<7;i++){
   const u=i/6*2-1,h=.23+.47*(1-u*u),z=u*length/2;
   box(b,timberDark,x,h+.35,z,.076,.67,.065);points.push([x,h+.65,z]);
  }
  line(b,timberDark,points,.054);
  line(b,timber,points.map(([x,y,z])=>[x,y-.34,z]),.031);
  line(b,timberDark,points.map(([x,y,z])=>[x,y-.725,z]),.081);
  for(const [x,y,z] of points){stick(b,gold,[x,y+.024,z],[x,y+.094,z],.057,.05);oval(b,gold,x,y+.126,z,.049,.06,.049)}
  for(const z of [-length*.48,length*.48])box(b,material(0x7e8380),x,.081,z,.27,.23,.38);
 }
 return b;
}

function turned(parent,mat,x,y,z,points,n=32){
 return mesh(parent,new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),n),mat,x,y,z);
}
const lanternSilk=material(0xffebcb,{emissive:0xff9944,emissiveIntensity:.32,map:paint(256,256,c=>{
 c.fillStyle='#fff4d9';c.fillRect(0,0,256,256);
 for(let i=0;i<32;i++){c.fillStyle='#a3594044';c.fillRect(0,i*8,256,1.05)}
 for(let x=31;x<256;x+=64)for(let j=0;j<5;j++){
  c.save();c.translate(x,124);c.rotate(j*1.257);c.fillStyle='#b44842cb';c.beginPath();c.ellipse(0,-13,4,12,0,0,7);c.fill();c.restore();
 }
})});
updates.push(()=>lanternSilk.emissiveIntensity=.27+period*.61);
function paperLantern(parent,x,y,z){
 const o=group(parent,x,y,z);
 turned(o,lanternSilk,0,0,0,Array.from({length:65},(_,i)=>[.086+.056*Math.sin(Math.PI*i/64)**.48+.002*Math.cos(i*Math.PI),i*.0053125-.17]));
 for(let k of [-.17,.17]){
  turned(o,timberDark,0,k,0,[[0,-.02],[.093,-.02],[.099,-.015],[.099,.014],[.093,.02],[0,.02]]);
  stick(o,gold,[0,k-.003,0],[0,k+.003,0],.10,.1,24);
 }
 line(o,timberDark,[[-.079,.19,0],[-.068,.228,0],[0,.25,0],[.068,.228,0],[.079,.19,0]],.006);
 stick(o,timberDark,[0,.25,0],[0,.31,0],.006);
 return o;
}
function ribbon(parent,x,y,z,color=0xb66177){
 const meshObject=mesh(parent,new T.PlaneGeometry(.088,.46,1,6),material(color,{side:T.DoubleSide}),x,y,z);
 updates.push(t=>{meshObject.rotation.y=.33*Math.sin(t*2+x);meshObject.rotation.z=.14*Math.sin(t*2.3+z);});
 return meshObject;
}
function riverEdge(x,z,side,alongZ){
 const radius=between(.12,.36),offset=between(-.09,.09);
 const across=alongZ?x:z,along=alongZ?z:x;
 for(let k=0;k<3;k++){
  const u=across+offset+between(-.14,.1),v=along+between(-.29,.29);
  stone(world,alongZ?u:v,.035,alongZ?v:u,k?radius*between(.24,.71):radius,[0x6d777b,0x8d887f,0x687976,0x969188][Math.floor(random()*4)]);
 }
 if(random()<.58){
  let u=across+side*.09,v=along+offset;
  const X=alongZ?u:v,Z=alongZ?v:u;
  grass(world,42,[X-.086,X+.086,Z-.085,Z+.085]);
 }
}
function moss(parent,x,z,y=.028){
 for(let i=0;i<4;i++){
  const g=oval(parent,shrub,x+between(-.21,.21),y,z+between(-.21,.21),between(.11,.29),between(.045,.12),between(.13,.23));
  g.rotation.y=between(0,6);
 }
}

// Small crafted details. Geometry cache keeps repeated woodwork light.
const moulds=new Map();
function bevel(w,h,d){
 const key=[w,h,d].join('/');
 if(moulds.has(key))return moulds.get(key);
 const radius=Math.min(.046,w*.19,h*.19,d*.19),size=[w,h,d];
 const geo=new T.BoxGeometry(w,h,d,4,4,4),a=geo.attributes.position,n=geo.attributes.normal;
 for(let i=0;i<a.count;i++){
  let p=new T.Vector3().fromBufferAttribute(a,i),core=p.clone();
  size.forEach((s,k)=>{
   const v=p.getComponent(k),c=Math.sign(v)*(s/2-radius);
   core.setComponent(k,Math.abs(v)<.00001?0:c);
   if(Math.abs(v)<s*.38)p.setComponent(k,core.getComponent(k));
  });
  const dir=p.sub(core).normalize();
  core.addScaledVector(dir,radius);a.setXYZ(i,...core.toArray());n.setXYZ(i,...dir.toArray());
 }
 moulds.set(key,geo);return geo;
}
const grainTex=paint(512,256,(c,w,h)=>{
 c.fillStyle='#f1e5db';c.fillRect(0,0,w,h);
 for(let i=0;i<300;i++){
  c.strokeStyle=i%3?'#69341930':'#ffffff5a';c.lineWidth=.45+i%5*.19;c.beginPath();
  const y=i*.87;
  for(let x=0;x<=w;x+=4)c.lineTo(x,y+Math.sin(x*.027+i*.03)*2+Math.sin(i*.83+x*.12)*.42+11*Math.sin((y-142)*.07)*Math.exp(-(((x-165)/36)**2+((y-142)/37)**2)));
  c.stroke();
 }
});
for(const m of [timber,timberDark,bark]){m.map=grainTex;m.bumpMap=grainTex;m.bumpScale=.018;}
const contactTex=paint(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#25162aac');g.addColorStop(.45,'#25162a64');g.addColorStop(1,'#25162a00');c.fillStyle=g;c.fillRect(0,0,128,128)});
const contactMat=new T.MeshBasicMaterial({map:contactTex,transparent:true,depthWrite:false});
function contact(p,x,y,z,w,d){
 const s=mesh(p,new T.PlaneGeometry(w,d),contactMat,x,y,z);s.rotation.x=-Math.PI/2;
}
function branchCloud(tree,h,small=false){
 if(small){
  const crown=group(tree),pine=material(0x244c46);
  let stem=[[0,0,0],[.13,h*.34,.035],[-.056,h*.63,.088],[.122,h*.93,.13]];
  limb(crown,stem,.108,.022);
  for(let i=0;i<8;i++){
   const u=i/8,a=tree.position.x+2.4*i,r=h*(.36-u*.21);
   const root=stem[i<4?1:2],tip=[root[0]+Math.cos(a)*r,root[1]+.1+.21*u,root[2]+Math.sin(a)*r];
   limb(crown,[root,[mix(root[0],tip[0],.6),tip[1]-.118,mix(root[2],tip[2],.6)],tip],.043,.011);
   for(let j=0;j<5;j++){
    let x=tip[0]+r*.27*Math.cos(j*2.4),z=tip[2]+r*.3*Math.sin(j*2.4),y=tip[1]+.058*Math.sin(j*5);
    oval(crown,pine,x,y,z,r*.47,.148,r*.434);oval(crown,snow,x,y+.098,z,r*.493,.128,r*.44);
   }
  }
  oval(crown,pine,.12,h*.93,.13,.39,.207,.35);oval(crown,snow,.125,h*.992,.13,.38,.163,.32);
  contact(tree,0,.009,0,h*.62,h*.61);return crown;
 }
 const leafGeometry=new T.SphereGeometry(1,8,5);const n=small?34:66,layer=new T.InstancedMesh(leafGeometry,material(0x315657),n*4),caps=new T.InstancedMesh(leafGeometry,snow,n*4);
 for(let i=0;i<n;i++){
  let a=i*2.399+h,u=i/n,r=h*(small?.34:.226)*(1-u*.81)*(.9+.13*Math.sin(i*8)),y=h*((small?.18:.29)+u*(small?.76:.68));
  for(let j=0;j<4;j++){
   let v=(j+1)*.225,rad=r*v,thick=r*(.13-.013*j)+.018;
   dummy.position.set(Math.cos(a)*rad+.28*u*(small?0:1),y+(.27-v*.33)*r,Math.sin(a)*rad-.08*u);
   dummy.rotation.set(0,-a,-.31,'YXZ');dummy.scale.set(r*.34,thick,r*.205);
   dummy.updateMatrix();layer.setMatrixAt(i*4+j,dummy.matrix);
   dummy.position.y+=thick*.79;dummy.scale.multiply(new T.Vector3(.91,.86,.95));dummy.updateMatrix();caps.setMatrixAt(i*4+j,dummy.matrix);
  }
 }
 tree.add(layer,caps);caps.receiveShadow=true;layer.receiveShadow=true;
 contact(tree,0,.009,0,h*.52,h*.52);
 return caps;
}
function shapedRoof(parent,w,d,y,rise,color=tile,cover=false){
 const ridge=group(parent,0,y,0),width=w/2+.33,depth=d+.75;
 const edge=material(0x364259),glaze=material(0x687b90);
 for(const side of [-1,1]){
  const at=(u,v,dy=0)=>[side*width*u,rise*(1-u)+.28*u**5+.12*(2*v-1)**8*u+dy,depth*(v-.5)];
  const sheet=(mat,n,m,fn)=>{
   const g=new T.PlaneGeometry(1,1,n,m),p=g.attributes.position;
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)p.setXYZ(j*(n+1)+i,...fn(i/n,j/m));
   g.computeVertexNormals();const skin=mat.clone();skin.side=T.DoubleSide;mesh(ridge,g,skin);
  };
  // Glazed courses overlap at their lower lip; vary the firing tone by tile.
  const g=new T.BufferGeometry(),xyz=[],rgb=[],idx=[];
  for(let i=0;i<15;i++)for(let j=0;j<30;j++){
   const start=xyz.length/3,clay=new T.Color(0x667788).multiplyScalar(.82+.24*(.5+.5*Math.sin(i*143+j*37+side)));
   for(let b=0;b<=6;b++)for(let a=0;a<=3;a++){
    xyz.push(...at((i+a/3)/15,(j+b/6)/30,.037*Math.cos(b*Math.PI/3)+a*.011));
    rgb.push(...clay.clone().multiplyScalar(a===0?.52:1).toArray());
    if(b&&a){let k=start+b*4+a;idx.push(k-5,k-1,k,k-5,k,k-4)}
   }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals();
  mesh(ridge,g,material(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.51}));
  sheet(edge,28,30,(u,v)=>at(u,v,-.047));
  const run=(v,dy)=>Array.from({length:16},(_,i)=>at(i/15,v,dy));
  for(const v of [0,1]){
   line(ridge,timberDark,run(v,-.079),.11);
   line(ridge,glaze,run(v,.024),.062);
  }
  for(let j=0;j<=30;j++){
   line(ridge,j%4?color:glaze,run(j/30,.027),.047,17);
   let p=at(1,j/30,.027);stick(ridge,edge,p,[p[0]+.07*side,p[1],p[2]],.061,.059,12);
  }
  for(let i=1;i<=15;i++)line(ridge,edge,Array.from({length:121},(_,j)=>at(i/15,j/120,.016+.037*Math.cos(j*Math.PI*.5))),.014,120);
  line(ridge,timberDark,Array.from({length:19},(_,j)=>at(1,j/18,-.084)),.086);
  if(cover)sheet(snow,48,68,(u,v)=>{
   const a=v*31+side,b=u*13;
   let t=u*(.96+.039*Math.sin(a)+.015*Math.cos(a*3)-.086*Math.sin(a*.39)**10);
   const feather=Math.min(1,(1-u)*14,v*50,(1-v)*50);
   return at(t,.012+.976*v+.006*Math.sin(b),.007+Math.sqrt(feather)*(.162+.031*Math.sin(b+a*.72)+.027*Math.sin(2*b-a)+.082*Math.exp(-((t-.78)**2)/.012)));
  });
 }
 for(let i=0;i<3;i++)stick(ridge,i===2?glaze:edge,[0,rise+.03+i*.076,-depth/2-.05*i],[0,rise+.03+i*.076,depth/2+.05*i],.135-i*.023, .135-i*.023,14);
 if(cover)line(ridge,snow,[[0,rise+.26,-depth/2],[0,rise+.29,0],[0,rise+.26,depth/2]],.119);
 return ridge;
}
function facade(house,winter){
 contact(house,0,.009,0,9.6,7.6);
 for(const z of [1.555,-1.86]){
  // Match the plaster infill and the underside of the curved verge.
  const top=x=>{let u=Math.abs(x)/3.655;return 2.83+1.23*(1-u)+.28*u**5+.12*(2*z/4.82)**8*u-.056};
  const form=new T.Shape();form.moveTo(-3.22,2.65);
  for(let i=-24;i<=24;i++){let x=i*3.22/24;form.lineTo(x,top(x))}
  form.lineTo(3.22,2.65);form.closePath();
  mesh(house,new T.ExtrudeGeometry(form,{depth:.092,bevelEnabled:false}),cream,0,0,z);
  let face=z>0?z+.11:z-.025;
  for(let i=-3;i<=3;i++){const x=i*1.028,h=top(x)-2.79;box(house,timberDark,x,2.79+h/2,face,.118,h,.09)}
  box(house,timber,0,3.24,face,4.44,.099,.11);
  box(house,timberDark,0,3.529,face,1.31,.363,.06);
  for(let i=-7;i<=7;i++)box(house,timber,i*.083,3.53,face+Math.sign(z)*.051,.032,.322,.044);
  for(const a of [-1,1])for(const b of [.19,.38]){
   box(house,timberDark,a*1.966,top(1.966)-.05,z+Math.sign(z)*b,.134,.124,.49);
  }
 }
 // Shallow secondary canopy over the engawa, with exposed rafters and rolled sudare.
 const patina=material(0x425551,{metalness:.43,roughness:.58});
 const awning=group(house,0,2.935,1.72);awning.rotation.x=.214;
 box(awning,timberDark,0,0,.49,6.93,.086,1.13);
 box(awning,patina,0,.049,.49,6.99,.033,1.16);
 for(let i=-12;i<=12;i++){
  box(awning,timber,i*.275,-.067,.49,.052,.081,1.154);
  if(i%2===0)box(awning,patina,i*.275,.076,.49,.023,.032,1.157);
 }
 if(winter){
  const g=new T.PlaneGeometry(6.965,1.13,80,16);g.rotateX(-Math.PI/2);
  const a=g.attributes.position;
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),z=a.getZ(i),t=Math.min(1,(.565-Math.abs(z))*21,(3.48-Math.abs(x))*6);
   a.setXYZ(i,x,.068+Math.max(0,t)*(.108+.026*Math.sin(x*5+z)+.017*Math.cos(x*11-z*4)),z+.49+.029*Math.sin(x*7));
  }
  g.computeVertexNormals();mesh(awning,g,snow);
 }
 stick(awning,patina,[-3.49,-.018,1.081],[3.49,-.018,1.081],.049,.049,16);
 const shade=paint(512,256,c=>{
  for(let i=0;i<45;i++){
   c.fillStyle=['#b38d5d','#d2aa76','#c39c67'][i%3];c.fillRect(0,i*6,512,4.8);
  }
  c.fillStyle='#4c392c';for(let i=0;i<10;i++)c.fillRect(16+i*53,0,3,256);
 });
 const blinds=material(0xffffff,{map:shade,alphaTest:.42,side:T.DoubleSide});
 for(const s of [-1,1]){
  let len=winter?.14:s>0?.51:.32;
  mesh(house,new T.PlaneGeometry(1.69,len),blinds,s*2.116,2.622-len/2,2.55);
  stick(house,timber,[s*2.116-.86,2.622-len,2.55],[s*2.116+.86,2.622-len,2.55],.053,.053,14);
  box(house,timberDark,s*3.19,1.522,2.52,.103,2.23,.104);
  box(house,timberDark,s*3.174,2.584,2.5,.34,.127,.204);
  box(house,timberDark,s*3.18,2.873,-.109,.138,.393,3.93);
  for(let i=0;i<8;i++)box(house,timber,s*3.226,.49+i*.114,-.36,.05,.112,3.04);
  for(let i=0;i<5;i++)box(house,timberDark,s*3.252,1.56,-1.84+i*.756,.094,2.29,.102);
  const inset=group(house,s*3.302,1.949,-.315);inset.rotation.y=s*Math.PI/2;
  box(inset,timberDark,0,0,0,2.401,1.12,.058);
  box(inset,material(0xd6bb8b,{emissive:0xa25c29,emissiveIntensity:.32}),0,0,.033,2.31,1.04,.016);
  for(let i=-13;i<=13;i++)box(inset,timber,i*.085,0,.063,.031,1.076,.043);
  for(let y of [-.556,0,.556])box(inset,timberDark,0,y,.081,2.408,.043,.072);
  box(inset,timberDark,0,-.59,.06,2.477,.067,.218);
  for(let i=0;i<12;i++)box(house,timber,s*3.37,3.015,-2.16+i*.39,.57,.085,.091);
  const p=group(house,s*2.96,.45,2.18);
  mesh(p,new T.CylinderGeometry(.17,.116,.245,20),tile,0,.125,0);
  for(let i=0;i<18;i++){
   let a=i*2.4;const leaf=oval(p,shrub,.12*Math.sin(a),.315+.044*Math.sin(i),.12*Math.cos(a),.044,.15,.045);leaf.rotation.set(.92*Math.cos(a),0,-.92*Math.sin(a));
  }
 }
 for(const x of [-2.3,-.83,.83,2.3])for(let j=0;j<3;j++)box(house,timber,x,.106+j*.096,2.49,1.42,.087,.12);
 for(const x of [-3.14,-1.49,1.49,3.14])stick(house,timberDark,[x,.008,2.46],[x,.36,2.46],.093);
 for(const x of [-.72,.72])stick(house,timber,[x,.04,2.52],[x,.36,2.52],.087);
 const l=new T.PointLight(0xffad53,0,4.6);house.add(l);l.position.set(.38,1.88,.47);lamps.push(l);
}
function japaneseHome(parent,x,z,snowRoof=false){
 const house=group(parent,x,0,z);
 const walls=material(0xf0ddbd), paper=material(0xf4dfb8,{emissive:0xf3a34b,emissiveIntensity:.10,transparent:true,opacity:.76});
 box(house,timberDark,0,.18,0,6.55,.35,3.75);
 box(house,timber,0,.37,.35,6.65,.14,4.48);
 for(let i=0;i<24;i++)box(house,timberDark,-3.20+i*.277,.449,2.18,.013,.010, .781);
 box(house,walls,0,1.58,-1.86,6.32,2.31,.125);
 for(const sign of [-1,1]){
  box(house,walls,sign*3.14,1.60,-.36,.15,2.31,3.03);
  box(house,timberDark,sign*3.24,1.67,1.65,.18,2.50,.15);
 }
 for(const x of [-2.1,2.1])box(house,timberDark,x,1.62,1.56,.13,2.43,.13);
 box(house,timberDark,0,2.79,1.56,6.45,.16,.19);
 box(house,timberDark,0,.53,1.54,6.29,.073,.105);
 const doors=[];
 for(const y of [.526,2.736])box(house,timber,0,y,1.538,6.22,.091,.219);
 for(let i=0;i<6;i++){
  const x=(i-2.5)*1.05;
  const door=group(house,x,1.642,1.492+.089*(i%2));
  box(door,paper,0,0,0,1.009,2.13,.026);
  for(let j=-2;j<=2;j++)box(door,timber,j*.255,0,.022,Math.abs(j)===2?.047:.017,2.136,.043);
  for(let j=0;j<=8;j++)box(door,timber,0,-1.05+j*.262,.027,1.024,j%4?.018:.037,.034);
  box(door,timberDark,0,-.965,.019,1.035,.182,.041);
  oval(door,metal,i<3?.467:-.467,-.161,.049,.018,.058,.008);
  if(i===2||i===3)doors.push(door);
 }
 let open=true;
 for(const [i,door] of doors.entries()){
  action(door,()=>{open=!open;});
  updates.push((t,dt)=>{door.position.x=T.MathUtils.damp(door.position.x,(i?1:-1)*(open?1.547:.525),5,dt);});
 }
 facade(house,snowRoof);shapedRoof(house,6.65,4.07,2.83,1.23,tile,snowRoof);
 const tatami=material(0xb3a178),edge=material(0x677078);
 for(let i=0;i<5;i++)for(let j=0;j<3;j++){
  box(house,tatami,-2.5+i*1.25,.455,-1.3+j*.93,1.212,.043,.91);
  box(house,edge,-3.09+i*1.25,.482,-1.3+j*.93,.025,.012,.91);
 }
 const indigo=material(0x516287);

 const kotatsu=group(house,.46,.48,-.45);
 const skirt=new T.PlaneGeometry(2,2,42,36),vtx=skirt.attributes.position;
 for(let k=0;k<vtx.count;k++){
  const x=vtx.getX(k),z=vtx.getY(k),q=Math.max(Math.abs(x),Math.abs(z)),d=Math.max(0,(q-.72)/.28);
  vtx.setXYZ(k,x*(.95-.062*z*z),.27-.259*Math.sin(d*1.57)+.014*d*Math.sin(24*x+17*z),z*(.64-.049*x*x));
 }
 skirt.computeVertexNormals();mesh(kotatsu,skirt,indigo);
 box(kotatsu,timberDark,0,.297,0,1.47,.065,.955);
 for(const x of [-.60,.60])for(const z of [-.34,.34])stick(kotatsu,timber,[x,0,z],[x,.27,z],.044,.059);
 for(const x of [-.78,1.68]){
  const pad=group(house,x,.55,-.43);
  const g=new T.SphereGeometry(1,36,20),pos=g.attributes.position;
  const round=a=>Math.sign(a)*Math.abs(a)**.44;
  for(let k=0;k<pos.count;k++)pos.setXYZ(k,.256*round(pos.getX(k)),.073*round(pos.getY(k)),.218*round(pos.getZ(k)));
  g.computeVertexNormals();mesh(pad,g,indigo);
  line(pad,cream,Array.from({length:41},(_,j)=>[.256*round(Math.cos(j*Math.PI/20)),0,.218*round(Math.sin(j*Math.PI/20))]),.004,52);
 }
 box(house,timberDark,-2.38,.87,-1.27,.91,.77,.61);
 for(let i=0;i<3;i++){
  box(house,timber,-2.38,.63+i*.232,-.952,.85,.209,.04);
  for(let x of [-2.64,-2.12])line(house,metal,[[x-.042,.65+i*.232,-.93],[x,.608+i*.232,-.899],[x+.042,.65+i*.232,-.93]],.009);
 }
 for(let i=0;i<5;i++)box(house,[cream,timber,indigo][i%3],-2.69+i*.142,1.26+.14+i*.009,-1.25,.132,.28+i*.018,.33);
 sign(house,-.10,1.94,-1.76,.76,.94,(ctx,w,h)=>{
  ctx.fillStyle='#f5e9d1';ctx.fillRect(0,0,w,h);ctx.fillStyle='#a9b3a8';ctx.beginPath();
  ctx.moveTo(0,h*.8);ctx.lineTo(w*.52,h*.29);ctx.lineTo(w,h*.72);ctx.fill();
 });

 const pot=material(0x974d36,{roughness:.52,side:T.DoubleSide}),glaze=material(0xc3d4bf,{roughness:.24,side:T.DoubleSide});
 const kyusu=group(house,-.05,.46,2.21);
 turned(kyusu,pot,0,0,0,[[0,0],[.069,0],[.073,.014],[.106,.035],[.122,.065],[.124,.092],[.116,.117],[.091,.143],[.078,.147],[.08,.154],[.07,.154]]);
 turned(kyusu,pot,0,0,0,[[0,.154],[.084,.154],[.082,.16],[.054,.169],[.016,.174],[.013,.185],[.024,.19],[.023,.198],[0,.2]]);
 const handle=turned(kyusu,pot,0,.09,.084,[[.041,0],[.029,.072],[.033,.129],[.037,.14],[.027,.14],[.021,.05],[0,.05]]);
 handle.rotation.x=1.28;
 const spout=turned(kyusu,pot,.083,.083,0,[[.047,0],[.043,.033],[.028,.067],[.019,.10],[.022,.124],[.016,.124],[.014,.081],[0,.081]]);
 spout.rotation.z=-.81;
 for(const x of [-.31,.24]){
  turned(house,timberDark,x,.46,2.18,[[0,0],[.068,0],[.083,.012],[.074,.015],[.051,.007],[0,.007]]);
  turned(house,glaze,x,.467,2.18,[[0,0],[.031,0],[.033,.012],[.05,.028],[.058,.06],[.059,.079],[.053,.08],[.048,.037],[0,.023]]);
  stick(house,material(0xa57635),[x,.523,2.18],[x,.526,2.18],.052,.052,32);
 }
 for(const s of [-1,1]){
  const page=box(house,cream,.47+s*.077,.506,2.17,.157,.012,.23);page.rotation.z=.094*s;
  for(let j=0;j<5;j++)box(house,timber,.47+s*.077,.515,2.1+j*.032,.084,.001,.005).rotation.z=.094*s;
  oval(house,timberDark,.41+s*.078,.325,2.68,.066,.022,.128);
  line(house,cream,[[.356+s*.078,.33,2.66],[.41+s*.078,.381,2.615],[.465+s*.078,.33,2.66]],.009);
 }
 const vase=group(house,1.53,.49,-1.19);
 turned(vase,tile,0,0,0,[[.07,0],[.09,.024],[.119,.10],[.112,.151],[.086,.189],[.048,.23],[.039,.299],[.045,.35],[.051,.36],[.035,.36],[.032,.308]]);
 for(let j=0;j<5;j++){
  let x=(j-2)*.122,y=.61+.14*Math.cos(1.7*j);
  line(vase,shrub,[[0,.32,0],[x*.5,.482,.02],[x,y,.044]],.008);
  oval(vase,j%2?cream:petalMat,x,y,.044,.062,.041,.058);
 }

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



function waterGarden(){
 const winter=PROJECT.kind==='kyoto';
 sceneBackdrop();
 deck(world,14.8,12.5,winter?0xd0dfe9:0x889e6e);
 if(!winter){
  grass(world,3200,[-7.32,7.32],[5.25,6.21]);grass(world,2650,[-7.28,-4.33],[-5.98,1.34]);grass(world,3500,[2.8,7.32],[-5.91,1.83]);
  for(let i=0;i<44;i++){
   let x=-7.04+.325*i,z=3.38+.39*Math.sin(x*.57)+(i%2?1:-1)*(1.52+.21*Math.cos(x*.65));
   if(Math.abs(x+2.36)>.91)moss(world,x,z);
  }
 }
 const house=japaneseHome(world,-.76,-2.15,winter);
 const bankMat=winter?material(0xe5eef0):material(0xb1c298);
 const wet=material(0x59676a,{roughness:.48});
 if(winter){
  const bath=group(world,.58,0,2.17);
  oval(bath,wet,0,.026,0,2.22,.058,1.65);
  const onsen=water(bath,{x:0,z:0,w:3.88,d:3.02,y:.104},u=>[.16*Math.sin(u*6),Math.sqrt(Math.max(.007,1-(2*u-1)**2))]);
  for(let i=0;i<29;i++){
   const a=i*6.283/29,r=between(.20,.39);
   const x=Math.cos(a)*(2.01+between(-.06,.09)),z=Math.sin(a)*(1.49+between(-.07,.10));
   stone(bath,x,r*.26,z,r,i%3===0?0x8b9c9f:0x697980);
   if(i%4)oval(bath,snow,x+Math.cos(a)*.13,r*.42,z+Math.sin(a)*.13,r*.66,r*.19,r*.58);
  }
  const bamboo=material(0x8d9d55);
  stick(bath,bamboo,[1.80,.25,-1.08],[1.80,1.13,-1.08],.071);
  stick(bath,bamboo,[1.86,1.14,-1.19],[1.27,1.01,-.93],.064);
  const drops=new T.InstancedMesh(geomBall,glass,18);bath.add(drops);
  line(bath,material(0xafdcdf,{transparent:true,opacity:.63,roughness:.18}),Array.from({length:16},(_,i)=>[1.27-i*.0233,1.01-(i/15)**2*.886,-.93+i*.0087]),.032,18);
  for(const z of [-.86,-.77])oval(bath,snow,.92,.119,z,.063,.018,.031);
  updates.push(t=>{
   for(let i=0;i<18;i++){
    const age=(t*1.17+i/18)%1;
    dummy.position.set(1.27-age*.35,1.01-age*age*.88,-.93+age*.13);
    dummy.scale.set(.022,.052,.022);dummy.updateMatrix();drops.setMatrixAt(i,dummy.matrix);
   }drops.instanceMatrix.needsUpdate=true;
   if((t%1.4)<.08)onsen.uniforms.strike.value.set(.95,-.79,t);
  });
  const source=paint(128,128,(c)=>{const g=c.createRadialGradient(64,64,6,64,64,62);g.addColorStop(0,'#e4eee986');g.addColorStop(1,'#e4eee900');c.fillStyle=g;c.fillRect(0,0,128,128);});
  for(let i=0;i<9;i++){
   const mist=new T.Sprite(new T.SpriteMaterial({map:source,transparent:true,opacity:.6,depthWrite:false}));
   bath.add(mist);updates.push(t=>{const p=(t*.18+i/9)%1;mist.position.set(-1.58+i*.32+.14*Math.sin(t+i),.16+p*.50,-.19+.38*Math.cos(i));mist.scale.set(.91+p*.3,.30+p*.2,1);mist.material.opacity=.22*Math.sin(p*Math.PI);});
  }
  function bathe(){
   panTarget.set(.58,.47,2.1);distance=8;yaw=.0;pitch=.25;
  }
  interactions.find(entry=>entry.obj===onsen.obj).fn=hit=>{
   onsen.uniforms.strike.value.set(hit.point.x-.58,hit.point.z-2.17,sim);
   bathe();
  };
  button('入汤',bathe);
  for(const [x,z,h] of [[-6,-3.8,6],[-4.9,-4.75,6.7],[-3.15,-5.05,6.1],[-1.3,-5.2,6.4],[.7,-5.25,5.7],[2.5,-5.16,6.3],[4.3,-4.7,5.8],[5.98,-3.8,5.94],[6,-1.8,5.54],[5.66,.34,4.7],[-6.12,-.96,5.24]]){
   const tree=group(world,x,.02,z), cover=[];
   cover.push(branchCloud(tree,h));const mid=[.22,h*.56,.02];stick(tree,timberDark,[0,0,0],mid,h*.035,h*.012);
   for(let i=0;i<7;i++){
    const angle=i*2.39,base=[.14+i*.024,h*(.36+i*.055),0],r=h*(.27-i*.018);
    const bend=[Math.cos(angle)*r*.57,base[1]+.32,Math.sin(angle)*r*.57];
    const tip=[Math.cos(angle)*r,base[1]+.19,Math.sin(angle)*r];
    stick(tree,timberDark,base,bend,.081,.048);
    stick(tree,timberDark,bend,tip,.049,.018);
    let snowcap=line(tree,snow,[[base[0],base[1]+.07,base[2]],[bend[0],bend[1]+.085,bend[2]],[tip[0],tip[1]+.054,tip[2]]],.074,12);
    cover.push(snowcap);
    for(const sign of [-1,1])stick(tree,timberDark,bend,[tip[0]+Math.sin(angle)*sign*.28,tip[1]-.27,tip[2]+Math.cos(angle)*sign*.33],.028,.006);
   }
   stick(tree,timberDark,mid,[.42,h*.98,-.21],h*.015,.007);
   cover.forEach(cap=>action(cap,()=>{festivalBurst.set(x,h*.60,z);burstTime=sim;}));
  }
  for(let i=0;i<6;i++){
   const z=-.12+i*.195;stone(world,-2.01,.035,z,.166,0x7b8e91);
  }
  for(const [x,z] of [[-2.58,1.09],[2.91,2.63]]){
   stone(world,x,.04,z,.26,0xa6b8bc);
   box(world,timber,x,.20,z,.112,.33,.14);
   box(world,warm,x,.40,z,.18,.13,.16);
   const roof=mesh(world,new T.ConeGeometry(.19,.09,4),snow,x,.51,z);roof.rotation.y=Math.PI/4;
  }
  oval(house,timber,-2.41,.47,2.22,.14,.119,.114);
  box(house,cream,-2.41,.595,2.24,.24,.041,.16);
  for(const [x,z] of [[-5.35,2.3],[-4.45,3.2],[4.12,4.1],[5.12,2.7]]){
   const fir=group(world,x,0,z);
   branchCloud(fir,1.85+.25*Math.sin(x),true);
  }
  for(let i=0;i<46;i++){
   let side=i%2?1:-1,x=side*(5.2+.99*Math.sin(i*8)),z=-4.8+(i%23)*.445;
   oval(world,snow,x,.002,z,.64+.36*Math.sin(i*2.7),.14+.10*Math.cos(i*5),.73);
  }
  const impressions=[];
  const terrain=box(world,new T.MeshBasicMaterial({visible:false}),0,.011,0,14.7,.011,12.4);
  const print=material(0xa9bec9);
  action(terrain,hit=>{
   if(impressions.length===24){const p=impressions.shift();p.removeFromParent();}
   const p=oval(world,print,hit.point.x,.013,hit.point.z,.091,.008,.163);
   p.rotation.y=.4;impressions.push(p);
  });
  falling(world,290,[-7.1,7.1,-6,6,7.5],'snow');
  const stove=group(house,-1.38,.46,-.49);
  box(stove,metal,0,.32,0,.59,.62,.49);
  box(stove,warm,0,.36,.251,.36,.37,.021);
  stick(stove,metal,[0,.64,0],[0,1.84,0],.074);
  for(const sy of [.149,.567])box(stove,metal,0,sy,.269,.449,.044,.086);
  for(const sx of [-.206,.206]){
   box(stove,metal,sx,.36,.27,.044,.398,.086);
   for(const sy of [.18,.53])oval(stove,gold,sx,sy,.315,.013,.013,.008);
  }
  for(let j=-2;j<=2;j++)box(stove,timberDark,j*.052,.084,.25,.031,.027,.014);
  line(stove,gold,[[.224,.419,.272],[.232,.401,.344],[.232,.285,.344],[.224,.263,.272]],.012);
  for(const h of [.66,1.21,1.78])stick(stove,metal,[0,h-.023,0],[0,h+.023,0],.093,.093,24);
  const fireShape=new T.Shape();fireShape.moveTo(-.75,-.78);fireShape.bezierCurveTo(-1,-.04,-.39,.13,-.5,.66);fireShape.lineTo(-.08,.18);fireShape.quadraticCurveTo(.43,.46,.22,1);fireShape.bezierCurveTo(1,.17,.91,-.61,.38,-.82);fireShape.closePath();
  const flame=mesh(stove,new T.ShapeGeometry(fireShape),new T.MeshBasicMaterial({color:0xff893b,side:T.DoubleSide}),0,.342,.271);flame.scale.set(.14,.16,1);
  for(let k=-2;k<=2;k++)stick(stove,metal,[k*.068,.161,.292],[k*.068,.249,.292],.008);
  const firewood=[];
  action(stove,()=>{
   const log=stick(stove,timber,[.09,.27,.88],[-.12,.28,.92],.032, .028);
   firewood.push({log,start:sim});
  });
  updates.push(t=>{
   flame.scale.y=.14+.035*Math.sin(t*10)+.037*Math.cos(t*17);
   for(const piece of firewood){
    const age=t-piece.start;piece.log.position.z=.91-age*1.8;piece.log.position.y=.26+Math.sin(Math.min(1,age*2)*Math.PI)*.13;
    if(age>.42)piece.log.removeFromParent();
   }
   while(firewood.length&&t-firewood[0].start>.43)firewood.shift();
  });
  box(house,material(0x606d87),1.98,1.85,-1.74,.47,.94,.074);
  box(house,timber,-1.88,.72,-.72,.47,.41,.49);
  box(house,cream,-1.88,.96,-.72,.43,.091,.45);
  for(let i=0;i<3;i++)oval(house,purple,-.37+i*.079,.521,2.26,.046,.034,.036);
 }else{
  const river=water(world,{z:3.39,w:14.65,d:2.65,y:.055});
  river.obj.material.transparent=true;river.obj.material.depthWrite=false;
  river.obj.material.uniforms.opacity.value=.80;river.obj.renderOrder=3;
  const shape=(x)=>3.38+.39*Math.sin(x*.57);
  // Rebuild the linear strip along a meander while retaining its moving surface.
  const v=river.obj.geometry.attributes.position;
  for(let i=0;i<v.count;i++)v.setZ(i,v.getZ(i)+shape(v.getX(i))-3.38+v.getZ(i)*.17*Math.cos(v.getX(i)*.65));
  river.obj.geometry.computeBoundingSphere();
  const bridge=woodenBridge(world,-2.36,shape(-2.36),1.16,3.61);bridge.rotation.y=-.15;
  for(let i=0;i<38;i++){
   const x=-7.1+i*.38,z=shape(x)+(i%2?1:-1)*between(1.52,1.68);
   if(Math.abs(x+2.36)<.65)continue;
   riverEdge(x,z,i%2?1:-1,false);
  }
  for(let i=0;i<24;i++){
   const x=between(-6.6,6.7),z=shape(x)+between(-1.05,1.08);
   const pebble=stone(world,x,.009,z,between(.055,.135),i%2?0x536f6a:0x778f81);
   pebble.scale.y*=.45;
  }
  for(let i=0;i<45;i++){
   const x=between(-6.6,6.6),z=shape(x)+between(-1.05,1.04);
   const petal=mesh(world,flowerGeo,petalMat,x,.095,z);
   petal.scale.setScalar(between(.027,.060));petal.castShadow=false;
   updates.push(t=>{petal.position.x=x+.19*Math.sin(t*.44+i);petal.rotation.y=t*.18+i;});
  }
  const koi=Array.from({length:8},(_,i)=>{
   const fish=group(world);
   const mat=material(i%2?0xd67d62:0xe5c9a8);

   const skin=new T.LatheGeometry([[.009,-.204],[.014,-.168],[.034,-.084],[.048,.007],[.05,.071],[.038,.131],[.018,.163],[0,.17]].map(a=>new T.Vector2(...a)),20);
   skin.rotateX(Math.PI/2);skin.scale(1,.69,1);
   const col=[],P=skin.attributes.position;
   for(let j=0;j<P.count;j++){
    const x=P.getX(j),z=P.getZ(j),q=Math.sin(48*z+i)+.62*Math.sin(76*x+24*z);
    col.push(...new T.Color(q>.3?0xe45e29:q<-.94&&i%3?0x353535:0xffecd0).toArray());
   }
   skin.setAttribute('color',new T.Float32BufferAttribute(col,3));mesh(fish,skin,material(0xffffff,{vertexColors:true}));
   const tail=group(fish,0,0,-.189);
   const fin=material(0xefad73,{side:T.DoubleSide,transparent:true,opacity:.8});
   for(const side of [-1,1]){
    oval(fish,metal,side*.031,.014,.131,.006,.006,.007);
    for(const rear of [true,false]){
     const shape=new T.Shape();shape.moveTo(0,0);shape.quadraticCurveTo(.061,.026,.083,.09);shape.quadraticCurveTo(.014,.068,0,.042);shape.closePath();
     const f=mesh(rear?tail:fish,new T.ShapeGeometry(shape),rear?mat:fin,rear?0:side*.034,0,rear?0:.06);
     f.rotation.x=-Math.PI/2;f.scale.x=side;f.material.side=T.DoubleSide;
    }
   }
   return {fish,tail};
  });
  for(const [i,{fish,tail}] of koi.entries()){
   updates.push(t=>{
    const a=t*.33+i*.846,x=2.38+2.86*Math.cos(a),z=shape(x)+.57*Math.sin(a*1.25+i);
    fish.position.set(x,.032,z);fish.rotation.y=Math.atan2(-Math.sin(a)*2.86,Math.cos(a*1.25+i)*.71);
    tail.rotation.y=Math.sin(t*6+i)*.4;
   });
  }
  for(const [x,z,h,l] of [[-5.45,-1.7,6.2,.7],[4.75,-1.65,5.35,-.54],[-4.2,-4.94,5.8,.49],[3.15,-4.98,6.08,-.40],[5.57,1.45,3.6,.34]]){
   floweringTree(world,x,z,h,1,l,.03,.87);
   ribbon(world,x+.45,h*.68,z+.44);
  }
  const bell=group(house,1.27,2.69,1.97);
  oval(bell,glass,0,-.09,0,.079,.093,.079);ribbon(bell,0,-.40,0,0xa7bccc);
  updates.push(t=>{bell.rotation.z=.16*Math.sin(t*1.7);});
  falling(world,175,[-7.1,7.1,-6,6,7.5]);groundFlowers(world,230,14.1,10.8,.035);
  const steam=new T.Sprite(new T.SpriteMaterial({map:paint(64,64,c=>{const g=c.createRadialGradient(32,40,0,32,32,31);g.addColorStop(0,'#ffffff75');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,64,64);}),depthWrite:false}));
  house.add(steam);steam.scale.set(.21,.54,1);updates.push(t=>{steam.position.set(-.30+.05*Math.sin(t),.68+.05*Math.sin(t*1.5),2.18);});
 }
 times(winter?['朝雪 07:00','暮色 18:00','雪夜 22:00']:['清晨 07:00','黄昏 18:00','夜晚 22:00']);
 slider('时间',value=>targetPeriod=value);button('复位',reset);button('纯享',quiet);
}


waterGarden();
requestAnimationFrame(animate);

