/* ========== 画面の部品。試作 a と c で共通 ========== */
const UI = (() => {
  const g = KIT.g, FONT = 'system-ui, -apple-system, "Hiragino Sans", "Noto Sans JP", sans-serif';
  const INK = '#f4ecd8', DIM = '#a9b0cc', GOLD = '#ffc857', GO = '#3fa66a', BAD = '#ff8f70';
  function text(s, x, y, size, color = INK, align = 'left', bold = false, max) { g.font = `${bold ? 700 : 500} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; if (max) g.fillText(s, x, y, max); else g.fillText(s, x, y); }
  function wrap(s, x, y, width, size, line, color, align = 'left') { g.font = `500 ${size}px ${FONT}`; const rows = ['']; for (const ch of s) { if (rows.at(-1) && g.measureText(rows.at(-1) + ch).width > width && !'。、'.includes(ch)) rows.push(''); rows[rows.length - 1] += ch; } rows.forEach((r, i) => text(r, x, y + i * line, size, color, align)); return rows.length; }
  function box(x, y, w, h, r, fill, stroke, lw = 2) { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } }
  function button(r, label, sub, color = GO, press = 0) { box(r.x, r.y + 5, r.w, r.h - 5, 16, '#0006'); box(r.x, r.y + press * 4, r.w, r.h - 5, 16, color); const cy = r.y + press * 4 + (r.h - 5) / 2; text(label, r.x + r.w / 2, sub ? cy - 9 : cy, 21, '#fff', 'center', true); if (sub) text(sub, r.x + r.w / 2, cy + 15, 13, '#fffc', 'center'); }
  // 夜の町。走った分だけ流れる
  function night(shift, ground) {
    const { w, h } = KIT, sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#0f1530'); sky.addColorStop(1, '#2a2f5c'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) KIT.circle((i * 137.5) % w, (i * 71.3) % (ground * 0.8), i % 7 ? 0.8 : 1.5, '#fff8');
    for (const [deep, far, tint] of [[0.35, 1.5, '#1d2450'], [1, 1, '#161b3d']]) for (let i = -1; i < w / 46 + 2; i++) {
      const k = i + Math.floor((shift * deep) / 46), x = i * 46 - ((shift * deep) % 46), n = Math.abs(Math.sin(k * 12.9898 + deep * 9) * 43758.5) % 1, tall = (22 + n * 46) * far; g.fillStyle = tint; g.fillRect(x, ground - tall, 42, tall);
      if (deep === 1) for (let q = 0; q < 4; q++) if ((n * (97 + q * 31)) % 1 > 0.5) { g.fillStyle = '#ffc85799'; g.fillRect(x + 7 + (q % 2) * 18, ground - tall + 8 + (q >> 1) * 14, 7, 7); }
    }
    g.fillStyle = '#11162f'; g.fillRect(0, ground, w, h - ground);
  }
  const inside = (r, x, y, m = 0) => x >= r.x - m && x <= r.x + r.w + m && y >= r.y - m && y <= r.y + r.h + m;
  const mid = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  return { INK, DIM, GOLD, GO, BAD, text, wrap, box, button, night, inside, mid };
})();
