from pathlib import Path
for d in ['粉绒羽毛树','粒子圣诞树']:
 p=Path(d)/'scene.js';s=p.read_text();i=s.index('  const shape=new T.Shape();',s.index(' function star('));j=s.index(' const topper=',i)
 s=s[:i]+'''  const holder=group(parent,x,y,z),xyz=[],colors=[];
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
''' +s[j:]
 s=s.replace('topper.rotation.y=t*.40','topper.rotation.y=.45*Math.sin(t*.64)').replace('depth:.026,bevelEnabled:false','depth:.017,bevelEnabled:true,bevelSegments:4,bevelThickness:.009,bevelSize:.005')
 s=s.replace('line(tree,ribbonMat,points,strand===0?.011:.006,180);','''line(tree,ribbonMat,points,strand===0?.011:.006,180);
  if(strand===0){
   const beads=new T.InstancedMesh(new T.IcosahedronGeometry(.023,1),new T.MeshStandardMaterial({color:0xffdeae,roughness:.25,metalness:.22,emissive:0xde7638,emissiveIntensity:.54}),55);
   for(let i=0;i<55;i++)beads.setMatrixAt(i,new T.Matrix4().makeTranslation(...points[i*3]));
   tree.add(beads);
  }''')
 p.write_text(s)
