'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('source/games/assets/game.js','utf8');
function definition(name){const start=source.indexOf(`function ${name}(`);assert(start>=0);return source.slice(start,source.indexOf('\n}',start)+2);}
const context=vm.createContext({});
const sealStart=source.indexOf('const giftSeal=');
vm.runInContext(`
${source.slice(source.indexOf('const __u='),source.indexOf('function drawId(){'))}
${definition('lastIndexWhere')}
${source.slice(source.indexOf('const RARITIES ='),source.indexOf('const lifeRankCache='))}
${source.slice(source.indexOf('const N_SCORE_X='),source.indexOf('function cardScore('))}
const HISTORICAL_FAME_INDEX=new Map(HISTORICAL_FAME_ORDER.map((id,i)=>[id,i]));
const famousOrder=id=>HISTORICAL_FAME_INDEX.get(id)??HISTORICAL_ROWS.length;
${source.slice(source.indexOf('const FAMOUS_MERIT_BY_NAME='),source.indexOf('// a person\'s two best talents'))}
${definition('historicalCardTarget')}
${definition('validKey')}
const PX_W=84,PX_H=44,ATTRIBUTES=Array(6),WISH_BY_ID=Array(8192);
${source.slice(sealStart,source.indexOf('\n})();',sealStart)+6)}
`,context);
const run=code=>vm.runInContext(code,context);
const data=code=>JSON.parse(run(`JSON.stringify(${code})`));
const leaders=data('LOCAL_PEOPLE'),rows=data('HISTORICAL_ROWS');
assert.equal(new Set(rows.map(r=>r[0])).size,rows.length,'Duplicate person ID');
assert.equal(rows.length,1982+leaders.length,'Original roster must stay intact');
for(const p of leaders){
  const row=rows.find(r=>r[0]===p.id);
  assert.equal(rows.filter(r=>r[14]===p.qid).length,1,p.name+' duplicate biography');
  assert(p.id>100_000_000_001&&p.id<2**37,'New IDs must not replace ordinary cards or overflow gift codes');
  assert.equal(row[1],p.name);
  assert.equal(row[16],p.englishName);
  assert.equal(row[7]===null,p.death===null,p.name+' lifespan');
  assert.equal(run(`scoreForX(historicalCardTarget(${p.id},famousMerit(${p.id})))`),p.score,p.name+' score');
  assert.equal(run(`tierForX(historicalCardTarget(${p.id},famousMerit(${p.id})))`),p.score>=160?4:3,p.name+' rarity');
  assert(run(`validKey('${p.id}:480')`),p.name+' save rejected');
  assert.equal(run(`giftSeal.decode(giftSeal.encode(${p.id},480,0)).id`),p.id,p.name+' gift round-trip');
  const ticket=100_000_000_000+rows.indexOf(row)*99;
  assert.equal(run(`idForTicket(${ticket})`),p.id,p.name+' absent from draw pool');
  assert(!run(`retiredHistoricalIds.has(${p.id})`));
}
assert(!run("validKey('100000009999:480')"),'Unknown extension IDs stay invalid');
assert.equal(run('scoreForX(historicalCardTarget(CHIANG_ID,4))'),162);
assert.equal(run('scoreForX(historicalCardTarget(BUFFETT_ID,4))'),169);
// Existing fame order drives old card scores. Do not insert new IDs into its denominator.
assert(!run('HISTORICAL_FAME_ORDER.some(id=>localPersonById.has(id))'));
console.log(`Leader cards passed: ${leaders.length} identities, scores, rarity, draw tickets, saves and gift codes.`);
module.exports={run,data};
const labels=vm.runInNewContext(source.slice(source.indexOf('const TRAITS ='),source.indexOf('const ABILITIES ='))+'\nnew Set([...TRAITS.map(t=>t[0]),...SKILLS.map(t=>t.name),...EXTRA_TRAITS.map(t=>t.name)])');
for(const person of leaders){
  assert.equal(new Set(person.talents).size,8,person.name+' must have eight distinct talents');
  for(const talent of person.talents)assert(labels.has(talent),person.name+' unknown talent '+talent);
}
const roster=data('[...CHINA_GREATS_IDS]');
assert.equal(roster.length,100);
for(const id of roster)assert(rows.some(r=>r[0]===id),'Unknown milestone person');
for(const p of data('LOCAL_LEADERS.filter(p=>p.id>=100000000101&&p.id<=100000000120)'))assert(roster.includes(p.id),p.name+' omitted');
for(const p of data('LOCAL_LEADERS.filter(p=>p.id>=100000000201)'))assert(!roster.includes(p.id),p.name+' entered Chinese pool');
// Exercise the real selector with one age range per person. Every member is
// reachable with equal-width person slots; foreign cards must never leak in.
run(`const PACK_KINDS={};
${source.match(/^PACK_KINDS.chinaGreats=.*$/m)[0]}
const HISTORICAL_TIERS=Array.from({length:5},()=>[]);
for(const row of HISTORICAL_ROWS){const id=row[0],tier=tierForX(historicalCardTarget(id,famousMerit(id)));HISTORICAL_TIERS[tier].push([1,{identity:{id},start:216,span:120}]);}
const birthGroup=()=>0,snapshot=(identity,age)=>({...identity,age});
${definition('famousPackPool')}
const FAMOUS_PACK_POOLS=new Map();
${definition('drawFamousPack')}`);
const selected=[];
for(let i=0;i<100;i++)selected.push(run(`(()=>{const values=[.5,${(i+.5)/100},.3];return drawFamousPack(PACK_KINDS.chinaGreats,()=>values.shift()).id;})()`));
assert.deepEqual(new Set(selected),new Set(roster));
console.log('Greats pool passed: 100 exact members, all Chinese leaders, eight valid talents, equal person slots and no foreign-card leakage.');
