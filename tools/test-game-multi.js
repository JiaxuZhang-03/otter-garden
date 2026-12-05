'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('source/games/assets/game.js','utf8');
function definition(name){const start=source.indexOf(`function ${name}(`);assert(start>=0);return source.slice(start,source.indexOf('\n}',start)+2);}
function fixture(){
 const context=vm.createContext({});
 vm.runInContext(`
 const noop=()=>{};
 const save={currentPack:'youth:3',packs:{'youth:3':2,'base:1':3},keys:['old'],draws:0,level:{lv:1},drama:{queue:[]}};
 let opening=false,batchOpening=false,swapping=false,grip=null,chestBusy=false,screen='home';
 const dialog={open:false},levelDialog={hidden:true};let pending=null,revealQueue=[],revealTotal=1;
 let __batchTimer=0,__singlePackTimer=0,__singlePackPerson=null,exp=0,writes=0,drawn=0,resultSource='home',viewed=null;
 const rendered=[],events=[],timers=new Map();let timerId=0;
 const drawList=[['old','new1','new2'],['new3','new1','new4']];
 const personKey=p=>p.key,loadPerson=key=>({key,tier:1}),applyWish=p=>p;
 const drawFromPack=()=>({person:loadPerson(drawList[drawn][0]),queue:[]});
 const drawPackRest=()=>drawList[drawn++].slice(1).map(key=>({key,queue:[]}));
 const collectCard=p=>{if(!save.keys.includes(p.key))save.keys.push(p.key);};
 const packCards=k=>Number(k.split(':')[1]),packPityProgress=()=>({lv:1}),advancePackPity=noop;
 const trophyDay=noop,trophyOnPack=noop,pityAfterPack=noop,addCharge=tiers=>{exp+=tiers.length;save.level.lv=1+Math.floor(exp/5);};
 const storeSave=()=>writes++,counters=noop,ownedPacks=()=>Object.keys(save.packs),syncCurrentPack=noop;
 const endCeremony=noop,renderCardStack=noop,checkTrophies=noop,trophyReady=false,playCharge=noop;
 const pouch={setAttribute:noop,removeAttribute:noop,getBoundingClientRect:()=>({})};
 const stage={classList:{add:noop,remove:noop}},pack3d={},performance={now:()=>0},wakePack=noop,motion={matches:false};
 const setTear=noop,renderPerson=(p,src,animate)=>{rendered.push([p,src,animate]);viewed=p;screen='result';},burstFx=noop,sfx=noop;
 const prepareNext=skipped=>{screen='home';window.dispatchEvent(new CustomEvent('game:reveal-end',{detail:{skipped}}));};
 const window={setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},dispatchEvent:event=>events.push(event)};
 const clearTimeout=id=>timers.delete(id),setTimeout=window.setTimeout;
 const CustomEvent=function(type,options){this.type=type;this.detail=options.detail;};
 ${['batchOpenPacks','skipRevealNow'].map(definition).join('\n')}
 `,context);
 return {run:code=>vm.runInContext(code,context),data:code=>JSON.parse(vm.runInContext('JSON.stringify('+code+')',context))};
}
let f=fixture();f.run("var result=batchOpenPacks('youth:3',10,{animate:true})");
assert.equal(f.run('result.openedPacks'),2);assert.equal(f.run('save.draws'),2);
assert.equal(f.run("save.packs['youth:3']"),undefined);assert.equal(f.run("save.packs['base:1']"),3);
assert.equal(f.run('exp'),6);assert.equal(f.run('writes'),1);assert.equal(f.run('revealTotal'),6);
assert.deepEqual(f.data('result.cards.map(personKey)'),['old','new1','new2','new3','new1','new4']);
assert.deepEqual(f.data('result.newKeys'),['new1','new2','new3','new4']);
assert.equal(f.run("batchOpenPacks('base:1',1)"),null);
assert.equal(f.run('skipRevealNow()'),true);assert.equal(f.run('opening'),false);
assert.equal(f.run('timers.size'),0);assert.equal(f.run('events.at(-1).detail.skipped'),true);
assert.equal(f.run('save.keys.length'),5);assert.equal(f.run('revealQueue.length'),0);
f=fixture();f.run("var result=batchOpenPacks('youth:3',1);timers.get(__batchTimer)()");
assert.equal(f.run('rendered[0][1]'),'home');assert.equal(f.run('rendered[0][2]'),true);
f=fixture();f.run("pending=loadPerson('pending');save.pending={pack:'youth:3',rest:[{key:'reserved1'},{key:'reserved2'}]};var result=batchOpenPacks('youth:3',1)");
assert.deepEqual(f.data('result.cards.map(personKey)'),['pending','reserved1','reserved2']);assert.equal(f.run('drawn'),0);
for(const change of ['opening=true','batchOpening=true','swapping=true','grip={}','chestBusy=true','dialog.open=true',"screen='binder'"]){
 f=fixture();f.run(change);assert.equal(f.run("batchOpenPacks('youth:3',1)"),null);assert.equal(f.run('save.draws'),0);
}
for(const count of [0,-1,'bad']){f=fixture();assert.equal(f.run(`batchOpenPacks('youth:3',${JSON.stringify(count)})`),null);}
f=fixture();assert.equal(f.run("batchOpenPacks('past:1',1)"),null);
// A single-card skip must reveal the same already-collected card, not consume another pack.
f=fixture();f.run("opening=true;__singlePackPerson=loadPerson('single');__singlePackTimer=window.setTimeout(()=>{});skipRevealNow()");
assert.equal(f.run('rendered[0][0].key'),'single');assert.equal(f.run('rendered[0][2]'),false);assert.equal(f.run('save.draws'),0);assert.equal(f.run('timers.size'),0);
// Pack framebuffer uses the phone's physical pixel density, independently of particle quality.
const c={clientWidth:400,clientHeight:500,width:1,height:1};
vm.runInNewContext(definition('sizePack3d')+';sizePack3d();',{pack3d:{ok:true,canvas:c},devicePixelRatio:3});
assert.equal(c.width,1200);assert.equal(c.height,1500);
console.log('Reference opening passed: inventory, duplicates, pending cards, one save, immediate skip, single-card skip, busy states, full-density pack.');
