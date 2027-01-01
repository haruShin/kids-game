#!/usr/bin/env node
// 部品を1つのHTMLにまとめる。リポジトリの一番上で: node games/game3/src/build.mjs a  … 試作 a（→ proto/a.html）。c、d、e も同じ
// 検査用に一部だけ変える: OUT=<書き出す所> TUNE='{"legs":4}' node games/game3/src/build.mjs e
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8').trimEnd();
const TITLE = { a: '夜行編成（試作 a 並べて伸ばす）', c: '夜行編成（試作 c 詰めて運ぶ）', d: '夜行編成（試作 d 詰めて運ぶ）', e: '夜行編成（試作 e 詰めて運び、改良する）' };
const RULE = { d: 'c' }; // d は、c と同じ規則を使う
const id = process.argv[2]; if (!TITLE[id]) { console.error('使い方: build.mjs a|c|d|e'); process.exit(2); }
const tune = process.env.TUNE ? `\n\nObject.assign(TUNING, ${JSON.stringify(JSON.parse(process.env.TUNE))}); // 検査用` : '';
const js = [`tuning-${id}.js`, 'kit.js', 'sound.js', 'ui.js', `rules-${RULE[id] ?? id}.js`, `game-${id}.js`].map((f, i) => read(f) + (i ? '' : tune)).join('\n\n');
const out = process.env.OUT ?? new URL(`../proto/${id}.html`, import.meta.url);
fs.writeFileSync(out, read('page.html').replace('/*TITLE*/', TITLE[id]).replace('/*GAME*/', () => js) + '\n');
console.log(`${process.env.OUT ?? `proto/${id}.html`}: ${Math.round(fs.statSync(out).size / 1024)}KB`);
