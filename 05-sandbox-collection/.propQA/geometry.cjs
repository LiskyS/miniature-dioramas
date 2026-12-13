const fs=require('fs')
for(let n of fs.readdirSync('.').filter(n=>fs.existsSync(n+'/preview.jpg')&&fs.existsSync(n+'/scene.js'))){
const THREE={...require('../'+n+'/vendor/three.min.js')}
let stub=new Proxy(function(){return stub},{get:(t,k)=>k===Symbol.toPrimitive?()=>1:k==='clientWidth'?1440:k==='clientHeight'?960:k==='hidden'?false:stub,construct:()=>stub})
THREE.WebGLRenderer=stub;global.Path2D=stub
try{
new Function('THREE','document','window','devicePixelRatio','requestAnimationFrame','navigator',fs.readFileSync(n+'/scene.js','utf8')+`
scene.updateMatrixWorld(true);let count=0,bad=0;scene.traverse(o=>{if(o.geometry){count++;if(!o.matrixWorld.elements.every(Number.isFinite)||!o.geometry.attributes.position.array.every(Number.isFinite)||o.instanceMatrix&&!o.instanceMatrix.array.every(Number.isFinite))bad++}});console.log('${n}',count,bad)`)(THREE,stub,stub,1,stub,stub)
}catch(e){console.log(n,e.stack.split('\n').slice(0,2))}
}

