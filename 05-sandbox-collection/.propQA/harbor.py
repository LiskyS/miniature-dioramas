from pathlib import Path
p=Path('点阵蓝花楹/scene.js')
s=p.read_text()
def sub(a,b,t):
 global s
 i=s.index(a);j=s.index(b,i);s=s[:i]+t+s[j:]
sub(' stick(obj,metal,[0,0,0],[0,height,0]', ' const light=new T.PointLight','''
 const turn=(prof,mat,n=32)=>mesh(obj,new T.LatheGeometry(prof.map(v=>new T.Vector2(...v)),n),mat);
 turn([[.133,0],[.133,.048],[.105,.065],[.105,.097],[.087,.123],[.069,.38],[.082,.406],[.082,.43],[.05,.48],[.029,height-.32],[.061,height-.30],[.05,height-.26],[.118,height-.21],[.118,height-.19]],metal);
 turn([[.098,height-.193],[.154,height+.105]],warm,8);
 turn([[.16,height+.09],[.193,height+.105],[.193,height+.13],[.139,height+.152],[.078,height+.213],[.045,height+.224],[.04,height+.268],[.013,height+.30],[0,height+.325]],metal,8);
 for(let j=0;j<8;j++){
  const x=Math.sin(j*Math.PI/4),z=Math.cos(j*Math.PI/4);
  stick(obj,metal,[x*.1,height-.19,z*.1],[x*.155,height+.1,z*.155],.009);
 }
''')
sub(' for(const a of [-.69,.69])',' return p;','''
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
''')
sub('  const mat=material(i%2?0xe1e8e4','  boats.push','''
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
''')
s=s.replace('2.37,.024,7.42','1.86,.024,7.42').replace('1.02,.039,6.97','.78,.02,6.97').replace('1.02,.023,6.97','.78,.023,6.97')
p.write_text(s)
