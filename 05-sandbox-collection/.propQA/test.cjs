const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url')
async function run(name){
 const host='http://127.0.0.1:9467/json/'
 const tab=await (await fetch(host+'new?about:blank',{method:'PUT'})).json()
 const ws=new WebSocket(tab.webSocketDebuggerUrl)
 await new Promise(r=>ws.onopen=r)
 let i=0,pending={}
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')console.log(m.params.exceptionDetails.exception?.description);if(m.method==='Log.entryAdded'&&m.params.entry.level==='error')console.log(m.params.entry.text);if(m.id)pending[m.id](m.result)}
 const call=(method,params={})=>new Promise(r=>{pending[++i]=r;ws.send(JSON.stringify({id:i,method,params}))})
 await call('Runtime.enable');await call('Log.enable');await call('Page.enable')
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})
 await call('Page.navigate',{url:pathToFileURL(path.resolve(name,'index.html')).href})
 await new Promise(r=>setTimeout(r,3000))
 const shot=await call('Page.captureScreenshot',{format:'jpeg',quality:93})
 fs.writeFileSync('.propQA/'+name+'.jpg',Buffer.from(shot.data,'base64'))
 console.log(name);ws.close();await fetch(host+'close/'+tab.id)
}
;(async()=>{for(const n of process.argv.slice(2))await run(n)})()
