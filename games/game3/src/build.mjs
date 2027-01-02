#!/usr/bin/env node
// 部品を1つのHTMLにまとめる。リポジトリの一番上で: node games/game3/src/build.mjs a  … 試作 a（→ proto/a.html）。c、d、e も同じ
// 検査用に一部だけ変える: OUT=<書き出す所> TUNE='{"legs":4}' node games/game3/src/build.mjs e
// 完成版（→ index.html。three.js も中に入れる）: npm i --no-save three@0.188.0 esbuild && node games/game3/src/build.mjs index
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8').trimEnd();
const TITLE = { a: '夜行編成（試作 a 並べて伸ばす）', c: '夜行編成（試作 c 詰めて運ぶ）', d: '夜行編成（試作 d 詰めて運ぶ）', e: '夜行編成（試作 e 詰めて運び、改良する）' };
const RULE = { d: 'c' }; // d は、c と同じ規則を使う
const id = process.argv[2]; if (!TITLE[id] && id !== 'index') { console.error('使い方: build.mjs a|c|d|e|index'); process.exit(2); }
const tune = process.env.TUNE ? `\n\nObject.assign(TUNING, ${JSON.stringify(JSON.parse(process.env.TUNE))}); // 検査用` : '';
if (id === 'index') {
  const { build } = createRequire(path.resolve('x.js'))('esbuild'), dir = fileURLToPath(new URL('.', import.meta.url)), out = process.env.OUT ?? path.join(dir, '../index.html');
  const entry = [`import { createScene } from './scene.js';\nimport { createMusic } from './music.js';`, read('tuning.js') + tune, ...['kit.js', 'sound.js', 'ui.js', 'rules.js', 'game.js'].map(read), 'window.__game = { targets: GAME.targets, hint: GAME.hint, state: GAME.state }; // 自動検査の窓口\nKIT.start();'].join('\n\n');
  const r = await build({ stdin: { contents: entry, resolveDir: dir, loader: 'js' }, bundle: true, loader: { '.mp3': 'binary' }, minify: true, format: 'iife', target: 'es2021', charset: 'utf8', legalComments: 'inline', write: false });
  fs.writeFileSync(out, read('page-3d.html').replace('/*GAME*/', () => r.outputFiles[0].text.replaceAll('</script', '<\\/script')) + '\n'); console.log(`${out}: ${Math.round(fs.statSync(out).size / 1024)}KB`); process.exit(0);
}
const js = [`tuning-${id}.js`, 'kit.js', 'sound.js', 'ui.js', `rules-${RULE[id] ?? id}.js`, `game-${id}.js`].map((f, i) => read(f) + (i ? '' : tune)).join('\n\n');
const out = process.env.OUT ?? new URL(`../proto/${id}.html`, import.meta.url);
fs.writeFileSync(out, read('page.html').replace('/*TITLE*/', TITLE[id]).replace('/*GAME*/', () => js) + '\n');
console.log(`${process.env.OUT ?? `proto/${id}.html`}: ${Math.round(fs.statSync(out).size / 1024)}KB`);
