'use strict';
const PROJECT = {"kind": "feather", "theme": "plum", "focus": [0, 3.7, 0], "pitch": 0.07, "distance": 16, "fov": 34};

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
 [0xc17c94,0xe9a9be,0xf6c8d2,0xffe7da]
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
function floweringTree(parent,x,z,height,kind=0,lean=.3,y=0,spread=1){
 const tree=group(parent,x,y,z);
 const clusters=[];
 const p0=[0,0,0],p1=[lean*.28,height*.34,-.13],p2=[lean,height*.64,.04],p3=[lean*.75,height*.83,.12];
 line(tree,bark,[p0,p1,p2,p3],height*.042,14);
 for(const sign of [-1,1])stick(tree,bark,[.39*sign,.014,.16],[0,.36,0],.035,height*.037);
 const branches=6;
 for(let i=0;i<branches;i++){
  const angle=i*2.399+lean;
  const start=i<2?p1:p2;
  const radial=height*(i<3?.395:.32)*spread;
  const mid=[start[0]+Math.cos(angle)*radial*.52,start[1]+height*.15,Math.sin(angle)*radial*.57];
  const end=[start[0]+Math.cos(angle)*radial,Math.min(height*.97,start[1]+height*between(.23,.33)),Math.sin(angle)*radial];
  stick(tree,bark,start,mid,height*.028,height*.014);
  stick(tree,bark,mid,end,height*.014,height*.008);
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
 const canopy=flowers(tree,clusters,blossoms[kind],49);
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
 const uniforms={time:{value:0},period:{value:0},strike:{value:new T.Vector3(0,0,-100)},rain:{value:0},opacity:{value:1}};
 const shader=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:`
  uniform float time;varying vec3 p;
  void main(){p=position;vec3 q=position;q.y+=.021*sin(position.x*3.2+position.z*2.5-time*2.0)
  +.012*sin(position.z*7.0+time*2.6);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);}
 `,
 fragmentShader:`
  uniform float time,period,rain,opacity;uniform vec3 strike;varying vec3 p;
  void main(){
   vec3 day=vec3(.33,.62,.66), dusk=vec3(.63,.41,.54),night=vec3(.091,.18,.34);
   vec3 color=mix(mix(day,dusk,clamp(period,0.,1.)),night,max(0.,period-1.));
   float bands=sin(p.z*24.+sin(p.x*4.8+timestep())*1.8+time*3.0);
   float grain=sin(p.x*18.+sin(p.z*12.7)*3.9+p.z*9.-time*1.9);
   float glitter=pow(max(0.,bands),8.)*smoothstep(.41,.96,grain)*(.26+.74*pow(.5+.5*sin(p.x*2.39+p.z*.47),2.));
   float r=length(p.xz-strike.xy);float age=time-strike.z;
   float ripple=(1.-smoothstep(.026,.11,abs(r-age*.78)))*exp(-age*.83);
   float reflection=pow(max(0.,sin(p.z*16.+time*2.+p.x*3.)),7.)*exp(-abs(sin(p.x*.77))*7.);
   float drops=pow(max(0.,sin(29.*length(fract(p.xz*2.8)-.5)-time*10.)),13.)*rain;
   color+=glitter*vec3(.24,.27,.26)+reflection*mix(vec3(.17,.22,.23),vec3(.34,.19,.08),period/2.)
    +(ripple*.27+drops*.12)*vec3(.8,.91,.94);
   gl_FragColor=vec4(color,opacity);
  }
 `.replace('timestep()','time*.65')});
 const obj=mesh(parent,surface,shader,x,y,z);obj.castShadow=false;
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



