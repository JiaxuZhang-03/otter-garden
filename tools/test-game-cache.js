'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('source/games/sw.js','utf8');
const version=source.match(/const CACHE = 'otter-games-([^']+)'/)[1];
const host='https://otter-garden.cn',stores=new Map(),requests=[],windows=[];
let offline=false,failPath='',deployment=version;
const key=req=>new URL(typeof req==='string'?req:req.url,host).href;
const caches={
 keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name),
 open:async name=>{
  if(!stores.has(name))stores.set(name,new Map());const items=stores.get(name);
  return {match:async req=>items.get(key(req))?.clone(),put:async(req,response)=>items.set(key(req),response.clone())};
 }
};
const fetch=async req=>{
 const url=new URL(key(req));requests.push(url.href);
 if(offline||url.pathname===failPath)throw Error('network unavailable');
 const body=url.pathname.endsWith('/')?`<script src="/games/assets/boot.js?v=${deployment}"></script>`:url.href;
 return new Response(body);
};
function worker(release){
 const events={},script=source.replaceAll(version,release);let skipped=false;
 const self={location:{origin:host},addEventListener:(name,fn)=>events[name]=fn,skipWaiting:async()=>{skipped=true;},clients:{
  matchAll:async options=>windows.filter(w=>options.includeUncontrolled||w.controlled===release),
  claim:async()=>windows.filter(w=>new URL(w.url).pathname.startsWith('/games/')).forEach(w=>{w.controlled=release;})
 }};
 vm.runInNewContext(script,{self,caches,fetch,URL,Response});
 async function life(name){let job;events[name]({waitUntil:p=>job=p});await job;}
 return {life,skipped:()=>skipped,
  async status(){const messages=[];let job;events.message({data:{type:'GET_GAME_CACHE_STATUS'},source:{postMessage:m=>messages.push(m)},waitUntil:p=>job=p});await job;return messages[0];},
  async request(path,mode='cors'){
   let answer;const jobs=[];events.fetch({request:{url:host+path,method:'GET',mode},respondWith:p=>answer=p,waitUntil:p=>jobs.push(p)});
   const response=await answer;await Promise.all(jobs);return response;
  }
 };
}
(async()=>{
 const oldVersion='previous-release',oldName='otter-games-'+oldVersion;
 deployment=oldVersion;const old=worker(oldVersion);
 // Bootstrap may have cached a script already; installation must reuse it.
 const oldGame='/games/assets/game.js?v='+oldVersion;
 await (await caches.open(oldName)).put(oldGame,new Response('original game bytes'));
 await old.life('install');assert(old.skipped());assert(!requests.includes(host+oldGame));
 const legacyLocale='/games/assets/languages/ja.js?v=older-language-version';
 await (await caches.open(oldName)).put(legacyLocale,new Response('legacy locale bytes'));
 const cold=requests.length;assert(cold>20);
 await old.life('install');assert.equal(requests.length,cold);
 const files=JSON.parse(source.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
 offline=true;
 for(const path of ['/games/','/games/100b/','/games/?gift=test','/games/100b/index.html'])assert((await old.request(path,'navigate')).ok);
 for(const path of files.filter(p=>p.includes('/assets/')))assert((await old.request(path.replaceAll(version,oldVersion))).ok);
 assert.equal(requests.length,cold);assert.equal(await old.request('/about/','navigate'),undefined);
 // Upgrade with an old page still open: activation must retain every old lazy asset.
 windows.push({url:host+'/games/',controlled:oldVersion,messages:[],postMessage(m){this.messages.push(m);}});
 offline=false;deployment=version;const current=worker(version);await current.life('install');await current.life('activate');
 assert(stores.has(oldName));assert.equal(windows[0].messages.at(-1).cache,'otter-games-'+version);
 offline=true;
 assert.equal(await (await current.request(oldGame)).text(),'original game bytes');
 const oldLocale='/games/assets/languages/ja.js?v='+oldVersion;
 assert.equal(await (await current.request(oldLocale)).text(),host+oldLocale);
 assert.equal(await (await current.request(legacyLocale)).text(),'legacy locale bytes');
 assert.match(await (await current.request('/games/?gift=kept','navigate')).text(),new RegExp(version));
 // Incomplete offline resources must be reported as incomplete and repaired on reconnect.
 const name='otter-games-'+version,font='/games/assets/fonts/archive-750.woff';
 stores.get(name).delete(host+font);
 assert.equal((await current.status()).complete,false);
 offline=false;assert.equal((await current.status()).complete,true);assert(stores.get(name).has(host+font));
 // A failed or mixed-deployment update cannot replace the active version.
 const interrupted=worker('interrupted-release');deployment='interrupted-release';failPath='/games/assets/fonts/archive-750.woff';
 await assert.rejects(interrupted.life('install'));assert.equal(interrupted.skipped(),false);assert(stores.has(name));failPath='';
 await interrupted.life('install');assert(interrupted.skipped());
 deployment=version;const mismatch=worker('not-yet-published');
 await assert.rejects(mismatch.life('install'),/version is not ready/);assert.equal(mismatch.skipped(),false);
 // Only after all game tabs close may old caches be reclaimed. Blog data is untouched.
 stores.set('unrelated-app',new Map());windows.length=0;
 await current.request('/games/','navigate');assert(!stores.has(oldName));assert(stores.has(name));assert(stores.has('unrelated-app'));
 assert(stores.has('otter-games-interrupted-release')); // a newer installation is not an old cache
 const registrations=[{scope:host+'/',unregister:()=>{registrations[0].removed=true;}},{scope:host+'/games/',unregister:()=>{registrations[1].removed=true;}}];
 let retire;vm.runInNewContext(fs.readFileSync('source/js/retire-service-worker.js','utf8'),{
  navigator:{serviceWorker:{getRegistrations:async()=>registrations}},window:{location:{origin:host},caches,addEventListener:(name,fn)=>retire=fn},caches,console
 });
 await retire();assert(registrations[0].removed);assert(!registrations[1].removed);assert(stores.has(name));
 console.log('Cache passed: full offline startup, live-tab upgrades, exact old resources, interrupted/mixed updates, reconnect repair, safe cleanup and homepage retention.');
})().catch(e=>{console.error(e);process.exitCode=1;});
