// 走るコースを切りかえる口。どのコースも、同じ名前の部品（線路の形、景色、出来事、空の色）を持つ
import * as THREE from 'three';
import { Geo } from './geo.js';
import * as town from './world-f.js';
import { createLife as townLife } from './life.js';
import * as sky from './world-sky.js';
import { jamShape as townJam, whaleSign } from './jams.js';
import { SKY as townSky } from './shed.js';

const { WHEEL, WHALE, PROP } = town, LEG = town.LEG;
function townPoster() { const g = new Geo(); g.stand('#8cc665', 0, -0.75, 0.2, 5, 0.25, 2.6); g.put('cone', '#5f9a55', -1.75, 0.25, -0.5, 1.9, 1.7, 1.3).put('cone', '#ffffff', -1.75, 0.87, -0.5, 0.66, 0.5, 0.45); g.stand('#46a9cb', 1.7, -0.5, 0.35, 1.7, 0.04, 2.2); g.stand('#f0dca6', 0.9, -0.5, 0.35, 0.3, 0.05, 2.2); PROP.tower.put(g, 0.2, -0.5, -0.35, 0.3); PROP.house.put(g, -0.75, -0.5, 0.45, 0.1); PROP.tree.put(g, -1.75, -0.5, 0.85, 0.3); PROP.pine.put(g, -2.25, -0.5, 0.3, 0.6); PROP.boat.put(g, 1.95, 0, 0.3, 0.7); PROP.palm.put(g, 0.95, -0.48, 0.95, 0.2); return g.build(); }
export const COURSES = [
  { name: 'まちと しぜん', m: town, life: townLife, SKY: townSky, poster: townPoster, jam: (k) => townJam(k), sign: () => whaleSign(town.whaleShape), call: { kind: 'くじら', x: WHALE.x, z: WHALE.z, sign: 2.6 }, cheer: [33, 30],
    PLACES: [[[14, 45], [17, 54]], [[14.5, 54], [15, 50]], [[14, 52], [54]]], bag: ['動物', '木', '岩', '迷子'], SIGHT: [null, { x: WHEEL.x, pts: [[-3.6, 4, WHEEL.z], [3.6, 4, WHEEL.z], [0, 7.9, WHEEL.z]] }, { x: WHALE.x, pts: [[-3.4, 0, WHALE.z], [3.4, 0, WHALE.z], [0, 3.4, WHALE.z], [4, 4.9, -10.8]] }] },
  { name: 'にじと くもの うえ', m: sky, life: sky.createLife, SKY: sky.SKY, poster: sky.poster, jam: (k) => sky.jamShape(k), sign: () => sky.dragonSign(), call: { kind: 'りゅう', x: sky.DRAGON.x, z: sky.DRAGON.z, sign: 6.2 }, cheer: [25, 30],
    PLACES: sky.PLACES, own: [['あめ雲', 'かみなり'], ['ほし', 'ききゅう'], ['わたあめ', null]], bag: ['ひつじ雲', 'ほし', 'わたあめ', 'かみなり', 'ききゅう', 'ひつじ雲', '迷子'], SIGHT: sky.SIGHT },
];
let M = town; export const setCourse = (k) => { M = COURSES[k].m; };
export const { HALT, JOINT, FORK, near } = town; export { LEG };
export const rise = (...a) => M.rise(...a), bend = (...a) => M.bend(...a), xAt = (s) => M.xAt(s), sAt = (x) => M.sAt(x), pointAt = (s) => M.pointAt(s), inTunnel = (x) => M.inTunnel(x), setRail = (...a) => M.setRail(...a), railLength = () => M.railLength(), way = () => M.way();