function winterTree(){
 const feather=PROJECT.kind==='feather';
 const tree=group(world,0,0,0);
 const tints=[0xfbaacf,0xffcee0,0xd3a1de,0xffefdf,0xb86393].map(x=>new T.Color(x));
 const alternative=[0xa8e3ee,0x80b9d9,0xa9afea,0xe9e7ff,0x7f8bc7].map(x=>new T.Color(x));
 let icy=false;
 const clock={value:0};

 // Individual boughs sweep down and curl back up at their tips.
 function radius(y,a){
  return 2.93*Math.pow(1-y,.82)*(1+.05*Math.sin(5*a+4*y)+.037*Math.cos(3*a-11*y));
 }
 const branches=[];
 for(let row=0;row<12;row++){
  const count=22-row;
  for(let j=0;j<count;j++){
   let a=(j+random()*.55)*6.283/count+row*2.4;
   let y=.038+row*.081+between(-.025,.025);
   branches.push({a,y,r:radius(y,a)*between(.78,1.08),bend:between(-.32,.32),drop:between(.55,1.15),hue:random()});
  }
 }
 function sprig(i){
  let b=branches[i%branches.length],u=Math.pow(random(),.66),v=between(-1,1);
  let a=b.a+b.bend*u+v*(.23-.14*u);
  let r=b.r*u, h=.3+.7*(1-b.y);
  let y=.39+b.y*6.34+h*(b.drop*(1-u)**2+.17*Math.pow(u,6)+between(-.16,.17)*(1.2-u));
  return {x:r*Math.cos(a),z:r*Math.sin(a),y,a,h,u,b};
 }
 const starMaterial=new T.MeshBasicMaterial({color:0xffdfad,transparent:true,side:T.DoubleSide});
 function star(parent,x,y,z,r,mat=starMaterial){
  const holder=group(parent,x,y,z),xyz=[],colors=[];
  function tip(i){
   const a=Math.PI/2+i*Math.PI/5,k=i%2?r*.44:r;
   return [Math.cos(a)*k,Math.sin(a)*k,0];
  }
  for(let side of [-1,1])for(let i=0;i<10;i++){
   const a=tip(i),b=tip(i+1);
   xyz.push(0,0,side*r*.39,...a,...b);
   const c=new T.Color(i%2?0xffcd83:0xfff6d9);
   colors.push(...c.toArray(),...c.clone().multiplyScalar(.78).toArray(),...c.toArray());
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  mesh(holder,geo,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,metalness:.32,roughness:.29,emissive:0xffb05d,emissiveIntensity:.42}));
  if(r>.2){
   const rim=Array.from({length:11},(_,k)=>tip(k));
   for(let i=0;i<10;i++)stick(holder,mat,rim[i],rim[i+1],.006);
   const ring=mesh(holder,new T.TorusGeometry(.076,.007,8,36),mat,0,0,r*.34);
   mesh(holder,new T.OctahedronGeometry(.068),new T.MeshBasicMaterial({color:0xfff5e4}),0,0,r*.4);
  }
  return holder;
 }
 const topper=star(tree,0,7.1,0,.335);
 const glow=paint(128,128,(c)=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#ffe1e3b9');g.addColorStop(.16,'#e9b8e27a');g.addColorStop(1,'#d9a5f400');
  c.fillStyle=g;c.fillRect(0,0,128,128);
 });
 const flare=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.7}));
 tree.add(flare);flare.position.y=7.08;flare.scale.set(1.7,1.7,1);
 const fogTexture=paint(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#e4a8ca28');g.addColorStop(.66,'#dda6d311');g.addColorStop(1,'#dda6d300');
  c.fillStyle=g;c.fillRect(0,0,128,128);
 });
 for(let i=0;i<10;i++){
  const fog=new T.Sprite(new T.SpriteMaterial({map:fogTexture,depthWrite:false,opacity:feather?.9:.41}));
  tree.add(fog);const y=.55+i*.61,diam=radius((y-.3)/7.0,0)*3;
  fog.position.set(0,y,-.26);fog.scale.set(diam,feather?1.44:1.03,1);
 }
 let particles,allColors;
 if(!feather){
  const geometry=new T.BufferGeometry();
  const points=[],colors=[],sizes=[],phases=[];

  for(let i=0;i<47800;i++){
   const {x,y,z,a,h,u,b}=sprig(i);
   const scatter=i%17===0?between(1,1.22):1;
   points.push(x*scatter,y,z*scatter);
   let tone=(b.hue+.18*Math.sin(a*3+y)+1)%1;
   colors.push(random()<.046?3:tone<.39?0:tone<.68?1:tone<.89?2:4);
   sizes.push(between(1.6,4.1)*(.59+.54*u)*(i%61===0?2.1:1));phases.push(between(0,6.28));
  }
  allColors=colors;
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('size',new T.Float32BufferAttribute(sizes,1));
  geometry.setAttribute('phase',new T.Float32BufferAttribute(phases,1));
  geometry.setAttribute('paletteIndex',new T.Float32BufferAttribute(colors,1));
  const material=new T.ShaderMaterial({
   uniforms:{time:clock,ice:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`
    uniform float time,ice;attribute float size,phase,paletteIndex;varying vec3 tint;varying float alpha;
    void main(){
     vec4 q=modelViewMatrix*vec4(position,1.);
     float flicker=.62+.38*pow(.5+.5*sin(time*(.9+phase*.57)+phase*3.),4.);
     float depth=smoothstep(-length(modelViewMatrix[3].xyz)-2.4,-length(modelViewMatrix[3].xyz)+2.8,q.z);
     vec3 c=paletteIndex<.5?vec3(.94,.39,.65):paletteIndex<1.5?vec3(.63,.38,.92):paletteIndex<2.5?vec3(.43,.53,1.):paletteIndex<3.5?vec3(1.,.76,.78):vec3(.52,.31,.91);
     tint=mix(c,c.brg,ice);alpha=flicker*(.09+depth*.77);
     q.y+=.013*sin(time*2.+phase);
     gl_PointSize=size*(.65+depth)*clamp(17./-q.z,.65,2.2)*(.72+flicker*.24);gl_Position=projectionMatrix*q;
    }`,
   fragmentShader:'varying vec3 tint;varying float alpha;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.10,.5,r)));}'
  });
  particles=new T.Points(geometry,material);tree.add(particles);
 }else{

  const brush=paint(512,192,c=>{
   for(let side of [-1,1])for(let i=0;i<520;i++){
    let t=random(),x=9+t*472,y=114-54*t*t;
    let w=side*Math.pow(Math.sin(Math.PI*t),.72)*between(37,76);
    let len=(1-t)*between(60,260);
    c.lineWidth=between(.4,1.65);
    c.strokeStyle=i%4?'#fff7eea0':'#ffe0f4bb';
    c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(x+len*.33,y+w*.75,x+len,y+w-25*(1-t)+between(-5,5));c.stroke();
   }
   c.strokeStyle='#fff4eada';c.lineWidth=2.1;c.beginPath();c.moveTo(8,114);c.quadraticCurveTo(270,114,492,57);c.stroke();
  });
  const plume=new T.PlaneGeometry(1,1,12,4);
  const pos=plume.attributes.position;
  for(let i=0;i<pos.count;i++){
   let x=pos.getX(i),y=pos.getY(i);
   pos.setXYZ(i,x,.38*y+.21*x*x,.09*Math.sin(x*4)+.14*y*y);
  }
  const strokes=new T.InstancedMesh(plume,new T.MeshBasicMaterial({
   map:brush,transparent:true,alphaTest:.018,side:T.DoubleSide,depthWrite:false,opacity:.85
  }),3700);
  allColors=[];
  for(let i=0;i<strokes.count;i++){
   const {x,y,z,a,h,u,b}=sprig(i);
   const index=u<.47*random()+.08?4:random()<.21*u?3:b.hue<.26?2:random()<.61?0:1;
   allColors.push(index);
   dummy.position.set(x,y,z);
   dummy.rotation.set(between(-1.05,1.05),-a,between(-.63,-.16)+.4*u**4,'YZX');
   const l=between(.57,1.14)*h;
   dummy.scale.set(l,l*between(.55,1.18),l);dummy.updateMatrix();strokes.setMatrixAt(i,dummy.matrix);
   strokes.setColorAt(i,tints[index]);
  }
  tree.add(strokes);particles=strokes;
  // Composite the translucent plumes from the back on each change of view.
  const matrices=strokes.instanceMatrix.array.slice(), hues=allColors.slice();
  const order=hues.map((_,i)=>i), depth=new Float32Array(order.length);
  const direction=new T.Vector3(),previous=new T.Vector3();
  updates.push(()=>{
   camera.getWorldDirection(direction);
   if(previous.distanceToSquared(direction)<.00001)return;
   previous.copy(direction);
   for(let i=0;i<order.length;i++){
    let k=i*16+12;
    depth[i]=direction.x*matrices[k]+direction.y*matrices[k+1]+direction.z*matrices[k+2];
   }
   order.sort((a,b)=>depth[b]-depth[a]);
   order.forEach((j,i)=>{
    strokes.instanceMatrix.array.set(matrices.subarray(j*16,j*16+16),i*16);
    allColors[i]=hues[j];strokes.setColorAt(i,(icy?alternative:tints)[hues[j]]);
   });
   strokes.instanceMatrix.needsUpdate=strokes.instanceColor.needsUpdate=true;
  });
  for(const [x,y,z] of [[-1.35,2.10,2.15],[.96,3.75,1.55],[-.39,5,1.08]]){
   const crescent=new T.Shape();crescent.absarc(0,0,.146,-2.1,2.1,false);crescent.absarc(.10,0,.144,1.9,-1.9,true);crescent.closePath();
   mesh(tree,new T.ExtrudeGeometry(crescent,{depth:.017,bevelEnabled:true,bevelSegments:4,bevelThickness:.009,bevelSize:.005}),starMaterial,x,y,z).rotation.z=.22;
  }
 }
 for(let strand=0;strand<3;strand++){
  const points=[];
  for(let i=0;i<=166;i++){
   const y=i/166,angle=y*20+strand*.18+.18*Math.sin(y*14+strand),r=3.28*(1-y)**.82+.075+.11*Math.sin(3*angle+strand);
   points.push([Math.cos(angle)*r,.51+y*6.34,Math.sin(angle)*r]);
  }
  const ribbonMat=new T.MeshBasicMaterial({color:strand===1?0xb9cfff:0xf5a4d7,transparent:true,opacity:.34,depthWrite:false,blending:T.AdditiveBlending});
  line(tree,ribbonMat,points,strand===0?.011:.006,180);
  if(strand===0){
   const beads=new T.InstancedMesh(new T.IcosahedronGeometry(.023,1),new T.MeshStandardMaterial({color:0xffdeae,roughness:.25,metalness:.22,emissive:0xde7638,emissiveIntensity:.54}),55);
   for(let i=0;i<55;i++)beads.setMatrixAt(i,new T.Matrix4().makeTranslation(...points[i*3]));
   tree.add(beads);
  }
 }
 for(let i=0;i<25;i++){
  const y=between(.10,.84),a=between(0,6.28),r=radius(y,a)*1.14;
  star(tree,Math.cos(a)*r,.50+y*6.3,Math.sin(a)*r,between(.031,.080));
 }
 const farStars=new T.BufferGeometry();
 farStars.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:200},()=>[between(-12,12),between(-2,12),between(-8,-3)]).flat(),3));
 const background=new T.Points(farStars,new T.PointsMaterial({color:0xa18aba,size:.029,transparent:true,opacity:.55}));world.add(background);
 falling(world,82,[-6,6,-4,4,9],'snow');
 updates.push(t=>{clock.value=t;topper.rotation.y=.45*Math.sin(t*.64);topper.scale.setScalar(1+.09*Math.sin(t*2));flare.material.opacity=.63+.18*Math.sin(t*1.7);});
 button('暂停',b=>{paused=!paused;b.textContent=paused?'继续':'暂停';});
 button('换色',()=>{
  icy=!icy;
  if(feather){allColors.forEach((k,i)=>particles.setColorAt(i,(icy?alternative:tints)[k]));particles.instanceColor.needsUpdate=true;}
  else particles.material.uniforms.ice.value=icy?1:0;
 });button('复位',reset);
}


winterTree();
requestAnimationFrame(animate);
