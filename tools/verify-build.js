'use strict';

const fs = require('node:fs');
const path = require('node:path');

const publicDir = path.join(__dirname, '..', 'public');
const requiredFiles = [
  'index.html',
  'games/index.html',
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
const gameSource = fs.readFileSync(path.join(__dirname, '..', 'source/games/100b/index.html'));
const gameOutput = fs.readFileSync(path.join(publicDir, 'games/100b/index.html'));
if (!gameSource.equals(gameOutput)) {
  throw new Error('Hexo must copy the standalone game without rendering it.');
}
if (!home.includes('href="/games/"') || !home.includes('fa-gamepad')) {
  throw new Error('Homepage is missing the games navigation entry.');
}
const gamesEntry = fs.readFileSync(path.join(publicDir, 'games/index.html'), 'utf8');
if (!gamesEntry.includes('url=./100b/') || !gamesEntry.includes('href="./100b/"')) {
  throw new Error('Games entry must link and redirect to the standalone game.');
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
