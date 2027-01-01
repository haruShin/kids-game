/*! 音楽の楽器の音: VSCO 2: Community Edition (Versilian Studios / Sam Gossner), CC0 1.0 https://github.com/sgossner/VSCO-2-CE */
// 録音した楽器で演奏した曲。作り方は music/score.py。[いつも鳴る音, 走っている間だけ重なる音, くり返す秒数, 曲が入れ替われる区切りの数（4小節ごと）]
import day from './music/day-base.mp3'; import dayGo from './music/day-go.mp3'; import dusk from './music/dusk-base.mp3'; import duskGo from './music/dusk-go.mp3';
import night from './music/night-base.mp3'; import party from './music/party-base.mp3'; import bye from './music/bye-base.mp3';
export const BAND = { day: [day, dayGo, 60 / 108 * 128, 8], dusk: [dusk, duskGo, 60 / 94 * 64, 4], night: [night, null, 60 / 76 * 64, 4], party: [party], bye: [bye] };
