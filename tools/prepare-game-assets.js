'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../source/games'),assets=path.join(root,'assets');
const boot=fs.readFileSync(path.join(assets,'boot.js'),'utf8');
const version=boot.match(/const cacheName = 'otter-games-([^']+)'/)[1];
let html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/\?v=[\w-]+/g,'?v='+version);
const resources=['game.js','reference-mods.js','mods.js'].map(name=>({src:'/games/assets/'+name+'?v='+version,bytes:fs.statSync(path.join(assets,name)).size}));
html=html.replace(/(id="game-resources">)[^<]+/,(_,start)=>start+JSON.stringify(resources));
for(const entry of ['index.html','100b/index.html'])fs.writeFileSync(path.join(root,entry),html);
const files=['/games/','/games/100b/',...Array.from(html.matchAll(/(?:src|href)="(\/games\/assets\/[^"#]+)"/g),m=>m[1]),...resources.map(r=>r.src),'/games/assets/fonts.css?v='+version];
// Locale and font paths must match their real runtime requests.
const game=fs.readFileSync(path.join(assets,'game.js'),'utf8');
const localeVersion=game.match(/languages\/.*?\.js\?v=([^']+)/)[1];
for(const name of fs.readdirSync(path.join(assets,'languages')).sort())files.push('/games/assets/languages/'+name+'?v='+localeVersion);
for(const name of fs.readdirSync(path.join(assets,'fonts')).sort())files.push('/games/assets/fonts/'+name);
const file=path.join(root,'sw.js');
let worker=fs.readFileSync(file,'utf8').replace(/const CACHE = '[^']+'/,`const CACHE = 'otter-games-${version}'`);
worker=worker.replace(/const FILES = \[[\s\S]*?\];/,'const FILES = '+JSON.stringify([...new Set(files)],null,2)+';');
fs.writeFileSync(file,worker);
