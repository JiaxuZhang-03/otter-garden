'use strict';

const fs = require('node:fs');
const path = require('node:path');

const publicDir = path.join(__dirname, '..', 'public');
const requiredFiles = [
  'index.html',
  'games/index.html',
  '4season/index.html',
  '4season/portal.js',
  '4season/portal.css',
  '4season/server.json',
  'games/100b/index.html',
  'about/index.html',
  'archives/index.html',
  'search.xml',
  'atom.xml',
  'css/index.css',
  'js/plugins/local_search.js',
  'js/retire-service-worker.js',
  'img/banner-simple.svg',
  'img/otter-profile.jpg',
  'CNAME'
];

for (const file of requiredFiles) {
  if (!fs.existsSync(path.join(publicDir, file))) {
    throw new Error(`Missing generated file: ${file}`);
  }
}

const home = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');
const about = fs.readFileSync(path.join(publicDir, 'about', 'index.html'), 'utf8');
const gameFiles = [
  'games/index.html', 'games/100b/index.html',
  'games/sw.js', 'games/assets/reference-mods.js', 'games/assets/reference-mods.css',
  'games/assets/game.js', 'games/assets/mods.js', 'games/assets/boot.js',
  'games/assets/fonts.css', 'games/assets/mobile.css',
  'games/assets/styles.css', 'games/assets/mods.css', 'games/assets/overrides.css',
  'games/assets/fonts/archive-400.woff', 'games/assets/fonts/archive-750.woff',
  ...['en', 'ja', 'ko', 'es', 'pt', 'fr', 'de', 'it', 'ru', 'ar', 'hi', 'id', 'tr', 'vi', 'th']
    .map(code => `games/assets/languages/${code}.js`)
];
for (const file of gameFiles) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'source', file));
  const output = fs.readFileSync(path.join(publicDir, file));
  if (!source.equals(output)) {
    throw new Error(`Hexo must copy game resources without rendering them: ${file}`);
  }
}
if (!home.includes('href="/games/"') || !home.includes('fa-gamepad') || !home.includes('Games For Work')) {
  throw new Error('Homepage is missing the games navigation entry.');
}
const gamesEntry = fs.readFileSync(path.join(publicDir, 'games/index.html'), 'utf8');
const previousEntry = fs.readFileSync(path.join(publicDir, 'games/100b/index.html'), 'utf8');
if (gamesEntry !== previousEntry || !gamesEntry.includes('id="pouch"') || /http-equiv=["']refresh["']/i.test(gamesEntry)) {
  throw new Error('Both game URLs must serve the game directly, without a refresh redirect.');
}
if (Buffer.byteLength(gamesEntry) > 32768 || gamesEntry.includes('data:font/woff;base64,')) {
  throw new Error('The mobile game entry must stay small and load fonts separately.');
}
for (const match of gamesEntry.matchAll(/(?:src|href)="(\/games\/assets\/[^"#?]+)(?:\?[^"#]*)?"/g)) {
  if (!fs.existsSync(path.join(publicDir, match[1]))) {
    throw new Error(`Missing game asset: ${match[1]}`);
  }
}
const gameScript = fs.readFileSync(path.join(publicDir, 'games/assets/game.js'));
const gameResources = JSON.parse(gamesEntry.match(/id="game-resources">([^<]+)<\/script>/)[1]);
if (gameResources.length !== 3 || !gamesEntry.includes('id="game-loading-progress"')) {
  throw new Error('Game loading progress requires the game, reference UI and modifier resource list.');
}
for (const resource of gameResources) {
  const file = path.join(publicDir, resource.src.split('?')[0]);
  if (fs.statSync(file).size !== resource.bytes) {
    throw new Error(`Update game-resources byte size in both entry pages: ${resource.src}`);
  }
}
if (gameScript.length > 3000000 || gamesEntry.includes('href="/games/assets/fonts.css')) {
  throw new Error('Initial game load must not include all language packs or block on custom fonts.');
}

for (const marker of [
  'trm-app-frame',
  'trm-banner',
  'banner-simple.svg',
  '/img/otter-profile.jpg',
  'trm-main-card',
  'trm-blog-card',
  'search.xml',
  'local_search.js',
  'https://otter-garden.cn/',
  'Quantitative Finance',
  'nav-icons.css',
  'layout-tuning.css',
  'retire-service-worker.js',
  'trm-menu-icon',
  'fa-home',
  'fa-file-alt',
  'fa-flask',
  'fa-user',
  'fa-chart-line',
  'fa-archive',
  'fa-arrows-alt-h'
]) {
  if (!home.includes(marker)) {
    throw new Error(`Async homepage is missing marker: ${marker}`);
  }
}

for (const marker of [
  'trm-title-with-divider',
  'trm-card trm-contrast',
  'Jiaxu Zhang',
  'Hexo 8 · Async · GitHub Pages',
  '2026 年 7 月 22 日',
  'otter-garden.cn',
  'jiaxu_zhang@berkeley.edu'
]) {
  if (!about.includes(marker)) {
    throw new Error(`Async about page is missing marker: ${marker}`);
  }
}

for (const staleMarker of ['github.com/yourname', '上线前，请']) {
  if (about.includes(staleMarker)) {
    throw new Error(`Stale placeholder remains on about page: ${staleMarker}`);
  }
}

for (const forbiddenMarker of ['pastel.css', 'hexo-theme-icarus', 'example.com']) {
  if (home.includes(forbiddenMarker)) {
    throw new Error(`Legacy theme asset is still present: ${forbiddenMarker}`);
  }
}

const firstPostCard = home.indexOf('trm-blog-card');
const firstCategoryCard = home.indexOf('trm-blog-categories');
if (firstPostCard === -1 || firstCategoryCard === -1 || firstPostCard > firstCategoryCard) {
  throw new Error('Homepage must show recent posts before category cards.');
}

const cname = fs.readFileSync(path.join(publicDir, 'CNAME'), 'utf8').trim();
if (cname !== 'otter-garden.cn') {
  throw new Error(`Unexpected custom domain: ${cname}`);
}

const searchIndex = fs.readFileSync(path.join(publicDir, 'search.xml'), 'utf8');
const indexedPosts = (searchIndex.match(/<entry>/g) || []).length;
const sourcePostsDir = path.join(__dirname, '..', 'source', '_posts');
const sourcePostFiles = fs.readdirSync(sourcePostsDir).filter(file => file.endsWith('.md'));
if (indexedPosts !== sourcePostFiles.length) {
  throw new Error('Async local search index has unexpected content.');
}

const postFiles = [];
const visit = directory => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) visit(target);
    if (entry.isFile() && entry.name === 'index.html') postFiles.push(target);
  }
};

