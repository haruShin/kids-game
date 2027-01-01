/*! 音楽の楽器の音: VSCO 2: Community Edition (Versilian Studios / Sam Gossner), CC0 1.0 https://github.com/sgossner/VSCO-2-CE */
// game2 のために作った曲の、夕方と夜の演奏。[いつも鳴る音, 走っている間だけ重なる音, くり返す秒数, 曲が入れ替われる区切りの数（4小節ごと）]
import dusk from './music/dusk-base.mp3'; import duskGo from './music/dusk-go.mp3'; import night from './music/night-base.mp3';
const BAND = { dusk: [dusk, duskGo, 60 / 94 * 64, 4], night: [night, null, 60 / 76 * 64, 4] }, HEAD = 0.5; // HEAD: くり返す曲の前後につけた、つなぎの秒数
export function createMusic(volume) {
  const takes = {}; let c = null, out = null, deck = null, prev = null;
  const decode = (u8) => new Promise((ok, no) => { const p = c.decodeAudioData(u8.slice().buffer, ok, no); if (p) p.then(ok, no); });
  const take = (name) => { if (!takes[name]) { const q = (takes[name] = { buf: null }); Promise.all(BAND[name].slice(0, 2).filter(Boolean).map(decode)).then((b) => { q.buf = b; }).catch(() => {}); } return takes[name]; };
  const play = (buf, to, at, loop) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = HEAD; s.loopEnd = HEAD + loop; s.connect(to); s.start(at, HEAD); return s; };
  return (ctx, name, going, loud) => { // 毎コマ呼ぶ。曲は区切りに合わせて、前の響きに重ねて入れ替える
    if (!ctx) return; if (c !== ctx) { c = ctx; out = c.createGain(); out.gain.value = 0.0001; out.connect(c.destination); }
    const now = c.currentTime, q = take(name); out.gain.setTargetAtTime(volume * loud, now, 0.6);
    if (prev && now > prev.end) prev = null;
    if (deck?.name !== name && !prev && q.buf) {
      const [, , len, parts] = BAND[name], at = deck ? deck.at + Math.ceil((now + 0.15 - deck.at) / deck.unit) * deck.unit : now + 0.05, g = c.createGain(), go = c.createGain();
      if (deck) { deck.g.gain.setTargetAtTime(0.0001, at - 0.03, 0.28); for (const s of deck.list) s.stop(at + 2); delete takes[deck.name]; prev = deck; prev.end = at + 2; }
      go.gain.value = 0.0001; go.connect(g); g.connect(out); deck = { name, g, go, at, unit: len / parts, list: [play(q.buf[0], g, at, len)] }; if (q.buf[1]) deck.list.push(play(q.buf[1], go, at, len));
    }
    if (deck) deck.go.gain.setTargetAtTime(going ? 1 : 0.0001, now, going ? 0.35 : 0.7);
  };
}
