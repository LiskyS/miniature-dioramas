'use strict';
const PROJECT = {"kind": "station", "paper": true, "distance": 22.7, "yaw": -0.27, "pitch": 0.22, "focus": [0, 2.12, 0]};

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
 const turn=(m,section)=>mesh(obj,new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),24),m);
 turn(metal,[[.125,0],[.125,.042],[.1,.056],[.093,.074],[.077,.11],[.063,.28],[.07,.31],[.041,.35],[.03,height-.32],[.055,height-.27],[.056,height-.24],[.114,height-.185],[.108,height-.17]]);
 turn(warm,[[.09,height-.17],[.143,height+.078]]);
 turn(metal,[[.148,height+.07],[.178,height+.09],[.167,height+.116],[.125,height+.13],[.077,height+.19],[.039,height+.221],[.021,height+.285],[0,height+.322]]);
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3,c=Math.cos(a),k=Math.sin(a);
  stick(obj,metal,[.094*c,height-.18,.094*k],[.151*c,height+.1,.151*k],.009);
 }
 for(const h of [.068,.307,height-.255,height+.106])mesh(obj,new T.TorusGeometry(h===.068?.099:h===.307?.07:h===height-.255?.056:.176,.008,6,24),gold,0,h,0).rotation.x=Math.PI/2;
 const light=new T.PointLight(0xffbe79,0,3.6,1.75);light.position.y=height;obj.add(light);lamps.push(light);return obj;
}
function bench(parent,x,y,z,turn=0,color=purple){
 const p=group(parent,x,y,z);p.rotation.y=turn;
 for(const a of [-.7,.7]){
  for(const k of [-1,1]){
   line(p,metal,[[a,.025,k*.25],[a,.06,k*.193],[a,.24,k*.103],[a,.34,k*.131],[a,.382,k*.224]],.03);
   stick(p,metal,[a,0,k*.25],[a,.036,k*.25],.059,.046,16);
  }
  line(p,metal,[[a,.38,.244],[a,.354,0],[a,.373,-.198],[a,.45,-.279],[a,.67,-.29],[a,1.05,-.383]],.035);
  line(p,metal,[[a,.373,.176],[a,.586,.244],[a,.655,.18],[a,.659,-.12],[a,.672,-.294]],.027);
  line(p,metal,[[a,.631,.14],[a,.53,.126],[a,.521,.05],[a,.56,.045]],.014);
 }
 stick(p,metal,[-.7,.21,.11],[.7,.21,.11],.024);
 const wood=color.clone();wood.map=paint(512,64,c=>{
  c.fillStyle='#fff6ed';c.fillRect(0,0,512,64);c.strokeStyle='#71381e34';
  for(let j=0;j<57;j++){c.beginPath();for(let i=0;i<=512;i+=4)c.lineTo(i,j*1.2+1.5*Math.sin(i*.026+j*.16)+Math.cos(i*.053+j));c.stroke();}
 });
 for(let i=0;i<5;i++){
  const y=.41+.006*(i-2)**2,z=-.196+i*.1;
  box(p,wood,0,y,z,1.86,.049,.091).rotation.x=-(i-2)*.12;
  for(const a of [-.7,.7])stick(p,gold,[a,y+.022,z],[a,y+.028,z],.012);
 }
 for(let i=0;i<4;i++){
  const y=.579+i*.127,z=-.24-i*.026;
  box(p,wood,0,y,z,1.86,.108,.051).rotation.x=-.205;
  for(const a of [-.7,.7])stick(p,gold,[a,y,z+.022],[a,y,z+.032],.014);
 }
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



const barkMap=paint(512,512,c=>{
 c.fillStyle='#c3a898';c.fillRect(0,0,512,512);
 for(let j=0;j<2200;j++){
  let x=(j*43.567)%512,y=(j*9.258)%512;
  c.strokeStyle=j%3?'#452d2a48':'#fff3d555';c.lineWidth=1+j%4;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+18,y+2,x+30+22*Math.sin(j),y+7*Math.cos(j));c.stroke();
 }
});
const bark=material(0x74584c,{map:barkMap,bumpMap:barkMap,bumpScale:.032});
const shrub=material(0x6d936c);
const petalMat=material(0xffaeb8,{side:T.DoubleSide});
const blossoms=[
 [0x7260b4,0x9785e6,0xb8a6f5,0xdecff9],
 [0xc17c94,0xe9a9be,0xf6c8d2,0xffe7da]
];
const flowerGeo=(()=>{
 const p=[];
 for(let i=0;i<5;i++){
  const a=i*Math.PI*2/5,c=Math.cos(a),s=Math.sin(a);
  const tip=[c*.86,.50,s*.86];
  const q=[Math.cos(a-.37)*.58,.09,Math.sin(a-.37)*.58];
  const r=[Math.cos(a+.37)*.58,.11,Math.sin(a+.37)*.58];
  const throat=[c*.20,-.28,s*.20];
  p.push(...throat,...tip,...q,...throat,...r,...tip,...q,...r,0,-.82,0);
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
   const angle=between(0,Math.PI*2),r=Math.sqrt(random())*size*(.84+.20*Math.cos(angle*4+x));
   const scale=between(.061,.149)*(1+size*.37);
   dummy.position.set(x+Math.cos(angle)*r,y+between(-1,.65)*size*.65*Math.sqrt(1-.84*r*r/(size*size)),z+Math.sin(angle)*r*.83);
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
 const branches=9;
 // Keep the spreading branches outside the occupied floors of the house.
 function clearWall(pt){
  if(PROJECT.kind==='corner'&&pt[1]<5.56){
   if(z<-3)pt[2]=Math.min(pt[2],-3.21-z);
   else if(x<0)pt[0]=Math.min(pt[0],-3.82-x);
   else pt[0]=Math.max(pt[0],3.61-x);
  }
  return pt;
 }
 for(let i=0;i<branches;i++){
  const angle=i*2.399+lean+.51*Math.sin(x+z);
  const start=i<3?p1:p2;
  const radial=height*(i<3?.395:.32)*spread*(.84+.17*Math.sin(i*11+x));
  const mid=[start[0]+Math.cos(angle)*radial*.52,start[1]+height*.15,Math.sin(angle)*radial*.57];
  const end=[start[0]+Math.cos(angle)*radial,Math.min(height*.97,start[1]+height*between(.23,.33)),Math.sin(angle)*radial];
  mid[1]+=.28*Math.cos(angle*4);mid[2]+=.2*Math.cos(x+angle);
  clearWall(mid);clearWall(end);
  const elbow=start.map((v,k)=>mix(v,mid[k],.58));
  elbow[1]+=.08*height*Math.sin(i+x);elbow[2]+=.26*Math.cos(i+z);
  limb([start,clearWall(elbow),mid,end],height*(i<3?.024:.018),height*.004);
  for(let j=0;j<4;j++){
   const direction=angle+(j-1.5)*.45;
   const twig=[mix(mid[0],end[0],j/4)+Math.cos(direction)*height*.17*spread,
    mix(mid[1],end[1],j/4)+height*between(.04,.16),mix(mid[2],end[2],j/4)+Math.sin(direction)*height*.18*spread];
   clearWall(twig);
   const origin=j===3?end:mid;
   const fork=origin.map((v,k)=>mix(v,twig[k],.58));
   fork[0]+=.12*Math.sin(i+j);fork[1]-=.15;
   limb([origin,clearWall(fork),twig],height*.008,height*.0016);
   const spray=clearWall([twig[0]+Math.cos(direction)*height*.075,twig[1]-.12,twig[2]+Math.sin(direction)*height*.075]);
   stick(tree,bark,twig,spray,.012,.003,5);
   clusters.push([...twig,height*between(.069,.117)]);
   clusters.push([...spray,height*between(.042,.087)]);
  }
 }
 clusters.push([...p3,height*.145]);
 const canopy=flowers(tree,clusters,blossoms[kind],77);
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



function blossomDiorama(){
 const station=PROJECT.kind==='station';
 const base=deck(world,station?16:14,station?8.25:14,0xc2bdb2);
 base.material.color.set(0x75665d);
 box(world,material(0x696981),0,.018,station?2.62:5.23,station?15.92:13.92,.058,station?2.14:2.06);
 if(!station)box(world,material(0x696981),5.57,.018,-.23,2.37,.058,10.5);
 const curb=material(0xe4d9cc),paving=material(0xcbc1b6);
 const bricks=new T.InstancedMesh(geomBox,paving,240);
 let index=0;
 for(let i=0;i<24;i++)for(let j=0;j<10;j++){
  dummy.position.set(-6.9+i*.58+(j%2)*.11,.012,(station?-3.55:-3.4)+j*.53);
  dummy.rotation.set(0,0,0);dummy.scale.set(.55,.035,.50);dummy.updateMatrix();bricks.setMatrixAt(index++,dummy.matrix);
 }
 world.add(bricks);bricks.receiveShadow=true;
 for(let i=0;i<11;i++){
  box(world,cream,-6.6+i*1.26,.052,station?3.06:5.32,.63,.008,.026);
 }
 box(world,curb,0,.073,station?1.51:4.23,station?15.83:13.87,.128,.13);
 for(let index=0;index<3;index++)box(world,metal,-5+index*4,.095,station?1.5:4.24,.29,.016,.19);
 if(station)buildStation();else buildCorner();
 const rows=station?[[-6.4,-2.55,5.3],[-3.7,-3.02,5.9],[-.15,-3.1,6.35],[3.34,-3.05,5.91],[6.51,-2.55,5.45]]
 :[[-5.23,2.36,3.72],[4,3.35,2.84],[-5.48,-.91,4.85],[3.99,-.36,4.77],[-4.56,-4.62,6.0],[-.73,-5.29,6.84],[3.41,-5.12,6.31]];
 rows.forEach(([x,z,h],i)=>{
  box(world,timberDark,x,.031,z,.93,.073,.86);
  for(let j=0;j<5;j++)box(world,metal,x-.35+j*.17,.073,z,.029,.015,.80);
  const lean=station?[.97,-.39,.54,-.75,-1.01][i]:[.69,.24,.74,-.42,.98,-.95,-.5][i];
  floweringTree(world,x,z,h,0,lean,.074,!station&&i===1?.72:.88);
 });
 groundFlowers(world,530,station?15.4:13.2,station?7.7:12.3,.09);
 falling(world,168,[-8,8,-6,6,8]);
 lamp(world,-5.1,.03,1.0,2.45);lamp(world,5.45,.05,1.24,2.56);
 times(station?['晴日','晚霞','花夜']:['白天','黄昏','夜晚']);button('复位',reset);
}
function buildStation(){
 const bus=group(world,2.18,.05,2.60);
 const body=material(0x9b83c1,{roughness:.39});
 const band=material(0xe2d1ed);
 const interior=material(0xd3c6db), cushion=material(0xb49bc3);
 const lowerBack=material(0xa887b2), tire=material(0x36313b);
 const windshield=new T.MeshPhysicalMaterial({
  color:0xbbd7e7,transparent:true,opacity:.285,roughness:.17,metalness:.14,
  clearcoat:.48,side:T.DoubleSide,depthWrite:false
 });
 const enamel=material(0xf2e2ec,{roughness:.38});
 
 shade(bus,0,.004,0,7.2,2.36,.78);
 // Bodywork follows the tyre cutouts, with a separate chassis inboard.
 const skin=new T.Shape();
 skin.moveTo(-2.62,.26);
 for(const x of [-1.77,1.69]){
  skin.lineTo(x-.398,.26);skin.lineTo(x-.398,.36);skin.absarc(x,.36,.398,Math.PI,0,true);skin.lineTo(x+.398,.26);
 }
 skin.lineTo(2.62,.26);skin.lineTo(2.62,.88);skin.quadraticCurveTo(2.62,1.016,2.42,1.016);
 skin.lineTo(-2.43,1.016);skin.quadraticCurveTo(-2.62,1.016,-2.62,.88);skin.closePath();
 mesh(bus,new T.ExtrudeGeometry(skin,{depth:1.348,bevelSize:.05,bevelThickness:.05,bevelSegments:5,curveSegments:24}),body,0,0,-.674);
 box(bus,tire,0,.525,0,5.12,.45,1.18);
 for(const side of [-1,1]){
  for(const x of [-1.77,1.69]){
   mesh(bus,new T.TorusGeometry(.391,.037,8,32,Math.PI),band,x,.36,side*.739);
   mesh(bus,new T.TorusGeometry(.274,.084,12,32),tire,x,.36,side*.799);
   shade(bus,x,.006,side*.75,1.03,.57,.92);
  }
  box(bus,gold,0,.947,side*.739,5.09,.029,.028);
  box(bus,band,.44,.333,side*.74,1.53,.058,.025);
  for(let i=0;i<6;i++)box(bus,metal,2.35,.49+i*.054,side*.731,.334,.019,.015);
  const nameplate=sign(bus,.34,.65,side*.754,1.53,.36,(c,w,h)=>{
    c.fillStyle='#563e78';c.beginPath();c.roundRect(2,3,w-4,h-6,75);c.fill();
    c.textAlign='center';c.fillStyle='#fff4cb';c.font='bold 58px serif';c.save();c.scale(1,3.2);c.fillText('蓝 花 楹  08',200,87);c.restore();
  });if(side<0)nameplate.rotation.y=Math.PI;
  for(let i=0;i<3;i++)line(bus,i===1?gold:band,[[-.63,.42+i*.053,side*.745],[-.35,.45+i*.063,side*.745],[.28,.39+i*.026,side*.745],[1.27,.53+i*.105,side*.745]],.009);
  for(const x of [-2.57,2.56])stick(bus,body,[x,1,side*.696],[x,2.09,side*.696],.09,.084,16);
  line(bus,gold,[[-2.575,2.63,side*.72],[-2.66,2.63,side*.60],[-2.66,2.63,0]],.021);
 }
 box(bus,band,0,2.196,0,5.34,.081,1.52);
 
 box(bus,band,0,1.09,0,5.33,.12,1.47);
 box(bus,body,0,2.08,0,5.26,.20,1.43);
 box(bus,interior,0,1.15,0,5.25,.066,1.39);
 box(bus,interior,0,1.96,0,5.22,.075,1.38);
 for(const side of [-1,1]){
  const z=side*.748;
  box(bus,metal,0,1.193,z,5.16,.052,.034);
  box(bus,metal,0,1.927,z,5.16,.071,.038);
  for(let i=0;i<10;i++)box(bus,band,-2.574+i*.571,1.571,z,.043,.760,.051);
  for(let i=0;i<9;i++){
   if(i===2&&side===1)continue;
   const window=mesh(bus,new T.PlaneGeometry(.547,.698),windshield,-2.287+i*.571,1.561,z+side*.005);
   window.castShadow=false;
  }
  for(let j=0;j<=18;j++)stick(bus,gold,[-2.60+j*.29,2.17,side*.72],[-2.60+j*.29,2.64,side*.72],.017);
  box(bus,gold,0,2.64,side*.72,5.17,.038,.042);
  for(let i=0;i<8;i++){
   const x=-1.73+i*.524;
   const z=side*.477;
   for(const level of [0,1]){
    if(!level&&side===1&&i===1)continue;
    const seat=group(bus,x,level?2.236:1.184,z);
    if(level)seat.scale.set(.91,.81,.91);
    stick(seat,metal,[0,0,0],[0,.14,0],.027);
    stick(seat,metal,[0,.01,0],[0,.032,0],.075,.056);
    const profile=new T.Shape();
    profile.moveTo(-.18,.108);profile.quadraticCurveTo(-.22,.16,-.16,.184);
    profile.lineTo(.038,.172);profile.quadraticCurveTo(.089,.168,.084,.237);
    profile.lineTo(.124,.466);profile.quadraticCurveTo(.144,.54,.194,.50);profile.lineTo(.152,.178);
    profile.quadraticCurveTo(.14,.095,.069,.1);profile.closePath();
    mesh(seat,new T.ExtrudeGeometry(profile,{depth:.344,bevelSize:.015,bevelThickness:.022,bevelSegments:3,curveSegments:6}),level?cushion:lowerBack,0,0,-.172);
    line(seat,enamel,[[.156,.487,-.101],[.163,.559,-.084],[.165,.562,.084],[.156,.487,.101]],.015,12);
    line(seat,metal,[[.126,.313,-side*.198],[-.099,.31,-side*.198],[-.105,.155,-side*.198]],.014,10);
   }
  }
  for(const x of [-1.77,1.69]){
   stick(bus,tire,[x,.36,side*.65],[x,.36,side*.852],.335,.336,24);
   stick(bus,metal,[x,.36,side*.849],[x,.36,side*.871],.183,.183,20);
   stick(bus,band,[x,.36,side*.870],[x,.36,side*.883],.140,.140,20);
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    stick(bus,metal,[x+Math.cos(a)*.095,.36+Math.sin(a)*.095,side*.883],
     [x+Math.cos(a)*.095,.36+Math.sin(a)*.095,side*.888],.012);
   }
  }
  
  box(bus,body,-2.676,.624,side*.48,.039,.050,.27);
  box(bus,metal,-2.549,1.692,side*.89,.125,.032,.32);
  box(bus,band,-2.537,1.714,side*1.002,.177,.154,.086);
  box(bus,metal,-2.426,1.714,side*1.002,.019,.107,.058);
 }

 // Bowed front glazing and a wraparound rear fascia.
 for(const end of [-1,1]){
  const face=group(bus);face.rotation.y=end*Math.PI*.5;
  function bow(u){return 2.708-.091*Math.pow(u,4)}
  function panel(bottom,top,mat){
   const geo=new T.PlaneGeometry(1.414,top-bottom,32,1),a=geo.attributes.position;
   for(let i=0;i<a.count;i++)a.setZ(i,bow(a.getX(i)/.707));
   geo.computeVertexNormals();mesh(face,geo,mat,0,(top+bottom)/2,0);
  }
  panel(.38,1.20,body);panel(1.2,1.94,end<0?windshield:metal);panel(1.94,2.154,body);
  for(const y of [.4,1.192,1.944,2.16]){
   line(face,band,Array.from({length:17},(_,k)=>[(k-8)*.088,y,bow((k-8)/8)]),.035);
  }
  for(const x of [-.68,0,.68])stick(face,band,[x,1.18,bow(x/.707)],[x,1.98,bow(x/.707)],.024);
  for(const k of [-1,1]){
   if(end<0){
    line(face,tire,[[k*.12,1.191,2.744],[k*.324,1.34,2.734],[k*.51,1.352,2.718]],.012);
    line(face,tire,[[k*.18,1.32,2.745],[k*.36,1.343,2.733],[k*.584,1.36,2.701]],.013);
   }
   for(let i=0;i<2;i++){
    const x=k*(.439+i*.143),z=bow(x/.707);
    stick(face,metal,[x,.71,z-.013],[x,.71,z+.035],.071,.065,20);
    stick(face,end<0?warm:material(0xae2744),[x,.71,z+.033],[x,.71,z+.049],.058,.052,20);
   }
  }
  if(end>0)for(let j=0;j<6;j++)box(face,metal,0,.624+j*.055,2.71,.68,.018,.018);
 }
 const entrance=group(bus,-1.147,0,.774);
 for(const k of [-1,1]){
  const door=group(entrance,k*.134,0,0);
  box(door,band,0,.55,0,.26,.363,.038);
  box(door,metal,0,.827,0,.26,.208,.04);
  box(door,windshield,0,1.337,.011,.241,1.084,.018);
  for(const x of [-.128,.128])stick(door,metal,[x,.361,.018],[x,1.916,.018],.014);
  stick(door,gold,[-k*.076,.885,.039],[-k*.076,1.132,.039],.012);
  for(const y of [.74,1.893])box(door,metal,0,y,.019,.263,.027,.032);
 }
 box(entrance,metal,0,.342,.029,.554,.064,.157);
 box(entrance,gold,0,.356,.109,.512,.014,.012);
 line(bus,gold,[[2.598,2.64,-.72],[2.66,2.64,-.59],[2.66,2.64,.59],[2.598,2.64,.72]],.022);
 for(const x of [-1.77,1.69]){
  stick(bus,metal,[x,.36,-.833],[x,.36,.833],.066);
  for(const k of [-1,1]){
   for(const [r,t,m] of [[.19,.016,band],[.289,.008,tire],[.142,.01,metal]])mesh(bus,new T.TorusGeometry(r,t,8,48),m,x,.36,k*(r>.26?.872:.884));
   stick(bus,metal,[x,.36,k*.883],[x,.36,k*.916],.067,.053,20);
   for(let j=0;j<8;j++){
    const a=(j+.5)*Math.PI/4,b=x+.126*Math.cos(a),c=.36+.126*Math.sin(a);
    stick(bus,tire,[b,c,k*.883],[b,c,k*.895],.018);
   }
  }
 }
 box(bus,tire,-2.72,.594,0,.042,.116,.69);
 for(let i=0;i<4;i++)box(bus,band,-2.745,.555+i*.023,0,.015,.007,.61);
 box(bus,lowerBack,-2.337,1.347,-.472,.226,.25,.251);
 const steering=mesh(bus,new T.TorusGeometry(.098,.012,6,15),metal,-2.468,1.551,-.472);steering.rotation.y=Math.PI/2;
 const floral=[];
 const orchids=[];
 for(const [x,z,r,h] of [[-2.31,.73,.27,.31],[-1.76,-.72,.25,.22],[-.96,.72,.195,.28],
  [-.41,-.73,.28,.17],[.51,.74,.32,.48],[1.26,-.72,.21,.28],[1.76,.73,.255,.39],[2.25,-.73,.14,.14]]){
  floral.push([x,2.59,z,r]);
  const side=Math.sign(z);
  const trail=[[x,2.62,z],[x+.074,2.51,z+side*.105],[x+.144,2.59-h,z+side*.129]];
  line(bus,green,trail,.015,13);
  for(let i=0;i<4;i++){
   const t=i/4;
   const leaf=oval(bus,green,x+.152*t,2.59-h*t,z+side*.14,.083,.022,.038);
   leaf.rotation.z=i%2?-.45:.36;
   orchids.push([x+.164*t,2.54-h*t,z+side*.155,.075]);
  }
 }
 flowers(bus,orchids,[0xf8f7ef,0xd3e4fd,0xfff2ff],8);
 flowers(bus,floral,[0xd7d8ef,0xceb5ef,0x9c85bf,0xffeee4],21);
 const interiorLamp=new T.PointLight(0xffd197,0,3.3,1.8);
 interiorLamp.position.set(-.48,1.66,.10);bus.add(interiorLamp);lamps.push(interiorLamp);
 for(const x of [-2.64,2.63])box(bus,band,x,.41,0,.14,.16,1.40);
 stick(bus,metal,[-2.468,1.551,-.472],[-2.62,1.314,-.472],.025);
 sign(bus,-2.722,2.053,0,.72,.151,(c,w,h)=>{c.fillStyle='#4e3667';c.fillRect(0,0,w,h);c.fillStyle='#fff1cf';c.font='bold 120px sans-serif';c.textAlign='center';c.fillText('08',w/2,h*.69);}).rotation.y=-Math.PI/2;
 const stop=group(world,-3.83,.05,.34);
 for(const x of [-1.58,1.58])for(const z of [-.57,.57])box(stop,metal,x,1.29,z,.082,2.55,.092);
 const canopySkin=new T.PlaneGeometry(3.58,1.68,1,24);
 canopySkin.rotateX(-Math.PI/2);
 const canopyPos=canopySkin.attributes.position;
 for(let k=0;k<canopyPos.count;k++)canopyPos.setY(k,-.17*canopyPos.getZ(k)**2);
 canopySkin.computeVertexNormals();
 mesh(stop,canopySkin,material(0xf5e5cc,{side:T.DoubleSide}),0,2.665,0);
 for(let k=-5;k<=5;k++){
  const x=k*.348;
  line(stop,metal,[[x,2.538,-.84],[x,2.627,-.42],[x,2.658,0],[x,2.627,.42],[x,2.538,.84]],k%5===0?.031:.017);
 }
 for(const z of [-.839,.839])stick(stop,cream,[-1.80,2.543,z],[1.8,2.543,z],.05,.05,16);
 for(let k=-1;k<=1;k++){
  stick(stop,metal,[k*.77,.04,-.577],[k*.77,2.51,-.577],.024);
  for(const y of [.22,2.34])box(stop,metal,k*.77,y,-.577,.125,.052,.091);
 }
 for(const x of [.74,1.48])stick(stop,metal,[x,2.25,.57],[x,2.51,.57],.027);
 shade(stop,0,.001,0,4.4,1.84,.52);
 box(stop,metal,0,2.492,0,3.42,.054,1.52);
 for(const side of [-1,1]){
  line(stop,metal,[[side*1.58,1.84,.57],[side*1.52,2.21,.57],[side*1.31,2.44,.57],[side*.98,2.50,.57]],.027);
  stick(stop,metal,[side*1.58,.01,.57],[side*1.58,.22,.57],.102,.064,12);
 }
 const plaque=sign(stop,-.29,2.51,.817,1.45,.21,(c,w,h)=>{
  c.fillStyle='#584970';c.fillRect(0,0,w,h);c.scale(1,5);c.font='bold 46px serif';c.fillStyle='#f6ecd2';c.fillText('08   教 场 中 路',22,61);
 });
 const petalsOnRoof=group(stop);groundFlowers(petalsOnRoof,56,3.3,1.49,2.671);petalsOnRoof.traverse(o=>{if(o.isInstancedMesh)for(let i=0;i<o.count;i++)o.instanceMatrix.array[16*i+13]-=.17*o.instanceMatrix.array[16*i+14]**2;});
 box(stop,glass,0,1.29,-.59,3.08,2.40,.058);
 box(stop,material(0xc0b4cf),1.11,1.57,.57,.84,1.55,.092);
 for(const x of [.697,1.525])box(stop,cream,x,1.56,.631,.031,1.505,.039);
 for(const y of [.82,2.32])box(stop,cream,1.11,y,.631,.854,.031,.039);
 const bouquet=group(stop,.39,.494,.13);
 bouquet.rotation.set(.19,.37,Math.PI*.47);
 const wrap=mesh(bouquet,new T.ConeGeometry(.11,.29,12,1,true),cream,0,0,0);wrap.rotation.z=Math.PI;
 flowers(bouquet,[[0,.132,0,.103],[.077,.144,.019,.068]],blossoms[0],14);

 bench(stop,-.28,0,.11,0,timber);
 for(let i=0;i<3;i++)box(stop,i%2?cream:purple,-.73+i*.17,.475,.02,.24,.033,.31).rotation.y=i*.23;
 const poster=sign(stop,1.11,1.57,.64,.71,1.41,(ctx,w,h)=>{
  ctx.fillStyle='#e8dcee';ctx.fillRect(0,0,w,h);ctx.fillStyle='#74648d';ctx.font='42px serif';ctx.fillText('JACARANDA',27,67);
  for(let i=0;i<75;i++){ctx.beginPath();ctx.fillStyle=i%2?'#a481c4':'#b9a1da';ctx.ellipse(between(47,w-47),between(110,h*.91),between(4,21),between(6,20),random()*6,0,6.3);ctx.fill();}
 });
 const pages=[
  ['蓝花车票','白日站牌','蓝花楹盛放时，从树荫走向车站。','04—06 月 · 花期导览'],
  ['城市花影','沿街停靠','翻过花影，窗边仍有一席未预约的午后。','08 路 · 花季环线'],
  ['下一站 春城','上层座席','寻找栏杆间垂下的淡蓝蝴蝶兰。','上车前请保留副券']
 ];
 function posterPage(page){
  const card=panel('蓝花楹车站');
  const art=document.createElement('div');
  art.className='poster';
  const [name,kicker,description,footer]=pages[page];
  const image=document.createElement('img');
  image.src=poster.material.map.image.toDataURL();
  image.alt='蓝花楹花期海报';
  Object.assign(image.style,{width:'100%',height:'152px',objectFit:'cover',borderRadius:'8px'});
  const eyebrow=document.createElement('small');eyebrow.textContent=kicker;
  const h=document.createElement('h3');h.textContent=name;h.style.margin='.24em 0';h.style.fontSize='1em';
  const p=document.createElement('p');p.textContent=description;p.style.fontSize='15px';
  const f=document.createElement('small');f.textContent=footer;f.style.fontSize='12px';
  art.append(image,eyebrow,h,p,f);
  const next=document.createElement('button');next.textContent='下一页';next.onclick=()=>posterPage((page+1)%3);
  const previous=document.createElement('button');previous.textContent='上一页';previous.onclick=()=>posterPage((page+2)%3);
  card.append(art,previous,next);
  if(sheet.open)sheet.replaceChildren(card);else showSheet(card);
 }
 let inspection=null;
 function moveCamera(goal,show){
  const start=performance.now();
  const from=panTarget.clone(),fromDistance=distance,fromYaw=yaw,fromPitch=pitch;
  function advance(now){
   if(inspection!==goal)return;
   const p=T.MathUtils.smoothstep(Math.min(1,(now-start)/720),0,1);
   panTarget.copy(from).lerp(goal.focus,p);
   distance=mix(fromDistance,goal.distance,p);yaw=mix(fromYaw,goal.yaw,p);pitch=mix(fromPitch,goal.pitch,p);
   if(p<1)requestAnimationFrame(advance);else show?.();
  }
  inspection=goal;
  requestAnimationFrame(advance);
 }
 let returnView=null;
 action(poster,()=>{
  if(inspection)return;
  returnView={focus:panTarget.clone(),distance,yaw,pitch,auto,paused};
  auto=false;paused=true;
  const focus=poster.getWorldPosition(new T.Vector3());
  moveCamera({focus,distance:8.4,yaw:.033,pitch:.13},()=>posterPage(0));
 });
 sheet.addEventListener('close',()=>{
  if(!returnView)return;
  const saved=returnView;returnView=null;
  moveCamera(saved,()=>{inspection=null;paused=saved.paused;auto=saved.auto;});
 });
 const cycle=button('轮播',b=>{
  auto=!auto;
  b.textContent=auto?'停止轮播':'轮播';
 });
 cycle.dataset.cycle='yes';
 button('领取花票',()=>{
  const card=panel('蓝花观光车票');
  const envelope=document.createElement('details');envelope.className='envelope';
  Object.assign(envelope.style,{perspective:'850px',position:'relative',overflow:'hidden',minHeight:'104px',background:'#bba9d0',paddingBottom:'21px'});
  const flap=document.createElement('summary');flap.textContent='打开信封';
  Object.assign(flap.style,{background:'#eddfef',padding:'12px 20px',position:'relative',margin:'-25px 0 0',
   transformOrigin:'top center',boxShadow:'0 7px 14px #725e903f',color:'#665577',zIndex:'2'});
  envelope.append(flap);
  const ticket=document.createElement('div');ticket.className='ticket';
  Object.assign(ticket.style,{position:'relative',padding:'20px',fontSize:'18px',margin:'17px 15px 0'});
  const heading=document.createElement('strong');heading.textContent='春城花季  /  08';
  const meta=document.createElement('div');meta.textContent='昆明蓝花楹环线 · 双层观景席';
  Object.assign(meta.style,{fontSize:'12px',marginTop:'6px',letterSpacing:'.08em'});
  const status=document.createElement('div');status.style.fontSize='12px';
  const stub=document.createElement('button');stub.className='stub';stub.textContent='拖下副券';
  Object.assign(stub.style,{marginTop:'16px',borderLeft:'1px dashed #8c7299',transformOrigin:'left center'});
  let start=null;
  function tear(){
   stub.remove();status.textContent='已检票 · 花票副券已撕下';
  }
  stub.onpointerdown=e=>{start=e.clientX;stub.setPointerCapture(e.pointerId);};
  stub.onpointermove=e=>{
   if(start===null)return;
   const pull=Math.max(0,e.clientX-start);
   const stretch=34*(1-Math.exp(-pull/43));
   stub.style.transform='translateX('+stretch+'px) rotate('+Math.min(13,pull*.14)+'deg) skewY('+Math.min(12,pull*.12)+'deg)';
  };
  stub.onpointerup=e=>{
   if(start!==null&&e.clientX-start>57){
    stub.animate([{opacity:1},{opacity:0,transform:'translateX(90px) rotate(28deg)'}],{duration:235,fill:'forwards'}).onfinish=tear;
   }else stub.style.transform='';
   start=null;
  };
  stub.onpointercancel=()=>{start=null;stub.style.transform='';};
  stub.onclick=e=>{if(e.detail===0)tear();};
  ticket.append(heading,meta,stub,status);envelope.append(ticket);
  envelope.addEventListener('toggle',()=>{
   if(!envelope.open)return;
   flap.animate([{transform:'rotateX(0deg)'},{transform:'rotateX(64deg)'}],{duration:420,fill:'forwards',easing:'ease-out'});
   ticket.animate([{transform:'translateY(67%) rotateX(-22deg)',opacity:.16},{transform:'translateY(0) rotateX(0deg)',opacity:1}],
    {duration:720,delay:170,fill:'both',easing:'cubic-bezier(.15,.65,.21,1)'});
   for(let i=0;i<13;i++){
    const petal=document.createElement('span');petal.setAttribute('aria-hidden','true');
    Object.assign(petal.style,{position:'absolute',top:'56%',left:(8+i*6.5)+'%',width:(5+i%4)+'px',height:(8+i%4)+'px',
     borderRadius:'15% 70% 26% 70%',background:['#f2dafa','#e2a8d0','#c7abe7'][i%3],pointerEvents:'none'});
    ticket.append(petal);
    petal.animate([{transform:'translate(-18px,-170px) rotate(-65deg)',opacity:0},
     {transform:'translate(4px,-63px) rotate(58deg)',opacity:.91,offset:.50},{transform:'translate(11px,0) rotate(118deg)',opacity:.78}],
     {duration:1300+i*99,delay:630+i*55,easing:'ease-out',fill:'both'});
   }
  },{once:true});
  card.append(envelope);showSheet(card);
 });

}
function buildCorner(){
 const b=group(world,-.18,0,-.59);
 const stucco=material(0xf4e5ce),cut=material(0xd0b7a0),frames=material(0xeee4d4);
 const plan=new T.Shape();
 plan.moveTo(-3.30,-2.43);plan.lineTo(3.21,-2.43);plan.lineTo(3.21,1.36);
 plan.quadraticCurveTo(3.21,2.33,2.24,2.33);plan.lineTo(-3.30,2.33);plan.closePath();
 function mass(y,h,mat,scale=1){
  const obj=mesh(b,new T.ExtrudeGeometry(plan,{depth:h,bevelEnabled:false,curveSegments:20}),mat,0,y,0);
  obj.rotation.x=Math.PI/2;obj.scale.set(scale,scale,1);return obj;
 }
 mass(4.91,1.27,stucco,.93);mass(3.64,1.62,stucco);mass(2.02,2.02,stucco);
 mass(2.08,.14,cut,1.039);mass(3.73,.17,cut,1.031);mass(5.02,.17,cut,1.015);
 mass(5.28,.27,stucco,.985);
 mass(5.33,.071,frames,1.007);mass(5.338,.014,tile,.931);
 // Shallow hipped zinc roof inside a curved parapet.
 const zinc=material(0x566472,{roughness:.55,metalness:.18,side:T.DoubleSide});
 const seam=material(0x8896a2,{roughness:.54});
 const rim=[[-2.96,5.34,-2.13],[2.82,5.34,-2.13],[2.82,5.34,1.81],[-2.96,5.34,1.81]];
 const west=[-1.28,5.99,-.22],east=[1.17,5.99,-.22];
 for(let j=0;j<4;j++){
  const a=rim[j],c=rim[(j+1)%4],q=[west,east,east,west][j],r=[east,east,west,west][j];
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([...a,...c,...r,...a,...r,...q],3));geo.computeVertexNormals();mesh(b,geo,zinc);
  stick(b,seam,a,q,.039,.039,12);
  const n=j%2?21:32;
  for(let i=1;i<n;i++){
   const from=a.map((v,k)=>mix(v,c[k],i/n));
   const t=Math.min(1,Math.max(0,(from[0]-west[0])/(east[0]-west[0])));
   let to=west.map((v,k)=>mix(v,east[k],t));
   if(j%2)to=q;
   stick(b,seam,from,to,.009,.009,6);
  }
 }
 stick(b,seam,west,east,.05,.05,12);
 mass(5.106,.061,frames,1.024);
 for(let k=0;k<33;k++)box(b,frames,-3.23+k*.17,4.93,2.354,.088,.113,.106);
 for(let k=0;k<21;k++)box(b,frames,3.26,4.93,-2.31+k*.17,.105,.113,.088);
 for(const x of [-3.21,2.12])line(b,cut,[[x,5.24,-2.37],[x,4.99,-2.53],[x,.26,-2.53],[x,.10,-2.62]],.038);
 
 mass(4.89,.063,frames,.973);mass(3.79,.07,frames,1.05);
 mass(.277,.225,cut,1.015);mass(.31,.046,frames,1.024);
 shade(b,0,.041,0,10.3,7.84,.72);
 for(const x of [-2.21,-1.45]){
  box(b,cut,x,5.61,-1.48,.46,.59,.58);
  box(b,frames,x,5.89,-1.48,.58,.12,.67);
  for(const z of [-1.61,-1.35]){
   stick(b,cut,[x,6.11,z],[x,6.168,z],.124,.127,16);
   stick(b,timberDark,[x,6.169,z],[x,6.171,z],.089,.089,16);
  }
  for(const z of [-1.61,-1.35])stick(b,timber,[x,5.9,z],[x,6.16,z],.096,.115,14);
 }
 for(const x of [-3.179,-2.16,-1.13,-.10,.96,2.05]){
  stick(b,frames,[x,.29,2.385],[x,1.9,2.385],.083,.069,16);
  for(const y of [.385,1.887])box(b,cut,x,y,2.395,.212,.137,.23);
  box(b,frames,x,1.946,2.42,.325,.083,.268);
 }
 for(const z of [-1.21,.12,1.23])facadeRear(-3.308,z,-Math.PI/2);
 for(const x of [-2.65,-1.34,-.03,1.28,2.54])facadeRear(x,-2.45,Math.PI);
 function facadeRear(x,z,a){
  const g=group(b,x,0,z);g.rotation.y=a;
  for(const y of [1.1,2.94,4.3]){
   const depth=y>4?-.07*Math.max(Math.abs(x),Math.abs(z)):0;
   box(g,frames,0,y,depth,.82,1.04,.082);box(g,tile,0,y,depth+.046,.71,.9,.032);
   box(g,frames,0,y,depth+.061,.042,.91,.041);box(g,cut,0,y-.49,depth+.066,.93,.081,.149);
  }
 }
 
 const pane=material(0x46566a,{roughness:.24,metalness:.29});
 const glassMap=paint(256,384,c=>{
  const g=c.createLinearGradient(0,0,0,384);g.addColorStop(0,'#c6e3f5');g.addColorStop(.43,'#adc8d8');g.addColorStop(.51,'#728493');g.addColorStop(1,'#413e4a');c.fillStyle=g;c.fillRect(0,0,256,384);
  for(let k=0;k<18;k++){c.fillStyle=k%3?'#fff2d546':'#2f304444';c.fillRect(k*14,125+35*Math.sin(k),12,270);}
  c.fillStyle='#fff8da90';c.beginPath();c.ellipse(128,108,29,17,0,0,Math.PI*2);c.fill();
 });
 const innerGlow=material(0xa9b4c4,{map:glassMap,roughness:.21,emissive:0xffb057,emissiveIntensity:0});
 const sunsetPane=new T.Color(0xf8d4a4);
 updates.push(()=>{
  const lit=T.MathUtils.smoothstep(period,.77,1.79);
  innerGlow.color.set(0xa9b4c4).lerp(sunsetPane,lit);
  innerGlow.emissiveIntensity=lit*1.28;
 });
 function facade(x,z,turn){
  const wall=group(b,x,0,z);wall.rotation.y=turn;
  for(const [y,height,w] of [[1.11,1.45,.57],[2.95,1.05,.68],[4.31,.92,.54]]){
   const setback=y>4?(turn?x:z)*.07:0;
   const f=group(wall,0,y,-setback);
   box(f,frames,0,0,0,w+.125,height+.125,.065);
   box(f,pane,0,0,.045,w,height,.024);
   mesh(f,new T.PlaneGeometry(w*.95,height*.96),innerGlow,0,0,.061);
   box(f,frames,0,0,.071,.045,height,.03);
   box(f,frames,0,height*.16,.081,w,.032,.033);
   for(const side of [-1,1])box(f,frames,side*(w*.5+.021),0,.052,.048,height,.087);
   if(y>4){
    const arch=mesh(f,new T.TorusGeometry(.295,.039,8,24,Math.PI),cut,0,.441,.062);
    arch.scale.y=.56;
    box(f,frames,0,.608,.076,.102,.124,.102);
   }
   if(y<2&&Math.cos(x*7+z*5)>.16){
    box(f,timber,0,-.65,.18,.648,.15,.241);
    for(let k=0;k<7;k++)oval(f,green,-.27+k*.09,-.56+.04*Math.sin(k*5),.21,.092,.12,.11);
    flowers(f,[[0,-.46,.205,.218]],[0xad4c65,0xd97189,0xffc4af],26);
   }
   box(f,cut,0,-height*.53,.081,w+.21,.071,.113);
   box(f,frames,0,height*.50+.08,.043,w+.158,.057,.081);
  }
 }
 for(const x of [-2.66,-1.66,-.63,.43,1.50])facade(x,2.34,0);
 for(const z of [-1.91,-.82,.25,1.15])facade(3.223,z,Math.PI/2);
 const entry=group(b,2.98,0,2.125);entry.rotation.y=.67;
 box(entry,cut,0,1.073,0,1.53,2.13,.164);
 box(entry,timberDark,0,1.09,.098,1.314,2.036,.057);
 box(entry,innerGlow,0,1.891,.136,1.175,.259,.033);
 box(entry,frames,0,1.724,.163,1.334,.063,.043);
 for(let i=0;i<7;i++)box(entry,frames,-.538+i*.179,1.89,.169,.022,.243,.045);
 for(const side of [-1,1]){
  box(entry,frames,side*.31,.898,.149,.584,1.61,.075);
  box(entry,pane,side*.31,1.27,.191,.493,.679,.018);
  box(entry,innerGlow,side*.31,1.267,.207,.434,.614,.019);
  box(entry,frames,side*.31,1.27,.226,.032,.669,.023);
  box(entry,frames,side*.31,1.27,.226,.49,.028,.023);
  box(entry,cut,side*.31,.495,.194,.463,.515,.032);
  box(entry,frames,side*.31,.495,.215,.374,.414,.013);
  oval(entry,gold,side*.076,.923,.227,.035,.043,.030);
  box(entry,frames,side*.714,1.084,.155,.098,2.146,.155);
  box(entry,cut,side*.711,.17,.193,.146,.251,.17);
 }
 box(entry,cut,0,2.162,.158,1.615,.098,.27);
 box(entry,cut,0,.066,.340,1.68,.132,.762);
 box(entry,cream,0,.118,.225,1.37,.035,.42);
 const storeSign=sign(entry,0,2.351,.841,1.37,.339,(c,w,h)=>{
   c.fillStyle='#283f47';c.fillRect(0,0,w,h);c.lineWidth=6;c.strokeStyle='#efd49e';c.strokeRect(7,19,w-14,h-38);
   c.fillStyle='#efd49e';c.textAlign='center';c.scale(1,4);c.font='bold 56px Georgia';c.fillText('JACARANDA',200,74);
 });
 const niche=new T.PointLight(0xffcd8d,0,2.7,1.67);niche.position.set(0,1.58,.51);entry.add(niche);lamps.push(niche);
 for(const side of [-1,1]){
  const x=side*.87;
  box(entry,metal,x,1.72,.182,.046,.183,.083);
  box(entry,warm,x,1.752,.241,.114,.217,.109);
 }
 const outline=[[-3.25,2.70],[-1.5,2.70],[0,2.70],[1.7,2.70],[2.32,2.69],[2.91,2.56],[3.38,2.19],[3.63,1.66],[3.63,.40],[3.63,-1.65]];
 const rails=outline.map(([x,z])=>new T.Vector3(x,0,z));
 const walk=new T.CatmullRomCurve3(rails,false,'centripetal');
 function balconyBand(depth,y,slope,mat){
  const vertices=[],indices=[];
  const steps=91;
  for(let i=0;i<=steps;i++){
   const t=i/steps,p=walk.getPoint(t),d=walk.getTangent(t),norm=new T.Vector3(d.z,0,-d.x);
   for(const [offset,h] of [[-.019,0],[depth,slope]]){
    const point=p.clone().addScaledVector(norm,offset);
    vertices.push(point.x,y+h,point.z);
   }
   if(i){const u=2*i-2;indices.push(u,u+1,u+2,u+1,u+3,u+2);}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return mesh(b,geo,mat);
 }
 const creamSlab=material(0xe7d3b7,{side:T.DoubleSide});
 balconyBand(.398,2.099,0,creamSlab);
 balconyBand(.398,2.041,0,creamSlab);
 for(const y of [2.052,2.115])line(b,cut,outline.map(([x,z])=>[x,y,z]),.057);
 for(const y of [2.21,2.83])line(b,metal,outline.map(([x,z])=>[x,y,z]),.036);
 for(let i=0;i<=64;i++){
  const t=i/64,p=walk.getPointAt(t),d=walk.getTangentAt(t);
  const heavy=i%7===0;
  stick(b,metal,[p.x,2.127,p.z],[p.x,2.832,p.z],heavy?.026:.014);
  if(heavy)oval(b,gold,p.x,2.847,p.z,.025,.043,.025);
  if(i%4===1){
   for(const side of [-1,1]){
    const pts=[];
    for(let k=0;k<=13;k++){
     const angle=k/13*Math.PI*2.06,r=.083*(1-k/16);
     const horizontal=side*(.119+r*Math.cos(angle)),y=2.53+r*Math.sin(angle);
     pts.push([p.x+d.x*horizontal,y,p.z+d.z*horizontal]);
    }
    line(b,metal,pts,.011,14);
   }
  }
 }
 const awningMat=material(0x606d86,{side:T.DoubleSide});
 balconyBand(.565,3.19,.17,awningMat);
 const lining=walk.getPoints(36).map(p=>[p.x,3.174,p.z]);
 line(b,cut,lining,.043);
 for(let i=0;i<=71;i++){
  const t=i/71,p=walk.getPointAt(t),d=walk.getTangentAt(t);
  stick(b,cut,[p.x,3.20,p.z],[p.x+d.z*.562,3.365,p.z-d.x*.562],i%6===0?.021:.012);
  if(i%17===0){
   stick(b,metal,[p.x,3.169,p.z],[p.x+d.z*.39,2.973,p.z-d.x*.39],.025);
  }
 }
 // Cast iron columns, braced soffit and a curved corner bay.
 for(let i=0;i<=10;i++){
  const p=walk.getPointAt(i/10),d=walk.getTangentAt(i/10);
  const post=group(b,p.x,0,p.z);post.rotation.y=Math.atan2(-d.z,d.x);
  stick(post,metal,[0,.02,0],[0,3.19,0],.045,.029,14);
  for(const [y,h,r] of [[.04,.21,.077],[.25,.061,.081],[1.94,.096,.068],[2.84,.037,.055],[3.09,.092,.062]])stick(post,metal,[0,y,0],[0,y+h,0],r,r*.91,14);
  for(const side of [-1,1])if(i+side>=0&&i+side<=10){
   line(post,metal,[[0,1.67,0],[.078*side,1.88,0],[.221*side,1.987,0],[.47*side,2.03,0]],.017);
   mesh(post,new T.TorusGeometry(.069,.014,6,18),metal,side*.10,1.939,0);
  }
 }
 const bay=group(b,2.04,0,1.19);
 const copper=material(0x4a6865,{roughness:.49,metalness:.22});
 for(const [y,h,r,mat] of [[4.31,1.064,1.07,stucco],[4.845,.079,1.14,frames],[5.07,.415,1.199,stucco],[5.27,.086,1.243,cut],[5.345,.075,1.28,frames]]){
  mesh(bay,new T.CylinderGeometry(r,r,h,64),mat,0,y,0);
 }
 for(const a of [.36,1.135]){
  const sash=group(bay,1.069*Math.sin(a),4.30,1.069*Math.cos(a));sash.rotation.y=a;
  box(sash,frames,0,0,0,.594,.952,.095);mesh(sash,new T.PlaneGeometry(.489,.84),innerGlow,0,0,.05);
  box(sash,frames,0,0,.064,.036,.85,.029);box(sash,frames,0,.175,.066,.51,.035,.032);
  box(sash,cut,0,-.478,.06,.64,.067,.115);
 }
 const profile=[[1.249,5.38],[1.23,5.421],[1.11,5.48],[1.013,5.61],[.903,5.79],[.717,5.979],[.487,6.128],[.221,6.219],[.065,6.25],[0,6.26]];
 mesh(bay,new T.LatheGeometry(profile.map(pair=>new T.Vector2(...pair)),64),copper);
 for(let k=0;k<16;k++){const a=k*Math.PI/8;line(bay,seam,profile.map(([r,y])=>[r*Math.cos(a),y+.009,r*Math.sin(a)]),.011);}
 stick(bay,metal,[0,6.22,0],[0,6.64,0],.036,.008);oval(bay,gold,0,6.378,0,.083,.087,.083);
 bench(world,1.53,.04,3.46,-.11);
 for(const x of [-2.8,3.57]){
  oval(world,timber, x,.18,2.80,.22,.25,.22);
  oval(world,green,x,.47,2.80,.26,.29,.24);
 }
 shade(world,1.53,.041,3.46,2.56,.96,.47);
 const magazine=group(world,-2.57,.045,3.10);
 box(magazine,metal,0,.438,0,.47,.81,.14);
 for(let i=0;i<3;i++){
  box(magazine,cream,0,.342+i*.185,.103,.385,.148,.053);
  box(magazine,i%2?purple:cream,-.019,.371+i*.185,.137,.281,.129,.021);
 }
 const bike=group(world,4.04,.037,-1.37);bike.rotation.y=Math.PI/2;

 const rubber=material(0x2c2737),steel=material(0xb4bfc5,{metalness:.36}),leather=material(0x834435);
 for(const x of [-.42,.42]){
  mesh(bike,new T.TorusGeometry(.258,.022,10,48),rubber,x,.28,0);
  mesh(bike,new T.TorusGeometry(.233,.01,8,44),steel,x,.28,0);
  stick(bike,metal,[x,.28,-.064],[x,.28,.064],.026);
  for(let j=0;j<24;j++){
   const a=j*Math.PI/12;
   stick(bike,steel,[x,.28,j%2?.029:-.029],[x+.231*Math.cos(a),.28+.231*Math.sin(a),0],.0025);
  }
  const guard=mesh(bike,new T.TorusGeometry(.299,.016,8,40,Math.PI*.82),purple,x,.28,0);guard.rotation.z=x<0?.34:.13;
 }
 for(const side of [-1,1]){
  line(bike,purple,[[.42,.28,.05*side],[.357,.396,.05*side],[.272,.686,0],[.245,.78,0]],.015);
  line(bike,purple,[[-.163,.633,0],[-.42,.28,.05*side],[-.056,.253,.037*side]],.014);
  stick(bike,metal,[-.056,.253,.057*side],[-.056+.117*side,.253,.057*side],.012);
  box(bike,rubber,-.056+.117*side,.253,.097*side,.048,.014,.095);
  line(bike,steel,[[.24,.742,0],[.194,.82,0],[.181,.808,.161*side],[.095,.789,.227*side]],.014);
  stick(bike,leather,[.162,.805,.178*side],[.083,.79,.24*side],.02);
 }
 stick(bike,purple,[-.056,.253,0],[-.178,.712,0],.022);
 line(bike,purple,[[-.056,.253,0],[.102,.345,0],[.29,.633,0]],.022);
 line(bike,purple,[[-.133,.535,0],[.049,.536,0],[.27,.695,0]],.018);
 mesh(bike,new T.TorusGeometry(.075,.012,8,28),metal,-.056,.253,.053);
 for(let j of [-1,1])stick(bike,metal,[-.42,.28+j*.032,.053],[-.056,.253+j*.075,.053],.005);
 line(bike,leather,[[-.251,.722,0],[-.182,.716,0],[-.076,.716,0]],.036);
 stick(bike,metal,[-.11,.3,-.025],[-.22,-.012,-.168],.01);
 shade(bike,0,.001,0,1.44,.27,.48);

}


blossomDiorama();
requestAnimationFrame(animate);
