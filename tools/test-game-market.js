'use strict';

// Exercise the shipped reward logic without changing any browser save.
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
const context = vm.createContext({});
vm.runInContext(`
  let now=1_000_000, writes=0, claims=0;
  const Date={now:()=>now};
  const BASE_GIFT='base:1', BASE_GIFT_N=5, BASE_CD=300_000, MARKET_FREE='goldFamous:1',CHINA_GREATS_PACK='chinaGreats:1';
  const save={level:{lv:1},packs:{'base:1':2},freeUsed:[],
    market:{goldClaimLevel:0,baseAt:0,claimed:[],
      offers:['past:1','namesake:1','base:1','youth:3','mega:10','goldFamous:1']}};
  const button={textContent:'',disabled:false};
  const byId=()=>button;
  const marketState=()=>save.market;
  const storeSave=()=>writes++;
  const trophyBump=()=>claims++;
  const renderMarket=()=>updateMarketClaimAll();
  ${source.match(/^const baseLeft=.*$/m)[0]}
  ${source.match(/^const goldTaken=.*$/m)[0]}
  ${source.match(/^const chinaGreatsTaken=.*$/m)[0]}
  ${['goldNeed','chinaGreatsNeed','marketClaimableCount','updateMarketClaimAll','__modClaimAllMarket'].map(definition).join('\n')}
`, context);
const run = code => vm.runInContext(code, context);
const data = code => JSON.parse(run(`JSON.stringify(${code})`));

assert.equal(run('marketClaimableCount()'), 11);
run('__modClaimAllMarket()');
assert.equal(run('save.packs[BASE_GIFT]'), 8); // Existing two + gift five + shelf one.
assert.equal(run('save.market.goldClaimLevel'), 0); // Level-locked gift stays locked.
assert.equal(run('save.market.claimed.length'), 6);
assert.deepEqual(data('save.freeUsed'), ['past', 'namesake']);
assert.equal(run('claims'), 7); // Six shelves and one five-pack gift.
assert.equal(run('button.disabled'), true);
const beforeRepeat = data('({save,writes,claims})');
assert.equal(run('__modClaimAllMarket().length'), 0);
assert.deepEqual(data('({save,writes,claims})'), beforeRepeat);

// A partial shelf and two earned milestones; the basic gift is still cooling.
run('save.level.lv=35; save.market.goldClaimLevel=10; save.market.claimed=[0,1,2,4,5]');
assert.equal(run('marketClaimableCount()'), 3);
const baseAt = run('save.market.baseAt');
run('__modClaimAllMarket()');
assert.equal(run('save.market.goldClaimLevel'), 30);
assert.equal(run('save.packs[MARKET_FREE]'), 3); // Shelf reward plus two milestones.
assert.equal(run('save.market.baseAt'), baseAt);
assert.equal(run('save.packs[BASE_GIFT]'), 8);

// The button and claim become available at the actual five-minute boundary.
run('now=save.market.baseAt+BASE_CD-1; updateMarketClaimAll()');
assert.equal(run('button.disabled'), true);
run('now++; updateMarketClaimAll()');
assert.equal(run('button.disabled'), false);
assert.equal(run('marketClaimableCount()'), 5);
run('__modClaimAllMarket()');
assert.equal(run('save.packs[BASE_GIFT]'), 13);
assert.equal(run('save.market.baseAt'), baseAt + 300_000);
assert.equal(run('marketClaimableCount()'), 0);
console.log('Market claim-all passed: eligible rewards, locked levels, partial shelves, repeat clicks, cooldown boundary.');

// Old saves above 100 retain all unclaimed milestones, independent of gold rewards.
run('save.level.lv=99;save.market.goldClaimLevel=90');
assert.equal(run('marketClaimableCount()'),0);
run('save.level.lv=100;save.market.goldClaimLevel=100');
assert.equal(run('marketClaimableCount()'),1);
run('__modClaimAllMarket()');
assert.equal(run('save.packs[CHINA_GREATS_PACK]'),1);
assert.equal(run('save.market.chinaClaimLevel'),100);
assert.equal(run('__modClaimAllMarket().length'),0);
run('save.level.lv=199;save.market.goldClaimLevel=190');
assert.equal(run('marketClaimableCount()'),0);
run('save.level.lv=350;save.market.goldClaimLevel=350');
assert.equal(run('marketClaimableCount()'),2);
run('__modClaimAllMarket()');
assert.equal(run('save.packs[CHINA_GREATS_PACK]'),3);
assert.equal(run('save.market.chinaClaimLevel'),300);
// Save serialization and level changes must not unlock an already collected milestone.
run('save.market=JSON.parse(JSON.stringify(save.market));save.level.lv=100');
assert.equal(run('__modClaimAllMarket().length'),0);
run('save.level.lv=350');
assert.equal(run('__modClaimAllMarket().length'),0);
run('delete save.market.chinaClaimLevel');
assert.equal(run('marketClaimableCount()'),3);
console.log('Hundred-level rewards passed: old-save catchup, 99/100/199/350 gates, no repeat claims, serialization and level rollback.');
