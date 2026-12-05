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
const leaders=data('LOCAL_LEADERS'),rows=data('HISTORICAL_ROWS');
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
assert(!run('HISTORICAL_FAME_ORDER.some(id=>localLeaderById.has(id))'));
console.log(`Leader cards passed: ${leaders.length} identities, scores, rarity, draw tickets, saves and gift codes.`);
module.exports={run,data};
