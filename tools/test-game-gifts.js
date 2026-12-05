'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../source/games/assets/game.js'), 'utf8');
function definition(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1);
  return source.slice(start, source.indexOf('\n}', start) + 2);
}
const sealStart = source.indexOf('const giftSeal=');
const seal = source.slice(sealStart, source.indexOf('\n})();', sealStart) + 6);
const ctx = vm.createContext({URL, URLSearchParams});
vm.runInContext(`
  const TOTAL=100_000_000_000,PX_W=84,PX_H=44,ATTRIBUTES=Array(6),RARITIES=Array(5),WISH_BY_ID=Array(8192);
  const supportedPersonId=id=>Number.isSafeInteger(id)&&id>0&&id<=TOTAL;
  ${seal}
  let day='2026-12-04',storageIssue=false,persisted='',shares=0,giftPending=null,revealQueue=[];
  const dayKey=()=>day,GIFT_SEND_LIMIT=10,RECENT_WISH_LIMIT=20,BASE_START=10;
  const blank=()=>({keys:[],favorites:[],packs:{'base:1':10},baseLimited:true,cardWishes:{},nameOverrides:{},pastLives:{},gifted:[],trophy:{n:{}},wishHistory:[]});
  let save=blank();
  save.keys=Array.from({length:11},(_,i)=>(i+1)+':20');
  save.cardWishes['1:20']=7;save.nameOverrides['1:20']='好友 & 小獭';save.pastLives['1:20']='阿獭';
  const loadPerson=key=>({id:Number(key.split(':')[0]),age:20,tier:0,wishId:0});
  const loadCollectedPerson=key=>({...loadPerson(key),name:save.nameOverrides[key]});
  const applyWish=(person,wish)=>({...person,wishId:wish});
  const storeSave=()=>{persisted=JSON.stringify(save);};
  const trophyBump=()=>shares++;
  const validKey=key=>typeof key==='string'&&/^\\d+:\\d+$/.test(key);
  const validPackKey=key=>key==='base:1';
  const readGoldClaimLevel=()=>0,readUrPity=()=>0,readPity=()=>({}),dramaState=()=>({}),validPack=()=>false;
  const addCharge=()=>{},counters=()=>{},renderPerson=()=>{};
  const message={textContent:''},byId=()=>message,dialog={close(){}};
  const giftToday=()=>{if(save.giftDay?.day!==day)save.giftDay={day,count:0};return save.giftDay;};
  ${['giftSendToday','createGiftLink','readGiftLink','confirmGift','normalizeSave'].map(definition).join('\n')}
`, ctx);
const run = code => vm.runInContext(code, ctx);
const data = code => JSON.parse(run(`JSON.stringify(${code})`));
const senderKeys = data('save.keys');
const link = run("createGiftLink('1:20')");
assert.equal(new URL(link).origin, 'https://otter-garden.cn');
assert.deepEqual(data(`readGiftLink(${JSON.stringify(link)})`), {id:1,age:20,wish:7,name:'好友 & 小獭',past:'阿獭'});
assert.equal(run("createGiftLink('1:20')"), link);
assert.equal(run('save.giftSendDay.keys.length'), 1);
run("save=normalizeSave(JSON.parse(persisted))");
assert.equal(run('save.giftSendDay.keys.length'), 1); // Reload keeps quota.
for (let i=2;i<=10;i++) run(`createGiftLink('${i}:20')`);
assert.throws(()=>run("createGiftLink('11:20')"), /10/);
assert.equal(run("createGiftLink('1:20')"), link); // Recopy at the limit.
assert.deepEqual(data('save.keys'), senderKeys);
assert.equal(run('shares'), 10);
run("day='2026-12-05';createGiftLink('11:20')");
assert.equal(run('save.giftSendDay.keys.length'), 1);
assert.throws(()=>run("createGiftLink('12:20')"), /收录/);
assert.equal(run("readGiftLink('not a valid link')"), null);
assert.equal(run("readGiftLink('https://otter-garden.cn/games/#gift=broken')"), null);
const code = new URL(link).hash.slice(1).split('&')[0].slice(5);
assert.equal(run(`readGiftLink(${JSON.stringify(code)}).id`), 1); // Original codes still import.

run('save=blank()');
const card = data(`readGiftLink(${JSON.stringify(link)})`);
run(`giftPending={key:'1:20',wish:${card.wish},name:${JSON.stringify(card.name)},past:${JSON.stringify(card.past)}};confirmGift({disabled:false})`);
assert.deepEqual(data('save.keys'), ['1:20']);
assert.equal(run("save.cardWishes['1:20']"), 7);
assert.equal(run("save.nameOverrides['1:20']"), card.name);
assert.equal(run("save.pastLives['1:20']"), card.past);
assert.equal(run('save.giftDay.count'), 1);
run("giftPending={key:'1:20',wish:7};confirmGift({disabled:false})");
assert.equal(run('save.keys.length'), 1);
assert.equal(run('save.giftDay.count'), 1);
assert.equal(run('message.textContent'), '已拥有这张卡');
assert.equal(run("createGiftLink('1:20')"), link); // Received cards can be gifted onward.
assert.equal(run('normalizeSave(blank()).giftSendDay'), null); // Old saves remain usable.
console.log('Gift links passed: ten-card quota, reload/day reset, recopy, sender retention, recipient metadata, duplicate claims, old codes/saves.');

run("save.market={slot:'test',offers:Array(6).fill('base:1'),claimed:[],goldClaimLevel:200,chinaClaimLevel:200,baseAt:0}");
assert.equal(run('normalizeSave(save).market.chinaClaimLevel'),200);
run('delete save.market.chinaClaimLevel');
assert.equal(run('normalizeSave(save).market.chinaClaimLevel'),0);
console.log('Milestone claim history survives save normalization; legacy saves start unclaimed.');
