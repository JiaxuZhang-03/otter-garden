'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('source/games/assets/game.js','utf8');
function definition(name){const start=source.indexOf(`function ${name}(`);assert(start>=0);return source.slice(start,source.indexOf('\n}',start)+2);}
const context=vm.createContext({});
vm.runInContext(`
const noop=()=>{};
let screen='home',opening=false,grip=null,trophyUpgradePending=true,levelFrom=null,levelSoon=null,levelDialogFrom=null,levelDialogTo=null;
const save={level:{lv:5},chests:4},levelShown={lv:1},dialog={open:true};
const levelDialog={hidden:true,classList:{add:noop}},levelBar={children:[]};
const chargeQueue=[{tier:0}],activeChargeItems=[],dockCharges=[],fastTrophyItems=[];
const LEVEL_CHARGE=[1],RARITIES=[];
const body={innerHTML:''},ok={focus:noop};
const byId=id=>id==='levelDialogBody'?body:ok;
const clearTimeout=noop,clearTint=noop,renderLevel=noop,levelUpFx=noop,sfx=noop,blockForLevel=noop;
const shownFromSave=()=>{levelShown.lv=save.level.lv;},levelWeights=()=>[1];
${definition('levelUpDialog')}
${definition('announceTrophyUpgrade')}
`,context);
const run=code=>vm.runInContext(code,context);
run('announceTrophyUpgrade()');
assert.equal(run('levelShown.lv'),5);assert.equal(run('levelFrom'),1);assert.equal(run('levelDialog.hidden'),true);
assert.equal(run('save.level.lv'),5);assert.equal(run('save.chests'),4);
assert.equal(run('chargeQueue[0].credited'),true);
run("dialog.open=false;screen='market'");assert.equal(run('levelUpDialog()'),false);assert.equal(run('levelFrom'),1);
run("screen='home'");assert.equal(run('levelUpDialog()'),true);assert.equal(run('levelDialog.hidden'),false);
assert.equal(run('levelDialogFrom'),1);assert.equal(run('levelDialogTo'),5);assert.equal(run('levelFrom'),null);
assert.match(run('body.innerHTML'),/lu-old">1</);assert.match(run('body.innerHTML'),/lu-new">5</);
// More earned levels extend the existing notice without granting any reward twice.
run('levelShown.lv=6;levelFrom=5');assert.equal(run('levelUpDialog()'),true);
assert.equal(run('levelDialogFrom'),1);assert.equal(run('levelDialogTo'),6);assert.equal(run('save.chests'),4);
run('levelDialog.hidden=true;levelDialogFrom=levelDialogTo=null;levelFrom=null');
assert.equal(run('levelUpDialog()'),false);
console.log('Level upgrade passed: result dialog deferral, market return, original level retained, combined notice and no duplicate chest rewards.');
