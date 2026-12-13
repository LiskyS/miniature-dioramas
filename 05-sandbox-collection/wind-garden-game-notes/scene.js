'use strict';
const PROJECT = {"kind": "flowerGame", "game": true, "fixed": true, "ortho": true};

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



function flowerGame(){
 scene.background=null;
 renderer.shadowMap.enabled=false;
 viewport.style.background='linear-gradient(181deg,#e5dfeb 0%,#d7e5dc 28%,#bfdad1 100%)';
 const keys=new Set(),touch=new Set(),paperMaterials=new Map();
 function paper(color){
  if(paperMaterials.has(color))return paperMaterials.get(color);
  const mat=new T.MeshBasicMaterial({color,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float fiber=fract(sin(dot(mod(gl_FragCoord.xy,2048.0),vec2(127.1,311.7)))*43758.5453);
    diffuseColor.rgb *= 0.955 + 0.085*fiber + 0.016*sin(gl_FragCoord.y*2.13+gl_FragCoord.x*0.089);
   `);
  };
  paperMaterials.set(color,mat);
  return mat;
 }
 const terrain=x=>.21*Math.sin(x*.34)+.12*Math.sin(x*.66)-.30+.24*Math.exp(-(((x-19)/4)**2));
 function board(parent,shape,color,x=0,y=0,z=0){
  return mesh(parent,new T.ShapeGeometry(shape,18),paper(color),x,y,z);
 }
 function polygon(points){
  const shape=new T.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();return shape;
 }

 // Hand-cut forest plates. Curved limbs carry fans of individual leaves.
 const forest=Array.from({length:12},(_,index)=>{
  const layer=Math.floor(index/4),kind=index%4;
  const map=paint(512,1024,c=>{
   const [dark,mid,lit,light]=[
    ['#a9c0c1','#bad1d0','#c3d7d5','#cfdfdc'],
    ['#83a59e','#99bcb1','#afcbbc','#bfd8ca'],
    ['#496f6c','#628e7e','#83ac94','#a8c5a3']
   ][layer];
   const fill=(color,path)=>{c.fillStyle=color;c.fill(new Path2D(path))};
   const leaf=(x,y,w,h,turn,col)=>{
    c.save();c.translate(x,y);c.rotate(turn);c.scale(w,h);
    fill(col,'M0 0Q-1 -.24 0 -1Q.78 -.42 0 0');c.restore();
   };
   c.translate(256,1000);c.scale(.86,kind===3?.80:.949);
   fill(dark,'M-44 20 Q-8 -70 -18 -357 Q-25 -612 2 -960 Q-5 -646 11 -423 Q10 -90 56 20Z');
   fill(mid,'M-32 12 Q-9 -74 -15 -336 L-1 -719 Q-11 -424 -1 -283 L-9 -68Z');
   for(let j=0;j<28;j++){
    const y=-between(65,600),x=between(-13,6);
    fill(dark,'M'+x+' '+y+'l4 -27 -1 19Z');
   }
   for(let i=0;i<34;i++){
    const f=i/34,sign=i%2?1:-1;
    const y=-945+f*(kind===3?545:714),len=between(.49,.99)*(kind===3?42+174*Math.sin(Math.PI*Math.pow(f,.83)):29+199*Math.pow(f,.81));
    c.save();c.translate(0,y);c.scale(sign,1);
    const rise=kind===3?-between(53,116):f*90-18;
    fill(dark,'M-5 9Q'+len*.52+' '+(rise*.93+17)+' '+len+' '+rise+'Q'+len*.44+' '+(rise*.84)+' -5 -5');
    for(let k=0;k<20;k++){
     const t=k/20,px=t*len,py=rise*t*(1.76-.76*t);
     const angle=between(.23,1.77)+(kind===3?0:.38);
     const size=between(26,60)*(1-t*.44);
     for(let v=0;v<4;v++){
      leaf(px+v*size*.18,py+v*rise*.042,size*(kind===3?.71:.42),size,angle+v*.25,[dark,mid,lit,light][Math.min(3,Math.floor(random()*2+(sign<0?.93:.18)+(k>14?.55:0)))]);
     }
    }
    c.restore();
   }
   for(let i=0;i<27;i++)leaf(0,-925,18,between(32,66),between(-.93,.9),i%2?mid:lit);
   if(layer===2)for(let i=0;i<22;i++){
    const x=between(-30,30),y=-between(0,163);
    leaf(x,y,14,between(26,65),x*.04,random()<.5?mid:lit);
   }
  });
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
 });
 function leaf(w,h){
  const shape=new T.Shape();
  shape.moveTo(0,0);shape.quadraticCurveTo(-w,h*.68,0,h);
  shape.quadraticCurveTo(w,h*.70,0,0);return shape;
 }
 const depths=[];
 const grove=group(world,0,0,-10);
 for(let j=0;j<4;j++){
  const ridge=new T.Shape();
  ridge.moveTo(-22,-4);
  ridge.lineTo(83,-4);
  for(let x=83;x>=-22;x-=.42)ridge.lineTo(x,1.25-j*.57+.39*Math.sin(x*.28+j*1.75)+.19*Math.cos(x*.56-j));
  ridge.closePath();
  board(grove,ridge,[0xc4d5d6,0xb8d1cf,0xa5c3bf,0x95b8ad][j],0,0,j*.02);
 }
 depths.push({backdrop:grove,speed:.22});
 for(const [layer,z,speed,shade] of [[0,-9,.36,0xb7d1cf],[1,-7,.56,0xa1c4bc],[2,-4,.81,0x83a99e]]){
  const backdrop=group(world,0,0,z);depths.push({backdrop,speed});
  for(let j=-5;j<36;j++){
   const x=j*(layer===0?2.4:1.87)+between(-.55,.55),h=between(2.0,5.4),w=between(.39,.78);

   const H=(2.42+h*.96)*(j%4===3?1.06:1);
   const tree=mesh(backdrop,new T.PlaneGeometry(w*3.1+1.15,H),forest[layer*4+(j+9)%4],x,H*.5-1.12,j*.004);
   tree.rotation.z=between(-.083,.083);tree.scale.x=j%2?1:-1;
   tree.renderOrder=layer*100+j;
  }
 }
 const haze=paint(8,256,c=>{
  const g=c.createLinearGradient(0,0,0,256);
  g.addColorStop(0,'#f8edf000');g.addColorStop(.74,'#e2f2da99');g.addColorStop(1,'#a0bfb9dd');c.fillStyle=g;c.fillRect(0,0,8,256);
 });
 mesh(world,new T.PlaneGeometry(82,4.7),new T.MeshBasicMaterial({map:haze,transparent:true,depthWrite:false}),22,1.95,-3).renderOrder=300;
 const hillShape=new T.Shape();
 hillShape.moveTo(-10,-5);hillShape.lineTo(66,-5);
 for(let x=66;x>=-10;x-=.3)hillShape.lineTo(x,terrain(x));
 hillShape.closePath();board(world,hillShape,0x567d73,0,0,1.20);
 for(let j=0;j<3;j++){
  const turf=new T.Shape();turf.moveTo(-10,-5);turf.lineTo(66,-5);
  for(let x=66;x>=-10;x-=.3)turf.lineTo(x,terrain(x)-.24-j*.245+.10*Math.sin(x*.8+j));
  turf.closePath();
  board(world,turf,[0x709789,0x638c80,0x4d776d][j],0,0,1.26+j*.015);
 }
 const path=new T.Shape();path.moveTo(-8,terrain(-8)-.26);
 for(let x=-8;x<=62;x+=.24)path.lineTo(x,terrain(x)-.225);
 for(let x=62;x>=-8;x-=.24)path.lineTo(x,terrain(x)+.018);
 path.closePath();board(world,path,0xc3bb9b,0,0,1.35);
 for(let i=0;i<126;i++){
  const x=between(-8,55),y=terrain(x)-between(.047,.179),rx=between(.019,.092);
  const stitch=board(world,new T.Shape().absarc(0,0,1,0,6.283,false),i%3?0xd4c9a9:0xa6a58d,x,y,1.367);
  stitch.scale.set(rx,rx*.29,1);
 }
 const flora=group(world,0,0,2.1);

 const herbs=Array.from({length:6},(_,id)=>new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:paint(256,256,c=>{
  c.translate(128,246);
  for(let k=0;k<28;k++){
   c.save();c.translate(between(-49,49),0);c.rotate(between(-.77,.77));
   c.scale(between(9,26),between(33,129));c.fillStyle=['#2d6258','#40745f','#6d9983','#91ad85'][k%4];
   c.fill(new Path2D('M0 0Q-1 -.72 .28 -1Q.84 -.28 0 0'));c.restore();
  }
  for(let k=0;k<id+2;k++){
   const x=between(-88,88),y=-between(66,207);
   c.strokeStyle='#638468';c.lineWidth=3;c.beginPath();c.moveTo(x*.45,0);c.quadraticCurveTo(x*.56,y*.8,x,y);c.stroke();
   c.save();c.translate(x,y);c.rotate(k);
   for(let i=0;i<5;i++){c.rotate(1.2566);c.fillStyle=['#fbe5d6','#d3b9e6','#fbf4ff'][id%3];c.beginPath();c.ellipse(0,-7,5,8,0,0,6.29);c.fill()}
   c.fillStyle='#edbc6a';c.beginPath();c.arc(0,0,4,0,6.29);c.fill();c.restore();
  }
 })}));
 for(let i=0;i<218;i++){
  const x=between(-5,55),h=between(.42,1.24),near=i%3===0;
  mesh(flora,new T.PlaneGeometry(h,h),herbs[i%6],x,terrain(x)+h*.5-(near?.81+random()*.26:.07),(near?0:-1.06)+i*.0001).renderOrder=350+i;
 }
 const hanging=[];
 for(const [x,y,n] of [[10.3,4.55,8],[15.4,4.7,13],[20.3,4.8,15],[26.2,4.95,11],[36.0,4.81,10],[44.2,4.77,14]]){
  const branch=group(world,x,y,1.97);
  for(let i=0;i<13;i++){
   const twig=board(branch,leaf(.20,between(.26,.62)),i%2?0x7fa18d:0x659079,-3.14+i*.5,.56+Math.sin(i*.72)*.035,.01+i*.001);
   twig.rotation.z=between(-.63,1);
  }
  board(world,polygon([[-3.7,.53],[1.2,.26],[3.6,.61],[3.71,.79],[.4,.55],[-3.8,.68]]),0x537d73,x,y,1.95);
  for(let i=0;i<n;i++){
   const bx=-2.35+i*4.65/n;
   const stem=group(world,x+bx,y+.49,2.33);
   const h=between(.51,1.64);
   stick(stem,paper(0x688b78),[0,0,0],[.08,-h,0],.022);
   for(let j=0;j<10;j++){
    const a=j/10,b=j%2?1:-1,w=.23*(1-a*.72);
    const petal=new T.Shape();petal.moveTo(0,.09);petal.quadraticCurveTo(w,.10,w,-.01);
    petal.quadraticCurveTo(w*.6,-.14,0,-.08);petal.closePath();
    board(stem,petal,[0xeaddf2,0xc2a9d3,0xd9c5e5][j%3],b*.09,-h*a,.02).scale.x=b;
   }
   board(stem,polygon([[0,0],[.19,-.08],[.25,-.23],[.03,-.14]]),0x6f9c81,.03,-.12,.027);
   const linkedLeaves=group(stem,.074,-h*.50,.021);
   board(linkedLeaves,leaf(.20,.46),0x719586,-.09,.25,.034).rotation.z=.77;
   board(linkedLeaves,leaf(.17,.35),0x87a493,.06,.38,.029).rotation.z=-.87;
   hanging.push({stem,linkedLeaves});
  }
 }
 const terrace=group(world,42,0,-2.35);
 const archMat=0xe0dfcb;
 for(let i=0;i<6;i++){
  const x=-7+i*2.58;
  const arch=new T.Shape();
  arch.moveTo(-1.32,0);arch.lineTo(-1.32,2.15);arch.absarc(0,2.15,1.32,Math.PI,0,true);arch.lineTo(1.32,0);
  arch.lineTo(.94,0);arch.lineTo(.94,2.16);arch.absarc(0,2.16,.94,0,Math.PI,false);arch.lineTo(-.94,0);arch.closePath();
  board(terrace,arch,0xa6b9ad,x+.045,-.24,.001);
  board(terrace,arch,archMat,x,-.18,.021);
  board(terrace,polygon([[-1.38,-.06],[1.38,-.06],[1.38,.17],[-1.38,.17]]),0xc2c6b0,x,2.08,.032);
  for(const edge of [-1,1]){
   const p=board(terrace,leaf(.11,.82),0xc8ccba,x+edge*1.13,.58,.037);
   p.rotation.z=edge*.037;
  }
  for(let row=0;row<6;row++){
   const q=board(terrace,leaf(.11,.59),row%2?0x849e82:0x9bb498,x-1.19+Math.sin(row*.77)*.17,.48+row*.37,.043);
   q.rotation.z=row%2?.54:-.74;
  }
 }
 const pool=mesh(terrace,new T.CircleGeometry(1,40),paper(0x8cbfc2),-.15,.52,.26);
 pool.scale.set(2.88,.33,1);
 const poolrim=mesh(terrace,new T.TorusGeometry(1,.056,6,40),paper(0xc5d5c7),-.15,.51,.24);poolrim.scale.set(2.88,.33,1);
 const ripples=[];
 for(let i=0;i<7;i++){
  const strip=mesh(terrace,new T.CircleGeometry(1,24),paper(i%2?0xa3c6c4:0xc4d6c6),between(-2.12,1.94),between(.39,.68),.290+i*.001);
  strip.scale.set(between(.18,.57),between(.009,.021),1);
  ripples.push({strip,x:strip.position.x});
 }
 const gazebo=group(world,49.7,terrain(49.7),-.47);
 const roof=new T.Shape();
 roof.moveTo(-2.04,2.34);roof.quadraticCurveTo(-.84,2.49,0,3.66);roof.quadraticCurveTo(.84,2.49,2.04,2.34);
 roof.lineTo(1.73,2.22);roof.quadraticCurveTo(0,2.44,-1.73,2.22);roof.closePath();
 board(gazebo,roof,0x718995);
 board(gazebo,leaf(.28,1.37),0x97aead,0,2.26,.018);
 board(gazebo,polygon([[-2.05,0],[2.05,0],[2.15,.11],[-2.15,.11]]),0xa0a99a,0,.02,.06);
 for(const x of [-1.40,1.40])box(gazebo,paper(0xc1c8b9),x,1.12,0,.18,2.25,.13);
 box(gazebo,paper(0xc6cac6),0,.09,0,3.32,.18,.35);
 box(gazebo,paper(0xbfcac8),0,2.19,0,2.96,.14,.20);
 const slateTrim=paper(0x536f7d),litTrim=paper(0xadc1bf),railWood=paper(0x947a6c);
 for(let j=-15;j<=15;j++){
  const v=j/15;
  const pts=Array.from({length:12},(_,k)=>{
   const u=k/11;
   return [v*(1.68*u+.36*u*u),3.66-2.34*u+1.02*u*u-.07*(1-v*v)*u,.045+.08*u*(1-v*v)];
  });
  line(gazebo,j%3?slateTrim:litTrim,pts,.014);
  oval(gazebo,slateTrim,2.04*v,2.34-.07*(1-v*v),.127,.052,.046,.03);
 }
 oval(gazebo,railWood,0,3.69,.08,.077,.11,.055);
 for(let sign of [-1,1]){
  const X=sign*1.4;
  for(let [y,w,h] of [[.21,.33,.12],[.3,.25,.06],[2.02,.26,.085],[2.11,.41,.09],[2.2,.62,.075]])box(gazebo,railWood,X,y,.088,w,h,.16);
  line(gazebo,railWood,[[X,1.61,.106],[X*.91,1.86,.106],[X*.69,2.09,.106],[X*.49,2.13,.106]],.035);
  for(let y of [.29,.69])stick(gazebo,railWood,[sign*.64,y,.12],[X,y,.12],.035);
  for(let j=0;j<5;j++){
   let x=sign*(.64+j*.15);
   stick(gazebo,railWood,[x,.29,.12],[x,.69,.12],.018);
  }
 }
 const gardenLights=[];
 for(const x of [-.98,0,.98]){
  stick(gazebo,paper(0x9a8f84),[x,2.05,.11],[x,1.86,.11],.012);
  const wick=mesh(gazebo,new T.CircleGeometry(.144,24),new T.MeshBasicMaterial({color:0xd3bca2}),x,1.71,.13);
  board(gazebo,leaf(.23,.33),0xf0d7ac,x,1.54,.131);
  gardenLights.push(wick);
 }
 const pollenGeometry=new T.BufferGeometry(),pollenPoints=[];
 for(let i=0;i<92;i++)pollenPoints.push(between(-7,54),between(.35,5.4),between(-.90,2.37));
 pollenGeometry.setAttribute('position',new T.Float32BufferAttribute(pollenPoints,3));
 const pollen=new T.Points(pollenGeometry,new T.PointsMaterial({color:0xeddbef,size:.047,transparent:true,opacity:.68}));
 world.add(pollen);
 

 const player=group(world,0,0,2.0);
 const footShadow=mesh(world,new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x645a49,transparent:true,opacity:.26,depthWrite:false}));footShadow.renderOrder=320;
 
 const torso=group(player,0,.40,0), hat=group(torso,0,.47,.025);
 const capeShape=new T.Shape();capeShape.moveTo(-.1,.23);capeShape.bezierCurveTo(-.42,.3,-.38,.01,-.73,.06);capeShape.quadraticCurveTo(-.43,-.24,-.1,-.13);capeShape.closePath();
 const cloak=board(torso,capeShape,0x807d9f,0,0,-.02);
 board(torso,polygon([[-.23,.29],[.11,.27],[.26,-.22],[-.27,-.22]]),0x687998);
 oval(torso,paper(0xf2ddbe),.019,.34,.041,.15,.17,.036);
 
 hat.position.z=.099;hat.position.y=.541;
 const felt=new T.Shape();felt.moveTo(-.39,-.09);felt.bezierCurveTo(-.16,-.04,-.31,.43,.16,.43);felt.quadraticCurveTo(.04,.30,.21,.015);felt.quadraticCurveTo(.56,-.17,-.39,-.09);felt.closePath();
 board(hat,felt,0x294558);
 board(hat,polygon([[-.25,-.02],[.22,-.015],[.16,.061],[-.21,.052]]),0x9e6681,0,0,.003);
 for(let k=0;k<4;k++)board(hat,leaf(.062,.21-k*.019),k%2?0xeac575:0xd89669,-.16,.006,.005+k*.001).rotation.z=.15+k*.47;
 oval(torso,paper(0x543e43),-.112,.333,.072,.074,.14,.017);
 oval(torso,paper(0xedab94),.083,.314,.079,.043,.022,.009);
 for(const y of [.055,-.033,-.121])oval(torso,paper(0xe5bf77),.034,y,.067,.019,.019,.008);
 board(torso,polygon([[-.22,.07],[-.09,.08],[-.126,-.163],[-.25,-.192]]),0x435c77,0,0,.01);
 
 oval(torso,paper(0x536374),.096,.37,.081,.018,.024,.008);
 const scarf=board(torso,polygon([[-.17,.20],[.13,.21],[.14,.145],[-.15,.13],[-.32,.09],[-.44,.16],[-.23,.22]]),0xb58cae,0,0,.09);
 const feet=[-.11,.105].map(x=>{
  const shoe=group(player,x,.07,.047),boot=new T.Shape();
  boot.moveTo(-.065,.147);boot.lineTo(.057,.147);boot.quadraticCurveTo(.035,-.013,.099,-.026);
  boot.bezierCurveTo(.175,-.047,.163,-.084,.115,-.089);boot.lineTo(-.066,-.089);boot.closePath();
  board(shoe,boot,0x48586a);
  line(shoe,paper(0x343e57),[[-.06,-.081,.009],[.092,-.081,.009],[.13,-.075,.009]],.012);
  board(shoe,polygon([[-.078,.105],[.066,.106],[.064,.059],[-.077,.052]]),0x936274,0,0,.014);
  return shoe;
 });
 for(let i=0;i<5;i++)line(scarf,paper(0xe5b5a3),[[-.416+i*.015,.15-i*.011,.004],[-.461+i*.014,.112-i*.011,.004]],.005);
 const brimStitch=paper(0xdab688);
 line(hat,brimStitch,[[-.35,-.086,.012],[-.11,-.058,.012],[.209,-.049,.012],[.285,-.038,.012]],.005);
 for(let i=0;i<3;i++)mesh(torso,new T.CircleGeometry(.015,12),brimStitch,.038,.077-.078*i,.03);
 line(torso,paper(0x53627f),[[.09,.139,.091],[.147,.122,.092],[.203,.202,.093]],.041);
 oval(torso,paper(0xf2ddbe),.213,.213,.111,.039,.038,.012);

 const lantern=group(torso,.24,.06,.10);
 
 mesh(lantern,new T.TorusGeometry(.067,.012,5,24),paper(0x544f61),0,.187,0);
 board(lantern,polygon([[-.13,.134],[0,.198],[.13,.134]]),0xbb894d,0,0,.034);
 oval(lantern,paper(0xffedb1),0,.041,.065,.042,.07,.009);
 const bloom=paint(128,128,c=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#ffd375bd');g.addColorStop(1,'#ffd37500');c.fillStyle=g;c.fillRect(0,0,128,128)});
 mesh(lantern,new T.PlaneGeometry(.85,.85),new T.MeshBasicMaterial({map:bloom,transparent:true,depthWrite:false}),0,.041,.076).renderOrder=902;
 
 const frameColor=paper(0x6b5051);
 const lampFrame=new T.Shape();
 lampFrame.moveTo(-.115,.134);lampFrame.quadraticCurveTo(-.081,.07,-.084,-.055);lampFrame.lineTo(-.114,-.088);
 lampFrame.quadraticCurveTo(0,-.119,.114,-.088);lampFrame.lineTo(.084,-.055);lampFrame.quadraticCurveTo(.081,.07,.115,.134);lampFrame.closePath();
 board(lantern,lampFrame,0x6b5051);
 for(const y of [.136,-.061,-.083])line(lantern,brimStitch,[[-.106,y,.056],[0,y-.008,.056],[.106,y,.056]],.008);
 for(const side of [-1,1])line(lantern,frameColor,[[side*.08,.13,.068],[side*.062,.043,.068],[side*.078,-.056,.068]],.007);
 const flamePaper=new T.Shape();flamePaper.moveTo(0,-.03);flamePaper.bezierCurveTo(-.07,-.019,.01,.041,-.014,.11);flamePaper.bezierCurveTo(.021,.084,.063,-.009,0,-.03);
 board(lantern,flamePaper,0xfff4c3,0,0,.074);

 box(lantern,paper(0xf2c884).clone(),0,.043,.039,.142,.17,.02);
 const treasure=[];
 for(const [i,x] of [5.7,14.0,23.3,33.7,43.2].entries()){
  const y=terrain(x)+.73+(i===2?.37:0);
  const jewel=group(world,x,y,2.0);
  const rim=new T.Shape(),n=[5,6,4,7,8][i];
  for(let k=0;k<n;k++){
   const p=k*2*Math.PI/n,q=(k+1)*2*Math.PI/n;
   if(!k)rim.moveTo(0,.142);
   rim.quadraticCurveTo(.286*Math.sin((p+q)/2),.286*Math.cos((p+q)/2),.142*Math.sin(q),.142*Math.cos(q));
   board(jewel,leaf(.071,.173),[0xbc7191,0x579098,0xab81af,0xe39965,0x7188a4][i],0,0,.019).rotation.z=p;
  }
  board(jewel,rim,0xf4ddab);
  mesh(jewel,new T.TorusGeometry(.13,.009,5,32),brimStitch,0,0,.021);
  mesh(jewel,new T.CircleGeometry(.043,18),paper(0xfff9cb),0,0,.026);
  board(jewel,polygon([[0,.15],[.088,0],[0,-.15],[-.088,0]]),0xe6c0d6,0,0,.012);
  treasure.push({x,y,jewel,found:false,travel:null});
 }
 const count=document.querySelector('#counter');
 const cue=document.querySelector('#cue');
 let x=0,y=terrain(0),vy=0,direction=1,grounded=true,jumpLatch=false,finished=false,total=0;
 let audio=null,soundStep=0,approach=false,landTime=-99,lanternTug=0,scarfTug=0,lastMove=0,liftAt=-99;
 function unlockAudio(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  audio??=new Audio();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
 }
 function sound(freq,duration=.13,delay=0,type='sine'){
  if(!audio||audio.state==='suspended')return;
  const oscillator=audio.createOscillator(),gain=audio.createGain();
  const start=audio.currentTime+delay;
  oscillator.type=type;oscillator.frequency.value=freq;
  gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.048,start+.025);
  gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  oscillator.connect(gain);gain.connect(audio.destination);oscillator.start(start);oscillator.stop(start+duration+.008);
 }
 function collect(){
  liftAt=sim;
  const target=treasure.find(item=>!item.found&&Math.abs(item.x-x)<.97&&Math.abs(item.y-y-.48)<1);
  if(!target)return;
  target.found=true;target.travel=sim;
  total++;count.textContent=total+' / 5';
  for(const [i,f] of [522,659,784].entries())sound(f,.23,i*.079);
 }
 function restart(){
  x=0;y=terrain(x);vy=0;finished=false;grounded=true;jumpLatch=false;landTime=-99;scarfTug=0;lanternTug=0;liftAt=-99;
  direction=1;total=0;keys.clear();touch.clear();count.textContent='0 / 5';
  treasure.forEach(p=>{p.found=false;p.travel=null;p.jewel.visible=true;p.jewel.position.set(p.x,p.y,2);});
  sheet.close();
 }
 window.addEventListener('keydown',e=>{
  const key=e.key.toLowerCase();
  if(sheet.open||(key===' '&&e.target instanceof HTMLButtonElement))return;
  if(['arrowleft','arrowright','arrowup',' ','a','d','w','shift','e'].includes(key)){e.preventDefault();unlockAudio();}
  keys.add(key);if(key==='e'&&!e.repeat)collect();
 });
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 window.addEventListener('blur',()=>{keys.clear();touch.clear();});
 const mobile=document.querySelector('#mobile');
 for(const [key,label] of [['left','◀'],['right','▶'],['jump','跳'],['light','举灯']]){
  const b=document.createElement('button');b.textContent=label;mobile.append(b);
  b.onpointerdown=e=>{e.preventDefault();unlockAudio();b.setPointerCapture(e.pointerId);touch.add(key);if(key==='light')collect();};
  b.onpointerup=b.onpointercancel=()=>touch.delete(key);
 }
 const finish=()=>{
  finished=true;keys.clear();touch.clear();
  const card=panel('花庭点亮了');
  const p=document.createElement('p');p.textContent='五枚信物汇入灯中。花庭的长明灯，为夜归的人亮着。';
  const back=document.createElement('button');back.textContent='重玩';back.onclick=restart;
  card.append(p,back);showSheet(card);
  for(const [i,f] of [440,554,659,880].entries())sound(f,.38,i*.13);
 };
 updates.push((t,dt)=>{
  const left=keys.has('arrowleft')||keys.has('a')||touch.has('left');
  const right=keys.has('arrowright')||keys.has('d')||touch.has('right');
  const move=Number(right)-Number(left);
  const jump=keys.has(' ')||keys.has('w')||keys.has('arrowup')||touch.has('jump');
  const stride=keys.has('shift')?5.1:3.1;
  if(move){x=T.MathUtils.clamp(x+move*stride*dt,0,53.5);direction=Math.sign(move);}
  if(jump&&!jumpLatch&&grounded){vy=5.8;grounded=false;}
  jumpLatch=jump;
  if(!grounded){vy-=11.4*dt;y+=vy*dt;}
  const groundY=terrain(x);
  if(y<=groundY||grounded){
   if(!grounded){landTime=t;if(Math.abs(vy)>2)sound(128,.11,0,'triangle');}
   y=groundY;vy=0;grounded=true;
  }
  if(grounded&&move&&t-soundStep>.27&&audio){sound(99+random()*36,.08,0,'triangle');soundStep=t;}
  footShadow.position.set(x,groundY-.067,1.385);
  footShadow.scale.set(.32+.11*(y-groundY),.049,1);footShadow.material.opacity=.32/(1+(y-groundY)*3);
  footShadow.rotation.z=Math.atan((terrain(x+.05)-terrain(x-.05))*10);
  player.position.set(x,y-.059,2.53);player.scale.x=direction;
  const step=grounded?Math.sin(t*(stride*2.5))*move:0;
  const tuck=grounded?0:Math.max(.04,.22-Math.abs(vy)*.018);
  const landing=grounded?Math.max(0,1-(t-landTime)/.24)**2:0;
  feet.forEach((foot,i)=>{
   foot.position.y=.09+tuck*(i?.75:1)+Math.max(0,step*(i?1:-1))*.105;
   foot.position.x=(i?.105:-.11)+step*.13*(i?1:-1)+(i?-.09:.080)*tuck;
   foot.rotation.z=.14*step*(i?1:-1)+tuck*(i?1:-1);
  });
  torso.position.y=.41+Math.abs(step)*.024-.079*landing;
  torso.scale.y=grounded?1-.19*landing:1.025+vy*.008;
  lastMove=mix(lastMove,move,1-Math.exp(-dt*11));
  scarfTug=mix(scarfTug,-vy*.043+.17*lastMove,1-Math.exp(-dt*5));
  lanternTug=mix(lanternTug,-step*.21+vy*.037,1-Math.exp(-dt*6.5));
  cloak.rotation.z=.14*step+.086*Math.sin(t*3.3)-vy*.019;
  scarf.rotation.z=.12*Math.sin(t*4.5-.9)+scarfTug;
  const lift=Math.sin(Math.PI*Math.min(1,Math.max(0,(t-liftAt)/.68)));
  lantern.position.y=.06+lift*.33;
  lantern.rotation.z=lanternTug+.065*Math.sin(t*3.7-.37)-lift*.12;
  hat.rotation.z=.06*step+.02*vy;
  hanging.forEach(({stem,linkedLeaves},i)=>{
   stem.rotation.z=.09*Math.sin(t*1.48+i*.47)+.046*Math.sin(t*2.17);
   linkedLeaves.rotation.z=.13*Math.sin(t*1.82+i*.45+.85);
  });
  pollen.position.set(.19*Math.sin(t*.7),.28*Math.sin(t*.59),0);
  ripples.forEach(({strip,x},i)=>{strip.position.x=x+.29*Math.sin(t*.53+i);strip.scale.y=.014+.007*Math.cos(t*1.67+i);});
  treasure.forEach((item,i)=>{
   item.jewel.rotation.z=t*.31+i;
   if(item.travel===null)item.jewel.position.y=item.y+.074*Math.sin(t*2+i);
   else{
    const f=Math.min(1,(t-item.travel)*2);
    item.jewel.position.set(mix(item.x,x+.22*direction,f),mix(item.y,y+.53+lift*.25,f)+Math.sin(f*Math.PI)*.40,2.64);
    item.jewel.visible=f<1;
   }
  });
  approach=treasure.some(i=>!i.found&&Math.abs(x-i.x)<.96);
  cue.textContent=approach?'E · 举灯':x>47&&total<5?'还有 '+(5-total)+' 枚信物':'';
  if(x>49.1&&Math.abs(x-49.7)<.70&&total===5&&!finished)finish();
  if(finished){
   viewport.style.background='linear-gradient(181deg,#ead5dd 0%,#eee0be 38%,#ccd9c6 100%)';
   lantern.children.at(-1).material.color.set(0xfff5ba);
  }else{
   viewport.style.background='linear-gradient(181deg,#e5dfeb 0%,#d7e5dc 28%,#bfdad1 100%)';
   lantern.children.at(-1).material.color.set(0xf2c884);
  }
  gardenLights.forEach((wick,i)=>{
   wick.material.color.set(finished?(i===1?0xfff6bf:0xfbe6a6):0xd3bca2);
   wick.scale.setScalar(finished?1.2+.09*Math.cos(t*3.6+i):1);
  });
  const follow=Math.max(1.8,x+1.7);
  depths.forEach(({backdrop,speed})=>{backdrop.position.x=(follow-1.8)*(1-speed);});
  const span=3.08;Object.assign(camera,{left:-span*aspect,right:span*aspect,top:span,bottom:-span});
  camera.position.set(follow,2.27,12);camera.lookAt(follow,2.27,0);camera.updateProjectionMatrix();
 });
 button('重玩',restart);
}



flowerGame();
requestAnimationFrame(animate);
