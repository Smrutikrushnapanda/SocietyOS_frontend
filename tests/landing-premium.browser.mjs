import assert from 'node:assert/strict';
const base=process.env.SOCIETYOS_TEST_FRONTEND_URL || 'http://localhost:3109';
const debug=process.env.SOCIETYOS_TEST_CHROME_URL || 'http://127.0.0.1:9239';
const target=await fetch(debug+'/json/new?about:blank',{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const pending=new Map(),exceptions=[],errors=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p?.reject(Error(m.error.message)):p?.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.text+' '+(m.params.exceptionDetails.exception?.description||''));else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.value??a.description).join(' '));});
function cmd(method,params={}){return new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function ev(expression){const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;}
async function until(expression){for(let i=0;i<50;i++){if(await ev(expression))return;await wait(200);}throw Error('Timeout: '+expression);}
try{
 await cmd('Runtime.enable');await cmd('Page.enable');await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await cmd('Page.navigate',{url:base});
 await until('!!document.querySelector("[data-landing] h1")');await wait(1200);
 for(const width of [360,768,1280,1920]){
  await cmd('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  await wait(250);
  const state=await ev('({width:innerWidth,scroll:document.documentElement.scrollWidth,sections:document.querySelectorAll("[data-landing] section").length,broken:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.getAttribute("src"))})');
  assert.ok(state.scroll<=width+1,JSON.stringify(state));assert.equal(state.sections,8);assert.equal(state.broken.length,0,JSON.stringify(state));
  console.log('Viewport',width,'OK',JSON.stringify(state));
 }
 await ev('document.querySelectorAll("#faq button")[1].click()');await until('document.querySelectorAll("#faq button")[1].getAttribute("aria-expanded")==="true"');
 await ev('Array.from(document.querySelectorAll("#mobile-app button")).find(b=>b.textContent.trim()==="guard").click()');await until('document.querySelector("#mobile-app").textContent.includes("Scan Visitor QR Code")');
 await ev('document.querySelector("#contact form").requestSubmit()');await until('document.querySelector("#contact-name").getAttribute("aria-invalid")==="true"');
 await ev('Array.from(document.querySelectorAll("#security button")).find(b=>/approve|allow/i.test(b.textContent)).click()');await until('document.querySelector("#security [role=status]").textContent.includes("OPENED")');
 assert.equal(exceptions.length,0,exceptions.join('\n'));console.log('FAQ, phone role switch, contact validation, gate approval: passed');console.log('Console errors:',JSON.stringify(errors));
}finally{ws.close();await fetch(debug+'/json/close/'+target.id).catch(()=>{});}