visit(path.join(publicDir, 'posts'));
const posts = postFiles.map(file => fs.readFileSync(file, 'utf8')).join('\n');

if (postFiles.length !== sourcePostFiles.length) {
  throw new Error('Generated post count does not match source post count.');
}

for (const marker of [
  'katex.min.js',
  'trm-post-copyright',
  'CC BY-NC 4.0'
]) {
  if (!posts.includes(marker)) {
    throw new Error(`Article output is missing marker: ${marker}`);
  }
}

const sourcePosts = sourcePostFiles
  .map(file => fs.readFileSync(path.join(sourcePostsDir, file), 'utf8'))
  .join('\n');
if (sourcePosts.includes('```') && !posts.includes('figure class="highlight')) {
  throw new Error('Article code block highlighting is missing.');
}

const cardData = home.match(/<ul class="trm-card-data[^>]*>([\s\S]*?)<\/ul>/);
if (!cardData || (cardData[1].match(/<li>/g) || []).length < 4) {
  throw new Error('Word count or reading time is missing from article cards.');
}

const themeScript = fs.readFileSync(path.join(publicDir, 'js/main.js'), 'utf8');
if (!themeScript.includes('copy-button')) {
  throw new Error('Async code-copy behavior is missing.');
}

const serviceWorker = fs.readFileSync(path.join(publicDir, 'sw.js'), 'utf8');
for (const marker of ['OTTER_GARDEN_SW_RETIRED', 'registration.unregister()', 'caches.keys()']) {
  if (!serviceWorker.includes(marker)) {
    throw new Error(`Service Worker retirement script is missing marker: ${marker}`);
  }
}

console.log(
  `Build verified: Async theme, ${postFiles.length} posts, local search, KaTeX, highlight.js and RSS.`
);
