'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('source/games/assets/game.js','utf8');
function definition(name){const start=source.indexOf(`function ${name}(`);assert(start>=0);return source.slice(start,source.indexOf('\n}',start)+2);}
function fixture(){
 const context=vm.createContext({});
 vm.runInContext(`
 const noop=()=>{};
 const save={currentPack:'youth:3',packs:{'youth:3':2,'base:1':3},keys:['old'],draws:0,level:{lv:1},drama:{queue:[]}};
 let multiOpen=null,opening=false,batchOpening=false,swapping=false,grip=null,progress=0,chestBusy=false,screen='home';
 const dialog={open:false},levelDialog={hidden:true};let pending=null,revealQueue=[],revealTotal=1,batchPacksLeft=0;
 let exp=0,writes=0,tears=0,drawn=0,resultSource='home';const rendered=[],events=[],timers=[];
 const drawList=[['old','new1','new2'],['new3','new1','new4']];
 const personKey=p=>p.key,loadPerson=key=>({key,tier:1}),applyWish=p=>p;
 const createPending=()=>{if(pending)return;const keys=drawList[drawn++];pending=loadPerson(keys[0]);save.pending={pack:save.currentPack,queue:[],rest:keys.slice(1).map(key=>({key,queue:[]}))};};
 const collectCard=p=>{if(!save.keys.includes(p.key))save.keys.push(p.key);};
 const packCards=k=>Number(k.split(':')[1]),packPityProgress=()=>({lv:1}),advancePackPity=noop;
 const trophyDay=noop,trophyOnPack=noop,pityAfterPack=noop,gainExp=()=>{exp++;save.level.lv=1+Math.floor(exp/5);},addCharge=()=>{throw Error('must defer batch charge UI');};
 const storeSave=()=>writes++,counters=noop,ownedPacks=()=>Object.keys(save.packs);
 const syncCurrentPack=noop,dismissGuide=noop,cancelTearFrame=noop,animateTear=()=>tears++;
 const endCeremony=noop,renderCardStack=noop,hasPack=()=>save.packs[save.currentPack]>0;
 const pouch={setAttribute:noop,removeAttribute:noop,getBoundingClientRect:()=>({})};
 const stage={classList:{add:noop,remove:noop}},pack3d={},performance={now:()=>0},wakePack=noop,motion={matches:false};
 const setTear=n=>progress=n,renderPerson=(...args)=>rendered.push(args),burstFx=noop,sfx=noop;
 const window={setTimeout:fn=>timers.push(fn),dispatchEvent:event=>events.push(event)};
 const CustomEvent=function(type,options){this.type=type;this.detail=options.detail;},Event=function(type){this.type=type;};
 ${['startMultiOpen','collectMultiPacks','collectPendingPack','finishMultiOpen','finishPack'].map(definition).join('\n')}
 `,context);
 return {run:code=>vm.runInContext(code,context),data:code=>JSON.parse(vm.runInContext('JSON.stringify('+code+')',context))};
}
let f=fixture();
assert.equal(f.run("startMultiOpen('youth:3',10)"),true); // capped to actual inventory
assert.equal(f.run('multiOpen.count'),2);assert.equal(f.run('tears'),1);
assert.equal(f.run("startMultiOpen('youth:3',1)"),false); // repeated click cannot consume again
f.run('progress=1;finishPack()');
assert.equal(f.run('save.draws'),2);assert.equal(f.run("save.packs['youth:3']"),undefined);assert.equal(f.run("save.packs['base:1']"),3);
assert.equal(f.run('exp'),6);assert.equal(f.run('revealTotal'),6);
assert.deepEqual(f.data('multiOpen.cards.map(personKey)'),['old','new1','new2','new3','new1','new4']);
assert.deepEqual(f.data('multiOpen.newKeys'),['new1','new2','new3','new4']);
assert.equal(f.run('finishMultiOpen()'),false); // tear must finish before skipping
f.run('timers.shift()()');
assert.equal(f.run('rendered[0][1]'),'home');assert.equal(f.run('rendered[0][2]'),true);
assert.equal(f.run('finishMultiOpen()'),true);assert.equal(f.run('multiOpen'),null);
assert.equal(f.run('revealQueue.length'),0);assert.equal(f.run('events.at(-1).detail.cards.length'),6);
assert.equal(f.run('finishMultiOpen()'),false);
assert.equal(f.run('save.keys.length'),5);assert.equal(f.run('writes'),2);
f=fixture();f.run("createPending();pending.key='pre-drawn'");
assert.equal(f.run("startMultiOpen('youth:3',1)"),true);f.run('progress=1;finishPack()');
assert.equal(f.run('multiOpen.cards[0].key'),'pre-drawn');assert.equal(f.run('drawn'),1);
for(const change of ["opening=true","batchOpening=true","swapping=true","dialog.open=true","screen='binder'"]){
 f=fixture();f.run(change);assert.equal(f.run("startMultiOpen('youth:3',1)"),false);assert.equal(f.run('drawn'),0);
}
for(const count of [0,-1,'bad']){f=fixture();assert.equal(f.run(`startMultiOpen('youth:3',${JSON.stringify(count)})`),false);}
f=fixture();assert.equal(f.run("startMultiOpen('past:1',1)"),false);
console.log('Multi-open passed: stock limits, multi-card packs, duplicates, pending cards, original animated reveal, skip/finish, exp/save counts, input/busy guards.');
