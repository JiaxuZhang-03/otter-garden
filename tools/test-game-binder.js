'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('source/games/assets/game.js','utf8');
function definition(name){const start=source.indexOf(`function ${name}(`);assert(start>=0);return source.slice(start,source.indexOf('\n}',start)+2);}
const context=vm.createContext({});
vm.runInContext(`
 const data={a:{tier:0,score:30,values:[30,80,20,5,40,60,12]},b:{tier:1,score:100,values:[70,20,50,5,20,80,-1]},c:{tier:1,score:110,values:[70,90,80,5,50,10,900]}};
 const save={keys:['a','b','c'],favorites:['b','c']};let writes=0;
 const collectionStats=k=>data[k],keyTier=k=>data[k].tier,sfx=()=>{},storeSave=()=>writes++,counters=()=>{};
 let binderFilter=false,binderTier=null,binderPage=4;
 const binderSortSelect={value:'0'},mainViewport={scrollTop:900},tabScroll={binder:900};
 const elements={binderCount:{}};const byId=id=>elements[id],number=String;
 let renderedPage=-1;const renderBinder=()=>{renderedPage=binderPage;};
 ${['binderKeys','updateBinderCount','refreshBinder','toggleFavorite'].map(definition).join('\n')}
`,context);
const run=s=>vm.runInContext(s,context),result=()=>JSON.parse(run('JSON.stringify(binderKeys())'));
assert.deepEqual(result(),['c','b','a']);
run("binderSortSelect.value='score'");assert.deepEqual(result(),['c','b','a']);
run("binderSortSelect.value='1'");assert.deepEqual(result(),['c','b','a']); // newest first on tied attributes
run("binderSortSelect.value='2'");assert.deepEqual(result(),['c','a','b']);
run("binderSortSelect.value='7'");assert.deepEqual(result(),['c','a','b']); // unknown lifespan last
run("binderFilter=true;binderTier=1");assert.deepEqual(result(),['c','b']);
run("toggleFavorite('c');updateBinderCount()");assert.deepEqual(result(),['b']);
assert.match(run('elements.binderCount.textContent'),/当前显示 1 张/);
assert.equal(run('writes'),1);
run("binderTier=0;updateBinderCount()");assert.deepEqual(result(),[]);
assert.match(run('elements.binderCount.textContent'),/已收录 3 张.*当前显示 0 张/);
run("toggleFavorite('a');binderTier=null;binderFilter=false");
assert.deepEqual(JSON.parse(run('JSON.stringify(save.keys)')),['a','b','c']);
run('refreshBinder()');assert.equal(run('renderedPage'),0);assert.equal(run('mainViewport.scrollTop+tabScroll.binder'),0);
console.log('Binder passed: newest/score/attributes/lifespan, combined filters, favorite add/remove, counts, scroll reset, immutable collection.');
