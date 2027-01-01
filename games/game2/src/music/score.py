#!/usr/bin/env python3
# 音楽を作る。本物の楽器を1音ずつ録音した音源（VSCO 2: Community Edition、CC0）を、下の楽譜どおりに並べて、小さな楽団の演奏にする。
#   python3 games/game2/src/music/score.py <音源を f32 にしたフォルダ> <書き出し先> [曲名…]
# 音源のファイル名は「フォルダ__ファイル.f32」（44.1kHz、モノラル、32bit小数。ffmpeg で変換する）。使う録音の一覧は samples.txt。曲はこの作品のために書いたもの。
import glob, os, re, subprocess, sys
import numpy as np
SR = 44100; SRC, OUT = sys.argv[1], sys.argv[2]; rng = np.random.default_rng(7)
NAME = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
# 楽器: [ファイル名の始まり, 高さの名前のずれ, 音の大きさ, 左右(-1〜1), 響き, 消え方の秒, 鳴り始めを待つ秒]
INST = {
    'flute': ['Woodwinds__Flute__susvib', 24, .095, -.15, .34, .12, .015], 'flstac': ['Woodwinds__Flute__stac', 24, .08, -.2, .34, .15, .01], 'picc': ['Woodwinds__Piccolo__Sus', 24, .05, -.35, .4, .08, .015],
    'clar': ['Woodwinds__Clarinet__susLong', 24, .09, .18, .32, .1, .015], 'clstac': ['Woodwinds__Clarinet__stac', 24, .07, .25, .3, .12, .01], 'oboe': ['Woodwinds__Oboe__Vib', 24, .07, .1, .34, .1, .015], 'bsn': ['Woodwinds__Bassoon__stac', 24, .1, .3, .28, .12, .01],
    'glock': ['Percussion__Glock', 24, .058, -.3, .4, .9, 0], 'marimba': ['Percussion__Marimba', 24, .085, .4, .26, .5, 0], 'xylo': ['Percussion__Xylo', 24, .06, .45, .34, .3, 0], 'harp': ['Strings__Harp', 12, .085, -.45, .36, .9, 0],
    'vln': ['Strings__Violin Section__susVib', 24, .085, -.35, .42, .28, .015], 'vla': ['Strings__Viola Section__susvib', 24, .07, .2, .42, .3, .015], 'vc': ['Strings__Cello Section__susvib', 24, .085, .4, .38, .3, .015],
    'vlnp': ['Strings__Violin Section__Pizz', 24, .085, -.35, .34, .3, 0], 'vlap': ['Strings__Viola Section__pizz', 24, .08, .2, .34, .3, 0], 'vcp': ['Strings__Cello Section__pizzT', 24, .1, .35, .3, .4, 0], 'bass': ['Strings__Solo Contrabass__Pizz', 24, .17, .05, .16, .22, 0],
    'horn': ['Brass__F Horn__sus', 24, .075, .5, .46, .2, .015], 'tpt': ['Brass__Trumpet__susvib', 24, .085, -.1, .36, .12, .015], 'tpstac': ['Brass__Trumpet__stac', 24, .085, -.1, .34, .15, .01], 'tbn': ['Brass__Tenor Trombone__stac', 24, .09, .3, .3, .15, .01], 'tuba': ['Brass__Tuba__stac', 24, .12, .15, .22, .15, .01], 'timp': ['Percussion__Timpani', None, .15, .1, .4, 1.2, 0],
}
DRUM = { # 高さのない打楽器: [ファイル名にふくむ文字, 大きさ, 左右, 響き]
    'shaker': ["Camo's Shaker__shake", .034, .5, .1], 'snare': ['snare__drum1__snare1_p', .042, -.1, .2], 'snaref': ['snare__drum1__snare1_mp_[12]', .065, -.1, .25], 'kick': ['drums__bass__bdrum_muted_mp', .1, 0, .12], 'boom': ['drums__bass__bdrum_mp', .17, 0, .3],
    'tamb': ['tambourine_[Dd]own', .05, .45, .24], 'wood': ['wood_click_mp', .06, -.5, .26], 'wood2': ['wood_click_f2', .06, -.4, .26], 'tri': ['triangle1_hit_mp$', .026, -.55, .4], 'trim': ['triangle1_hit_mp_muted', .022, -.55, .3],
    'chime': ['windchimes_asc1', .03, -.2, .4], 'cym': ['crash_hit_mp_loose', .07, .1, .35], 'swell': ['susp_hit_softmall_roll2_cresc', .05, .1, .3], 'susp': ['susp_hit_softmall_mp', .04, .2, .4],
}
SLOW = {'vln': .85, 'vla': .8, 'vc': .8, 'oboe': .5, 'flute': .4, 'clar': .4, 'horn': .4, 'picc': .4, 'tpt': .3} # ゆっくり立ち上がる録音は、音が育った所から使う（拍に遅れて聞こえないように）
def slow_rms(x, sec): h = int(sec * SR / 2); c = np.concatenate([[0], np.cumsum(x.astype('f8') ** 2)]); i = np.arange(len(x)); a, b = np.maximum(0, i - h), np.minimum(len(x), i + h); return np.sqrt((c[b] - c[a]) / (b - a))
def load(p, grown=0):
    x = np.fromfile(p, '<f4'); pk = np.abs(x).max(); on = int(np.argmax(np.abs(x) > pk * .05)); x = x[max(0, on - 90):]
    if grown: e = slow_rms(x[:SR * 2], .034); x = x[int(np.argmax(e > np.median(e[SR // 2:]) * grown)):].copy(); q = slow_rms(x, .25); x /= (q + np.median(q) * .1) ** .75; z = int(.035 * SR); x[:z] *= np.sin(np.linspace(0, np.pi / 2, z)) ** 2
    return x
def level(x): n = int(.35 * SR); w = x[:n * 3]; r = [np.sqrt(np.mean(w[i:i + n // 2] ** 2)) for i in range(0, max(1, len(w) - n // 2), n // 4)]; return max(r)
def pitch(x, guess): # 本当の高さを測る。低い音は2倍・3倍の音からも見る
    w = x[int(.05 * SR):int(.05 * SR) + 65536]; X = np.abs(np.fft.rfft(w * np.hanning(len(w)), 1 << 19)); fr = SR / (1 << 19); c = np.arange(-.7, .7, .01); s = np.zeros(len(c))
    for h in (1, 2, 3, 4): i = (440 * 2 ** ((guess + c - 69) / 12) * h / fr).astype(int); s += np.maximum.reduce([X[i], X[i + 1], X[i - 1]]) / X.max()
    return guess + c[int(np.argmax(s))]
files = sorted(glob.glob(os.path.join(SRC, '*.f32'))); cache = {}
def bank(k):
    if k in cache: return cache[k]
    pre, shift = INST[k][:2]; out = {}
    for p in files:
        n = os.path.basename(p)[:-4]
        if not n.startswith(pre + '__'): continue
        m = re.search(r'_([A-G]#?)(\d)(_|$)', n); x = load(p, SLOW.get(k, 0))
        if shift is None: w = x[4000:69536]; X = np.abs(np.fft.rfft(w * np.hanning(len(w)), 1 << 18)); fr = SR / (1 << 18); a, b = int(60 / fr), int(220 / fr); real = 69 + 12 * np.log2((a + np.argmax(X[a:b])) * fr / 440); key = round(real)
        else: key = NAME[m[1]] + 12 * int(m[2]) + shift; real = pitch(x, key)
        out.setdefault(key, []).append((x / level(x), real))
    cache[k] = out; return out
class Song:
    def __init__(s, bpm, bars, swing=.54, loop=True): s.b = 60 / bpm; s.bars = bars; s.len = s.b * 4 * bars; s.loop = loop; s.sw = swing; s.n = int((s.len + 5) * SR); s.stem = {}; s.turn = {}
    def buf(s, st): return s.stem.setdefault(st, [np.zeros((2, s.n)), np.zeros((2, s.n))])
    def at(s, beat): i = np.floor(beat); f = beat - i; f = f * 2 * s.sw if f < .5 else s.sw + (f - .5) * 2 * (1 - s.sw); return (i + f) * s.b # 8分音符を、ほんの少しはねさせる
    def mix(s, st, y, t, pan, wet):
        dry, rev = s.buf(st); i = int(round(t * SR))
        if i < 0: i += int(s.len * SR) if s.loop else -i
        y = y[:max(0, s.n - i)]; a = (pan + 1) * np.pi / 4; lr = np.array([np.cos(a), np.sin(a)])[:, None] * y; dry[:, i:i + len(y)] += lr; rev[:, i:i + len(y)] += lr * wet
    def play(s, st, k, m, beat, beats, vel=1.0):
        while k in ('glock', 'picc') and m < 79: m += 12 # この2つは、高い音しか出ない
        bk = bank(k); near = min(bk, key=lambda q: (abs(q - m), q)); alt = bk[near]; j = s.turn[k, near] = s.turn.get((k, near), -1) + 1; x, real = alt[j % len(alt)]; _, _, vol, pan, wet, rel, lag = INST[k]
        t = s.at(beat); d = s.at(beat + beats) - t; r = 2 ** ((m - real) / 12); n = int((d + rel) * SR); pos = np.arange(n) * r; pos = pos[pos < len(x) - 2]; i = pos.astype(int); f = pos - i; y = x[i] * (1 - f) + x[i + 1] * f
        e = np.ones(len(y)); h = int(d * SR)
        if h < len(y): e[h:] = np.linspace(1, 0, len(y) - h) ** 2
        else: q = min(len(y), 2000); e[-q:] *= np.linspace(1, 0, q)
        s.mix(st, y * e * vol * vel * (1 + rng.uniform(-.07, .07)), t - lag + rng.uniform(-.006, .006), pan, wet)
    def hit(s, st, k, beat, vel=1.0, cut=None):
        pat, vol, pan, wet = DRUM[k]; ps = [p for p in files if re.search(pat, os.path.basename(p)[:-4])]; assert ps, k; j = s.turn[k] = s.turn.get(k, -1) + 1; q = cache.setdefault(ps[j % len(ps)], None)
        if q is None: q = load(ps[j % len(ps)]); q = cache[ps[j % len(ps)]] = q / (np.abs(q).max() * .25)
        y = q[:int((cut or 4) * SR)].copy(); z = min(len(y), 3000); y[-z:] *= np.linspace(1, 0, z); s.mix(st, y * vol * vel, s.at(beat) + rng.uniform(-.004, .004), pan, wet)
    def done(s):
        out = {}; n = int(1.5 * SR); t = np.arange(n) / SR; ir = rng.normal(size=(2, n)) * np.exp(-t * 4.6); F = np.fft.rfftfreq(n, 1 / SR); ir = np.fft.irfft(np.fft.rfft(ir) * (F > 180) / (1 + (F / 3800) ** 2), n); ir[:, :int(.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)) # 小さなホールの響き
        for st, (dry, rev) in s.stem.items():
            N = 1 << int(np.ceil(np.log2(s.n + n))); y = dry + np.fft.irfft(np.fft.rfft(rev, N) * np.fft.rfft(ir, N), N)[:, :s.n]
            if s.loop: L = int(round(s.len * SR)); z = y[:, :L].copy(); tail = y[:, L:]; z[:, :tail.shape[1]] += tail; y = z # 終わりの響きを、頭に重ねる
            out[st] = y
        return out
# ---- 楽譜: 32小節。[低い音, 和音, ふし8つ（0=のばす、-1=休み）] ----
C, G, Am, F, Em, Dm = [48, [60, 64, 67]], [43, [59, 62, 67]], [45, [57, 60, 64]], [41, [57, 60, 65]], [40, [59, 64, 67]], [50, [57, 62, 65]]
n = lambda ch, *m: (ch[0], ch[1], m)
A1 = [n(C, 76, 0, 79, 0, 76, 0, 72, 0), n(G, 74, 0, 0, 0, 67, 0, 0, 0), n(Am, 72, 0, 76, 0, 81, 0, 79, 0), n(F, 77, 0, 0, 0, -1, 0, 69, 0), n(C, 79, 0, 76, 0, 72, 0, 76, 0), n(F, 81, 0, 79, 0, 77, 0, 81, 0), n(G, 79, 0, 74, 0, 71, 0, 74, 0), n(G, 79, 0, 0, 0, -1, 0, 0, 0)]
A2 = [n(C, 76, 0, 79, 0, 76, 0, 72, 0), n(G, 74, 0, 0, 71, 67, 0, 0, 0), n(Am, 72, 0, 76, 0, 81, 0, 79, 0), n(F, 77, 0, 0, 0, -1, 0, 81, 0), n(C, 79, 0, 76, 0, 72, 0, 76, 0), n(G, 74, 0, 77, 0, 79, 0, 71, 0), n(C, 72, 0, 0, 0, 76, 0, 79, 0), n(C, 84, 0, 0, 0, -1, 0, 0, 0)]
B = [n(F, 81, 0, 0, 81, 79, 0, 77, 0), n(G, 79, 0, 0, 77, 74, 0, 71, 0), n(Em, 76, 0, 0, 79, 83, 0, 79, 0), n(Am, 84, 0, 83, 0, 81, 0, 0, 0), n(F, 77, 0, 81, 0, 84, 0, 81, 0), n(G, 83, 0, 79, 0, 74, 0, 77, 0), n(C, 76, 0, 0, 0, 79, 0, 0, 0), n(C, 72, 0, 0, 0, -1, 0, 0, 0)]
D = [n(Am, 81, 0, 76, 0, 72, 0, 76, 0), n(Em, 79, 0, 76, 0, 71, 0, 76, 0), n(F, 77, 0, 72, 0, 69, 0, 72, 0), n(C, 76, 0, 0, 0, -1, 0, 67, 0), n(Dm, 74, 0, 77, 0, 81, 0, 77, 0), n(G, 79, 0, 77, 0, 74, 0, 71, 0), n(C, 72, 0, 76, 0, 79, 0, 76, 0), n(G, 74, 0, 0, 0, -1, 0, 0, 0)]
def line(bar): # ふしを (拍, 長さ, 高さ) に
    m = bar[2]; out = []
    for k in range(8):
        if m[k] > 0:
            l = 1
            while k + l < 8 and m[k + l] == 0: l += 1
            out.append((k / 2, l / 2, m[k]))
    return out
def below(m, ch, gap=3): # ふしの下につける、和音の中の音
    return max(q + 12 * o for q in ch for o in range(-3, 4) if q + 12 * o <= m - gap)
def tones(ch, lo, k): # 和音の音を下から並べて、k 番目
    a = sorted(q + 12 * o for q in ch for o in range(-3, 5) if q + 12 * o >= lo); return a[k]
def lead(s, st, ks, bar, b0, up=0, vel=1, legato=.96):
    for b, l, m in line(bar):
        for k, v in ks: s.play(st, k, m + up, b0 + b, l * legato, vel * v)
def second(s, st, k, bar, b0, up=0, vel=.7):
    for b, l, m in line(bar): s.play(st, k, below(m, bar[1]) + up, b0 + b, l * .95, vel)
def pad(s, st, bar, b0, vel=1, hi=True, beats=4): # 弦の和音。ひとつながりに聞こえるよう、少し重ねる
    a = sorted(bar[1]); s.play(st, 'vc', bar[0] if bar[0] >= 43 else bar[0] + 12, b0, beats * .99, vel * .8); s.play(st, 'vla', a[0], b0, beats * .99, vel * .7); s.play(st, 'vla', a[1], b0, beats * .99, vel * .6)
    if hi: s.play(st, 'vln', a[2], b0, beats * .99, vel * .6); s.play(st, 'vln', a[0] + 12, b0, beats * .99, vel * .45)
def sprinkle(s, st, k, bar, b0, lo, vel=1): # ふしが休む所に入る、かけあがり
    for i in range(6): s.play(st, k, tones(bar[1], lo, i), b0 + 2 + i * .25, .4, vel * (.65 + i * .07))
def oompah(s, st, bar, b0, vel=1, ks=('vlnp', 'vlap')):
    low, ch, _ = bar; lo = low - 12 if low >= 45 else low; s.play(st, 'bass', lo, b0, 1.3, vel); s.play(st, 'bass', lo + 7 if lo + 7 <= 50 else lo - 5, b0 + 2, 1.2, vel * .85)
    for b in (1, 3):
        for i, q in enumerate(sorted(ch)): s.play(st, ks[i % 2], q, b0 + b, .5, vel * .8)
def rhythm(s, st, b0, part, last): # 走っている間のリズム隊。シュッシュッに合わせて、軽く
    for i in range(8): s.hit(st, 'shaker', b0 + i / 2, 1 if i % 2 else .6, .2)
    for b, v in ((0, 1), (2, .8)): s.hit(st, 'kick', b0 + b, v)
    for b in (1, 3): s.hit(st, 'snaref', b0 + b, .8); s.hit(st, 'snare', b0 + b + .5, .7)
    for b in (.5, 1.75, 2.5, 3.75): s.hit(st, 'snare', b0 + b, .5)
    if part in 'bc': s.hit(st, 'tamb', b0 + 1, .7); s.hit(st, 'tamb', b0 + 3, .9)
    if part == 'd': [s.hit(st, 'wood' if i % 2 else 'wood2', b0 + b, .8) for i, b in enumerate((0, .5, 1, 2, 2.5, 3))]
    if part == 'a': s.hit(st, 'tri', b0, .8); s.hit(st, 'trim', b0 + 2, .8)
    if last: [s.hit(st, 'snaref', b0 + 3 + i * .25, .5 + i * .15) for i in range(4)]
def day():
    s = Song(108, 32); base, go = 'base', 'go'
    for i, bar in enumerate(A1 + A2 + B + D):
        b0, sec, k = i * 4, i // 8, i % 8; part = 'abcd'[sec]; rest = -1 in bar[2]; ch = sorted(bar[1]); oompah(s, base, bar, b0, .95 if sec != 2 else .8)
        rhythm(s, go, b0, part, k == 7); s.play(go, 'tuba', bar[0] - 12 if bar[0] >= 45 else bar[0], b0, .5, .5); s.play(go, 'bsn', bar[0], b0, .5, .7); s.play(go, 'bsn', bar[0] + 7, b0 + 2, .5, .6)
        for b in (.5, 1.5, 2.5, 3.5): s.play(go, 'marimba', ch[int(b) % 3] + 12, b0 + b, .4, .42) # 走ると、木琴がころころ入る
        if sec == 0:
            lead(s, base, [('flute', 1), ('glock', .5)], bar, b0)
            if k >= 4: pad(s, base, bar, b0, .6, False); second(s, base, 'clar', bar, b0, 0, .5)
            if rest: sprinkle(s, base, 'harp', bar, b0, 60)
            elif k % 2 == 0: [s.play(base, 'clstac', q + 12, b0 + b, .3, .5) for b, q in ((1.5, ch[1]), (3.5, ch[2]))]
        if sec == 1:
            lead(s, base, [('clar', 1.05), ('flute', .55)], bar, b0); second(s, base, 'oboe', bar, b0, 0, .6); pad(s, base, bar, b0, .75)
            for j in range(8): s.play(base, 'harp', tones(bar[1], 55, [0, 1, 2, 3, 4, 3, 2, 1][j]), b0 + j / 2, .5, .5)
            if rest: sprinkle(s, base, 'xylo', bar, b0, 72, .9)
        if sec == 2:
            lead(s, base, [('vln', 1.35), ('flute', .4)], bar, b0); lead(s, base, [('vc', .55)], bar, b0, -12); pad(s, base, bar, b0, .6, False)
            s.play(base, 'horn', ch[2], b0, 1.9, .7); s.play(base, 'horn', ch[1], b0 + 2, 1.9, .7); s.play(base, 'horn', ch[0], b0, 3.8, .5)
            for j in range(8): s.play(base, 'harp', tones(bar[1], 60, [0, 2, 1, 3, 2, 4, 3, 1][j]), b0 + j / 2, .5, .45)
            if rest or k in (3, 6): [s.play(base, 'glock', tones(bar[1], 79, j % 4), b0 + 2.5 + j * .25, .4, .6) for j in range(4)]
        if sec == 3:
            lead(s, base, [('oboe', .95), ('marimba', .6)], bar, b0); second(s, base, 'clar', bar, b0, 0, .5)
            [s.play(base, 'flstac', q + 12, b0 + b, .3, .7) for b, q in ((.5, ch[1]), (1.5, ch[2]), (2.5, ch[1]), (3.5, ch[2]))]
            if k >= 4: pad(s, base, bar, b0, .7)
            if k == 3: sprinkle(s, base, 'picc', bar, b0, 79, .7)
            if k == 7: [s.play(base, 'harp', q, b0 + 2 + j * .2, .6, .5 + j * .05) for j, q in enumerate((55, 59, 62, 65, 67, 71, 74, 77, 79, 83))]; s.hit(base, 'chime', b0 + 1, .8, 2.5) # 頭へ戻る合図
    return s
def dusk(): # 夕方: 木管と弦で、あたたかく
    s = Song(94, 16, .52); base, go = 'base', 'go'
    for i, bar in enumerate(A2 + B):
        b0, sec, k = i * 4, i // 8, i % 8; rest = -1 in bar[2]; ch = sorted(bar[1]); low = bar[0] - 12 if bar[0] >= 45 else bar[0]; pad(s, base, bar, b0, .85, sec == 0); s.play(base, 'bass', low, b0, 1.8, .8); s.play(base, 'bass', low + 7, b0 + 2, 1.6, .6)
        for j in range(8): s.play(base, 'harp', tones(bar[1], 52, [0, 1, 2, 3, 4, 3, 2, 1][j]), b0 + j / 2, .5, .6)
        if sec == 0: lead(s, base, [('clar', 1.1)], bar, b0); second(s, base, 'flute', bar, b0, 0, .45)
        else: lead(s, base, [('oboe', .6), ('vln', 1.1)], bar, b0); s.play(base, 'horn', ch[2], b0, 1.9, .75); s.play(base, 'horn', ch[1], b0 + 2, 1.9, .7)
        if rest: sprinkle(s, base, 'glock', bar, b0, 79, .6)
        for j in range(8): s.hit(go, 'shaker', b0 + j / 2, .8 if j % 2 else .45, .2)
        s.hit(go, 'kick', b0, .8); s.hit(go, 'kick', b0 + 2.5, .5); s.hit(go, 'tri', b0 + 3, .7); s.hit(go, 'wood', b0 + 1, .6); s.hit(go, 'wood2', b0 + 1.5, .4); s.play(go, 'bsn', bar[0], b0, .5, .6); s.play(go, 'bsn', bar[0] + 7, b0 + 2, .5, .5)
        for b, q in ((1, 0), (1.5, 1), (3, 2), (3.5, 1)): s.play(go, 'vlnp', ch[q] + 12, b0 + b, .4, .6)
    return s
def night(): # 夜: 鉄琴とハープ。うしろで弦が小さく
    s = Song(76, 16, .5); st = 'base'
    for i, bar in enumerate(A1 + D):
        b0, sec, k = i * 4, i // 8, i % 8; pad(s, st, bar, b0, .8, False); lead(s, st, [('glock', .85)], bar, b0, 12 if sec == 0 else 0); low = bar[0] - 12 if bar[0] >= 45 else bar[0]; s.play(st, 'bass', low, b0, 2.5, .5)
        lead(s, st, [('flute', .6) if sec else ('harp', .55)], bar, b0, 0 if sec else 0)
        for j in range(4): s.play(st, 'harp', tones(bar[1], 52, [0, 2, 3, 1][j]), b0 + j, 1, .6)
        if sec: s.play(st, 'horn', sorted(bar[1])[1], b0, 3.8, .4)
        if -1 in bar[2]: [s.play(st, 'clar', tones(bar[1], 64, 2 - j), b0 + 2 + j * .5, .5, .4) for j in range(3)]
    return s
def party(): # おいわい: ファンファーレから、全員で。12秒
    s = Song(126, 6, .5, False); st = 'base'
    for b, m in ((0, 67), (.33, 67), (.67, 67), (1, 72), (2, 76), (2.67, 72), (3, 76)): [s.play(st, 'tpstac' if b not in (1, 2, 3) else 'tpt', q, b, .9 if b in (1, 2, 3) else .3, v) for q, v in ((m, 1.1), (below(m, [60, 64, 67]), .8))]; s.play(st, 'tbn', m - 12, b, .4, .8)
    for b in range(0, 8): s.play(st, 'timp', 43 if b % 2 else 48, b / 2, .5, .7 + b * .05)
    s.hit(st, 'swell', 1.2, 1, 1.6); s.hit(st, 'boom', 4, 1); s.hit(st, 'cym', 4, 1)
    for i, bar in enumerate([A2[0], B[0], (43, [59, 62, 67], (79, 0, 77, 0, 74, 0, 83, 0)), None]):
        b0 = 4 + i * 4
        if bar: lead(s, st, [('tpt', .9), ('vln', .9), ('picc', .6), ('xylo', .8)], bar, b0); second(s, st, 'tpt', bar, b0, 0, .6); lead(s, st, [('horn', .8)], bar, b0, -12); oompah(s, st, bar, b0, 1.1); rhythm(s, st, b0, 'b', i == 2); pad(s, st, bar, b0, .8)
        if bar: [(s.play(st, 'tbn', q, b0 + b, .4, .55), s.play(st, 'tuba', bar[0] - 12 if bar[0] >= 45 else bar[0], b0 + b - 1, .5, .8)) for b in (1, 3) for q in bar[1]]; [s.play(st, 'timp', 48 if i < 1 else 43, b0 + b, .8, .7) for b in (0, 2)]
    for b, d in ((16, .4), (17, .4), (18, 3.6)): # ジャン、ジャン、ジャーン
        for k, q, v in (('tpt', 84, .9), ('tpt', 79, .8), ('tpt', 76, .7), ('horn', 72, .9), ('horn', 67, .8), ('tbn', 60, .8), ('tbn', 55, .7), ('tuba', 36, 1), ('vln', 84, 1), ('vln', 76, .8), ('vla', 67, .8), ('vc', 48, 1), ('picc', 91, .5), ('glock', 96, 1)): s.play(st, k, q, b, d, v)
        s.play(st, 'timp', 48, b, 1, 1); s.hit(st, 'boom', b, .9)
    s.hit(st, 'cym', 18, 1.2); [s.play(st, 'glock', q, 18 + j * .25, .6, .8) for j, q in enumerate((84, 88, 91, 96, 100, 103))]; [s.play(st, 'timp', 48, 18.5 + j / 6, .3, .35 + j * .03) for j in range(14)]
    return s
def bye(): # おしまい: ハープと鉄琴と弦で、そっと閉じる。6秒
    s = Song(80, 2, .5, False); st = 'base'
    for b, m in ((0, 76), (.75, 74), (1.5, 72), (2.25, 67), (3.5, 69), (4.25, 71), (5, 72)): d = 2.5 if b == 5 else .75; s.play(st, 'glock', m + 12, b, d, .8); s.play(st, 'flute', m, b, d, .7); s.play(st, 'harp', m, b, d, .8)
    for b, d, bar in ((0, 3.4, C), (3.5, 1.45, G), (5, 2.6, C)): pad(s, st, bar, b, .9, True, d); [s.play(st, 'harp', tones(bar[1], 48, j), b + j * .3, 1, .6) for j in range(5)]
    s.hit(st, 'chime', 5, .7, 3); return s
ALL = {'day': day, 'dusk': dusk, 'night': night, 'party': party, 'bye': bye}
for name in sys.argv[3:] or ALL: # くり返す曲は、頭と終わりに0.5秒ずつ、つながる先の音をつけておく（圧縮で前後に入るすき間を避けて、ぴったりつなぐため）
    s = ALL[name](); got = s.done(); pk = max(np.abs(sum(y for y in got.values())).max(), 1e-9); rms = np.sqrt((got['base'] ** 2).mean()); gain = min(.1 / rms, 2.2 / pk) # 曲ごとの大きさをそろえる
    for st, y in got.items():
        y = np.tanh(y * gain * .9) / .9 if name != 'x' else y; h = SR // 2
        if s.loop: y = np.concatenate([y[:, -h:], y, y[:, :h]], 1)
        if st == 'go': y = y.mean(0, keepdims=True) * 1.2
        p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(len(y)), '-i', '-', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '40k' if st == 'go' else '64k', os.path.join(OUT, f'{name}-{st}.mp3')], input=y.T.astype('<f4').tobytes(), check=True)
        print(f"{name}-{st}: くり返し{s.len:.3f}秒 最大{np.abs(y).max():.2f} 平均{20 * np.log10(np.sqrt((y ** 2).mean())):.1f}dB {os.path.getsize(os.path.join(OUT, f'{name}-{st}.mp3')) // 1024}KB")
