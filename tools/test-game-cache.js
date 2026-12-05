'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const worker=fs.readFileSync('source/games/sw.js','utf8');
const host='https://otter-garden.cn',stores=new Map(),events={},requests=[];let offline=false;
const key=req=>new URL(typeof req==='string'?req:req.url,host).href;
const caches={
 keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name),
 open:async name=>{
  if(!stores.has(name))stores.set(name,new Map());const items=stores.get(name);
  return {match:async req=>items.get(key(req))?.clone(),put:async(req,response)=>items.set(key(req),response.clone())};
 }
};
const fetch=async req=>{requests.push(key(req));if(offline)throw Error('offline');return new Response(key(req));};
const self={location:{origin:host},addEventListener:(name,fn)=>events[name]=fn,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
vm.runInNewContext(worker,{self,caches,fetch,URL,Response});
async function life(name){let job;events[name]({waitUntil:p=>job=p});await job;}
async function request(path,mode='cors'){let answer;events.fetch({request:{url:host+path,method:'GET',mode},respondWith:p=>answer=p});return answer;}
(async()=>{
 await life('install');const cold=requests.length;assert(cold>20);
 await life('install');assert.equal(requests.length,cold); // first-visit bootstrap resources are reused too
 const files=JSON.parse(worker.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
 offline=true;
 for(const path of ['/games/','/games/100b/','/games/?gift=test','/games/100b/index.html'])assert((await request(path,'navigate')).ok);
 for(const path of files.filter(p=>p.includes('/assets/')))assert((await request(path)).ok);
 assert.equal(requests.length,cold);assert.equal(await request('/about/','navigate'),undefined);
 stores.set('otter-games-old',new Map());stores.set('unrelated-app',new Map());
 await life('activate');assert(!stores.has('otter-games-old'));assert(stores.has('unrelated-app'));assert(stores.size>=2);
 // Blog retirement must neither unregister the game worker nor delete game files.
 const registrations=[{scope:host+'/',unregister:()=>{registrations[0].removed=true;}},{scope:host+'/games/',unregister:()=>{registrations[1].removed=true;}}];
 let retire;vm.runInNewContext(fs.readFileSync('source/js/retire-service-worker.js','utf8'),{
  navigator:{serviceWorker:{getRegistrations:async()=>registrations}},window:{location:{origin:host},caches,addEventListener:(name,fn)=>retire=fn},caches,console
 });
 await retire();assert(registrations[0].removed);assert(!registrations[1].removed);
 assert([...stores.keys()].some(s=>s.startsWith('otter-games-')));
 console.log('Offline cache passed: full install, no repeat fetches, both entries/query links offline, locales/fonts, scoped updates, homepage retention.');
})().catch(e=>{console.error(e);process.exitCode=1;});
