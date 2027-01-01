#!/usr/bin/env node
// games/ の中の遊べるHTMLだけを _site/ に集め、スマホで開く一覧を作る。docs/（記録）は含めない。
import fs from 'node:fs';
import path from 'node:path';

const OUT = '_site';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#fdf3dc"/><circle cx="256" cy="256" r="150" fill="#e4572e"/><circle cx="205" cy="200" r="28" fill="#fff" fill-opacity=".5"/></svg>`;
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const games = fs.existsSync('games') ? fs.readdirSync('games', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : [];
const cards = [];
for (const name of games) {
  const src = path.join('games', name);
  const proto = path.join(src, 'proto');
  const files = [
    ...(fs.existsSync(path.join(src, 'index.html')) ? ['index.html'] : []),
    ...(fs.existsSync(proto) ? fs.readdirSync(proto).filter((f) => f.endsWith('.html')).sort().map((f) => `proto/${f}`) : []),
  ];
  if (!files.length) continue;
  const brief = path.join(src, 'docs', '0-brief.md');
  const raw = fs.existsSync(brief) ? fs.readFileSync(brief, 'utf8').match(/^- 仮の名前: *(.+)$/m)?.[1].trim() : '';
  const title = raw && !raw.includes('〔') ? raw : name;
  const links = files.map((f) => {
    const id = f === 'index.html' ? '' : f.replace(/^proto\//, '').replace(/\.html$/, '');
    const dest = path.join(OUT, name, id);
    fs.mkdirSync(dest, { recursive: true });
    const label = id ? `試作 ${id}` : '完成版';
    const html = fs.readFileSync(path.join(src, f), 'utf8');
    const orientation = html.match(/<meta name="game-orientation" content="(landscape|portrait)">/)?.[1]; // 向きを決めているゲームだけ
    const own = path.join(src, 'icon.png'), png = fs.existsSync(own); // ゲーム専用のアイコン（512×512）があれば使う
    if (png) fs.copyFileSync(own, path.join(dest, 'icon.png')); else fs.writeFileSync(path.join(dest, 'icon.svg'), ICON);
    fs.writeFileSync(path.join(dest, 'manifest.webmanifest'), JSON.stringify({ name: id ? `${title}（${label}）` : title, short_name: title, start_url: './', scope: './', display: 'fullscreen', ...(orientation && { orientation }), background_color: '#fdf3dc', theme_color: '#fdf3dc', icons: [png ? { src: 'icon.png', sizes: '512x512', type: 'image/png' } : { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }] }));
    const head = `<meta name="robots" content="noindex"><link rel="manifest" href="manifest.webmanifest">${png ? '<link rel="icon" href="icon.png"><link rel="apple-touch-icon" href="icon.png">' : '<link rel="icon" href="icon.svg">'}`;
    fs.writeFileSync(path.join(dest, 'index.html'), html.replace(/<head>/i, () => `<head>${head}`));
    return `<a href="${encodeURIComponent(name)}/${id ? encodeURIComponent(id) + '/' : ''}">${esc(label)}</a>`;
  });
  cards.push(`<section><h2>${esc(title)}</h2>${links.join('')}</section>`);
}
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>ゲーム一覧</title><style>body{font:17px/1.6 system-ui,sans-serif;margin:24px auto;max-width:560px;padding:0 20px;color:#2b2b2b;background:#fdf3dc}h1{font-size:22px}h2{font-size:18px;margin:28px 0 8px}a{display:block;padding:14px 18px;margin:8px 0;border-radius:12px;background:#fff;color:#1f5f80;text-decoration:none}</style><h1>ゲーム一覧</h1>${cards.join('') || '<p>まだ遊べるゲームがありません。</p>'}<p>更新: ${esc(new Date().toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' }))}</p></html>`);
console.log(`${cards.length} 本のゲームを ${OUT}/ にまとめました。`);
