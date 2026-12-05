'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('source/games/assets/boot.js','utf8');
async function exercise(failure,mode='cold'){
 const history=[],messages=[],executed=[],requests=[],errors=[],entries=new Map(),scripts=[];let removed=false,initializing=false,id=0;
 const version=source.match(/const cacheName = '([^']+)'/)[1];
 const oldVersion='otter-games-previous';
 let readyVersion=mode.startsWith('update')?oldVersion:['warm','update-warm'].includes(mode)?version:null;
 const resources=[{src:'game',bytes:8},{src:'reference',bytes:4},{src:'mods',bytes:2}];
 if(['warm','update-warm'].includes(mode))for(const r of resources)entries.set(r.src,new Response(new Uint8Array(r.bytes)));
 const nodes={
  'game-loading':{remove(){assert.equal(initializing,false);removed=true;}},
  'game-loading-progress':{set value(n){history.push(n);}},'game-loading-percent':{},
  'game-loading-message':{set textContent(s){messages.push(s);},get textContent(){return messages.at(-1);}},
  'game-loading-retry':{hidden:true},'game-resources':{textContent:JSON.stringify(resources)},'gameCacheStatus':{}
 };
 const listeners={};let registrations=0,inspections=0;
 const window={addEventListener(name,fn){listeners[name]=fn;}};
 const document={getElementById:id=>nodes[id],createElement:()=>({remove(){}}),head:{appendChild(script){
  scripts.push(script.src);const which=++id;executed.push(which);if(failure==='script'){script.onerror();return;}
  if(which===1)window.__bcardsReady=Promise.resolve().then(()=>{window.__bcards={};});
  if(which===3){initializing=true;window.__bcardsModsReady=new Promise((resolve,reject)=>setImmediate(()=>{
   assert.equal(removed,false);initializing=false;failure==='init'?reject(Error('controls failed')):resolve();
  }));}
  script.onload();
 }}};
 const cache={match:async key=>{if(mode==='read-denied')throw Error('cache read failed');return entries.get(key)?.clone();},put:async(key,value)=>{if(mode==='write-denied')throw Error('quota exceeded');entries.set(key,value.clone());}};
 const context={window,document,Blob,Response,AbortController,console:{error:e=>errors.push(e)},
  localStorage:{getItem:()=>readyVersion,setItem:(key,v)=>{readyVersion=v;}},
  caches:{keys:async()=>['legacy-update','warm'].includes(mode)?[oldVersion]:[],open:async()=>{if(mode==='denied')throw Error('storage unavailable');return cache;}},
  navigator:{serviceWorker:{controller:{},addEventListener(){},register:async()=>{
   registrations++;if(mode==='registration-failed'&&registrations===1)throw Error('first install failed');
   return {active:{postMessage(){inspections++;}},addEventListener(){}};
  }}},
  URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:()=>{}},requestAnimationFrame:cb=>setImmediate(cb),setTimeout:()=>{},
  fetch:async(src,{signal})=>{requests.push(src);let i=0;const resource=resources.find(r=>r.src===src);return {ok:failure!=='http',status:503,
   body:{getReader:()=>({read:async()=>{
    if(failure==='stream')throw Error('connection interrupted');if(signal.aborted)throw Error('aborted');
    return i++<2?{done:false,value:new Uint8Array(resource.bytes/2)}:{done:true};
   }})}};}
 };
 await vm.runInNewContext(source,context);
 if(mode==='registration-failed'){
  assert.equal(registrations,1);assert.equal(inspections,0);
  await listeners.online();assert.equal(registrations,2);assert.equal(inspections,1);
 }
 assert.deepEqual(requests,['warm','update-warm'].includes(mode)?[]:['game','reference','mods']);
 if(!failure){
  assert.equal(removed,true);assert.deepEqual(executed,[1,2,3]);assert.equal(history.at(-1),100);assert(history.includes(95));assert.equal(errors.length,0);assert.equal(readyVersion,version);
  assert.equal(messages.some(s=>s.startsWith('正在加载更新资源包')),mode.startsWith('update')||mode==='legacy-update');
  assert.deepEqual(scripts,['blob:test','blob:test','blob:test']);
  if(!['denied','write-denied'].includes(mode))assert.equal(entries.size,3);
  if(['warm','update-warm'].includes(mode))assert(!messages.some(s=>s.startsWith('下载')));
 }else{assert.equal(removed,false);assert.equal(nodes['game-loading-retry'].hidden,false);assert(!history.includes(100));assert.notEqual(readyVersion,version);assert.match(messages.at(-1),/加载失败/);}
}
(async()=>{for(const failure of [null,'http','stream','script','init'])await exercise(failure);await exercise('stream','update-cold');await exercise('init','update-warm');for(const mode of ['warm','denied','read-denied','write-denied','registration-failed','update-cold','update-warm','legacy-update'])await exercise(null,mode);
 console.log('Loading passed: cold/warm cache, no repeat downloads, unavailable storage fallback, ordered initialization, failure/retry.');
})().catch(e=>{console.error(e);process.exitCode=1;});
