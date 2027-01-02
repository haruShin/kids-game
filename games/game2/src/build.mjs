#!/usr/bin/env node
// 3D版のゲームを、1つのHTMLにまとめる。リポジトリの一番上で実行する:
//   npm i --no-save three@0.188.0 esbuild && node games/game2/src/build.mjs a   … 試作 a（src/game-a.js → proto/a.html）。b〜j も同じ
//   引数なしなら完成版（src/game.js → index.html）
// 外部から読み込まないよう、three.js（MITライセンス）も中に入れる。
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { build } = createRequire(path.resolve('x.js'))('esbuild');
const id = process.argv[2] ?? 'index', dir = 'games/game2/src', read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const IMPORT = { // 試作ごとに違う部品
  a: `import { createWorld, near, LEG, HALT, JOINT, sAt, xAt, pointAt, rise, inTunnel } from './world.js';`,
  b: `import { createWorld, near, LEG, HALT, JOINT, sAt, xAt, pointAt, rise, bend, inTunnel, setRail, railLength, way, FORK, WHEEL, WHALE } from './world-b.js';`,
};
IMPORT.c = IMPORT.b; // 分かれ道のある世界
IMPORT.d = IMPORT.b.replace('WHALE }', 'WHALE, whaleShape }') + `\nimport { jamShape, whaleSign } from './jams.js';`; // 道中の出来事を足したもの
IMPORT.e = IMPORT.d + `\nimport { makeShed, shedBadge, SKY, LIT, DARK } from './shed.js';\nimport { GLOW } from './geo.js';`; // 日が暮れて車庫へ帰る
IMPORT.f = IMPORT.e.replace('./world-b.js', './world-f.js') + `\nimport { createLife } from './life.js';`; // スタート画面、音楽、おいわい、街の暮らし
IMPORT.g = IMPORT.f + `\nimport { BAND } from './band.js';`; // 音楽を、録音した楽器の演奏に
IMPORT.h = IMPORT.g; // 足し算を解くと、もう一度遊べる
IMPORT.i = IMPORT.h; // おいわいの風船が割れる
IMPORT.index = IMPORT.i.replace('makeShed, ', '') + `\nimport { makeDepot } from './depot.js';`; // 完成版。車庫は、作り込んだ物に替える
IMPORT.j = `import { COURSES, setCourse, near, LEG, HALT, JOINT, sAt, xAt, pointAt, rise, bend, inTunnel, setRail, railLength, way, FORK } from './courses.js';
import { shedBadge, LIT, DARK } from './shed.js';
import { GLOW } from './geo.js';
import { BAND } from './band.js';
import { makeDepot, morningView } from './depot.js';`; // 朝の車庫から始まり、コースを選ぶ
const entry = `import * as THREE from 'three';
${IMPORT[id]}
import { makeLoco, makeCar, makePart, partCenter, COLORS, FREIGHT, LOADED, COACH, STEPS } from './models.js';
import { createAudio } from './audio.js';
import { rider, typeOf, PEOPLE, CARGO, SEATS } from './riders.js';
import { material } from './geo.js';
${read('tuning.js')}\n${process.env.EXTRA ?? ''}\n${read('kit.js')}\n${read(id === 'index' ? 'game.js' : `game-${id}.js`).replace('  return {\n    layout()', (process.env.JUMP ?? '') + '  return {\n    layout()')}
window.__game = { targets: () => GAME.targets().map(KIT.toPage), hint: () => { const h = GAME.hint(); return h && (h.type === 'tap' ? { ...h, ...KIT.toPage(h) } : { ...h, from: KIT.toPage(h.from), to: KIT.toPage(h.to) }); }, state: GAME.state }; // 自動検査の窓口
KIT.start();`;
const r = await build({ stdin: { contents: entry, resolveDir: path.resolve(dir), loader: 'js' }, bundle: true, loader: { '.mp3': 'binary' }, minify: true, format: 'iife', target: 'es2021', charset: 'utf8', legalComments: 'inline', write: false });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
const out = process.env.OUT ?? (id === 'index' ? 'games/game2/index.html' : `games/game2/proto/${id}.html`);
fs.writeFileSync(out, read('page.html').replace('/*GAME*/', () => js));
console.log(`${out}: ${Math.round(fs.statSync(out).size / 1024)}KB`);
