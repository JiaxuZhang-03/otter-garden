'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('source/games/assets/boot.js','utf8');
async function exercise(failure){
  const history=[],executed=[],requests=[],errors=[];
  let removed=false,initializing=false;
  const nodes={
    'game-loading':{remove(){assert.equal(initializing,false);removed=true;}},
    'game-loading-progress':{set value(n){history.push(n);}},
    'game-loading-percent':{},'game-loading-message':{},'game-loading-retry':{hidden:true},
    'game-resources':{textContent:JSON.stringify([{src:'game',bytes:8},{src:'mods',bytes:2}])}
  };
  const window={};
  const blobs=new Map();let id=0;
  const document={getElementById:id=>nodes[id],documentElement:{classList:{contains:()=>true}},
    createElement:()=>({remove(){}}),head:{appendChild(script){
      const which=++id;executed.push(which);
      if(failure==='script'){script.onerror();return;}
      if(which===1){window.__bcardsReady=Promise.resolve().then(()=>{window.__bcards={};});}
      else{initializing=true;window.__bcardsModsReady=new Promise((resolve,reject)=>setImmediate(()=>{
        assert.equal(removed,false);initializing=false;
        failure==='init'?reject(Error('controls failed')):resolve();
      }));}
      script.onload();
    }}}
  const context={window,document,Blob,AbortController,console:{error:e=>errors.push(e)},
    URL:{createObjectURL:b=>{const key='blob:'+blobs.size;blobs.set(key,b);return key;},revokeObjectURL:()=>{}},
    requestAnimationFrame:cb=>setImmediate(cb),
    fetch:async(src,{signal})=>{requests.push(src);let i=0;return {ok:failure!=='http',status:503,
      body:{getReader:()=>({read:async()=>{
        if(failure==='stream')throw Error('connection interrupted');
        if(signal.aborted)throw Error('aborted');
        return i++<2?{done:false,value:new Uint8Array(src==='game'?4:1)}:{done:true};
      }})}};}
  };
  await vm.runInNewContext(source,context);
  assert.deepEqual(requests,['game','mods']);
  if(!failure){
    assert.equal(removed,true);assert.deepEqual(executed,[1,2]);assert.equal(history.at(-1),100);
    assert(history.some(n=>n>0&&n<90));assert(history.includes(95));assert.equal(errors.length,0);
  }else{
    assert.equal(removed,false);assert.equal(nodes['game-loading-retry'].hidden,false);
    assert(!history.includes(100));assert.match(nodes['game-loading-message'].textContent,/加载失败/);
  }
}
(async()=>{for(const failure of [null,'http','stream','script','init'])await exercise(failure);
 console.log('Loading passed: streamed bytes, script ordering, initialization wait, HTTP/stream/script/init failures.');
})().catch(e=>{console.error(e);process.exitCode=1;});
