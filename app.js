{
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

// 対応しているシール。単位はmm。w,h=1面の幅と高さ t,l=上余白と左余白 gx=左右の面の間隔
// シールを増やすときは、ここに1行足す。画面の「シール」の選択肢に加わる
const LABELS = [
  // 面と用紙の寸法、すき間がないことは袋の表示。余白は面が用紙の中央に並ぶとした計算値：(210−91×2)÷2=14、(297−55×5)÷2=11
  { id: 'daiso146', name: 'ダイソー ラベルシール 普通紙 名刺サイズ', rows: 5, w: 91, h: 55, t: 11, l: 14, gx: 0, codes: { 'ダイソー': 'No.146' } },
];
const count = L => L.rows * 2;
const rect = (L, i) => ({ x: L.l + (i % 2) * (L.w + L.gx), y: L.t + (i >> 1) * L.h });

// 住所ファイルはこのツール専用（hagaki-print とは共有しない）。シートの構成と列は hagaki-print と同じ
const SHEETS = {
  '送り先': ['姓', '名', 'フリガナ', '敬称', '連名1', '連名2', '連名3', '連名4', '郵便番号', '住所1', '住所2', '会社名', '部署役職', '差出人No', '印刷', 'メモ'],
  '差出人': ['No', '姓', '名', 'フリガナ', '連名1', '連名2', '連名3', '連名4', '郵便番号', '住所1', '住所2', '会社名', '部署役職', 'メモ'],
};
const SAMPLE = {
  '送り先': [
    '山田,太郎,ヤマダ タロウ,様,花子,健,,,106-0032,東京都港区六本木1-1,サンプルマンション101,,,,○,大学の友人',
    '鈴木,健,スズキ ケン,様,,,,,,東京都港区赤坂1-1,,,,1,○,郵便番号を確認する',
    '高橋,由美,タカハシ ユミ,様,,,,,150-0001,東京都渋谷区神宮前1-1,見本ハイツ203,,,,○,',
    '伊藤,誠,イトウ マコト,様,,,,,100-0005,東京都千代田区丸の内1-1,見本ビル12階,見本商事株式会社,営業部 部長,2,○,取引先',
    '渡辺,京子,ワタナベ キョウコ,様,,,,,231-0023,神奈川県横浜市中区山下町1-1,,,,,○,',
    '中村,翔,ナカムラ ショウ,様,彩,,,,530-0001,大阪府大阪市北区梅田1-1,サンプルタワー2405,,,,○,',
    '小林,恵,コバヤシ メグミ,先生,,,,,460-0008,愛知県名古屋市中区栄1-1,,,,,○,恩師',
    '加藤,千尋,カトウ チヒロ,様,,,,,060-0001,北海道札幌市中央区北一条西6-6,,,,,×,今年は送らない',
    '吉田,大輔,ヨシダ ダイスケ,様,麻衣,湊,,,980-0021,宮城県仙台市青葉区中央1-1,見本レジデンス502,,,,○,',
    '佐々木,亮,ササキ リョウ,様,,,,,730-0031,広島県広島市中区紙屋町1-1,サンプルビル3階,サンプル設計事務所,,2,○,取引先',
    '松本,さくら,マツモト サクラ,様,,,,,650-0021,兵庫県神戸市中央区三宮町1-1,,,,,○,',
    '井上,拓也,イノウエ タクヤ,様,,,,,810-0001,福岡県福岡市中央区天神1-1,見本コーポ305,,,,○,',
    ',,,御中,,,,,900-0015,沖縄県那覇市久茂地1-1,見本ビル8階,株式会社サンプルロジスティクス,オペレーションチーム,2,○,資料の送付先',
  ],
  '差出人': [
    '1,佐藤,一郎,サトウ イチロウ,美咲,,,,105-0011,東京都港区芝公園1-1,,,,家族',
    '2,佐藤,一郎,サトウ イチロウ,,,,,160-0023,東京都新宿区西新宿1-1,サンプルビル5階,見本デザイン株式会社,代表,仕事用',
  ],
};
// 新しく作るシートに入れる入力例。印刷列を「×」にして、消し忘れても印刷対象にならないようにする
const TEMPLATE = {
  '送り先': [
    '見本,太郎,ミホン タロウ,様,,,,,530-0001,大阪府大阪市北区梅田1-1,見本ハイツ101,,,,×,個人あての入力例。書き換えるか行を消す',
    ',,,御中,,,,,100-0005,東京都千代田区丸の内1-1,見本ビル8階,見本株式会社,営業チーム,,×,会社あての入力例。姓と名は空にする',
  ],
  '差出人': ['1,見本,一郎,ミホン イチロウ,,,,,100-0001,東京都千代田区千代田1-1,,,,入力例。自分の住所に書き換える'],
};
const COLS = [...new Set(Object.values(SHEETS).flat())], MATES = COLS.filter(c => c.startsWith('連名'));
const table = o => Object.entries(o).flatMap(([s, a]) => a.map((l, i) => { const v = l.split(','), r = { _s: s, _n: i + 2 }; for (const c of COLS) r[c] = v[SHEETS[s].indexOf(c)] ?? ''; return r; }));
const no = v => String(v ?? '').normalize('NFKC').trim();
const dig = z => String(z ?? '').normalize('NFKC').replace(/\D/g, '');
const fmt = z => { const d = dig(z); return d.length === 7 ? d.slice(0, 3) + '-' + d.slice(3) : String(z ?? '').trim(); };

// 配置を覚えるための識別子。行番号だと、シートの並べ替えで別の人を印刷してしまうため、名前から作る。
// 名前そのものは保存しない。同じ名前の行があるときだけ、住所も使って区別する
const code = s => { let a = 5381, b = 52711; for (const c of s) { const n = c.codePointAt(0); a = Math.imul(a, 33) ^ n; b = Math.imul(b, 31) + n; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const ident = R => {
  const who = r => [r._s, r['姓'], r['名'], r['会社名'], r['部署役職']].join('|'), full = r => [who(r), dig(r['郵便番号']), r['住所1'], r['住所2']].join('|');
  const tally = f => R.reduce((m, r) => m.set(f(r), (m.get(f(r)) ?? 0) + 1), new Map()), W = tally(who), seen = new Map();
  for (const r of R) { let k = W.get(who(r)) > 1 ? full(r) : who(r); const n = (seen.get(k) ?? 0) + 1; seen.set(k, n); if (n > 1) k += '|' + n; r._k = code(k); }
  return R;
};
let rows = [];
const find = k => rows.find(r => r._k === k);
const name = r => `${r['姓']} ${r['名']}`.trim() || r['会社名'] || '（名前なし）';
const kei = r => r._s === '差出人' ? '' : r['敬称'] || (r['姓'] || r['名'] ? '様' : '御中');

// 日本郵便の全国データ。毎月の更新を1か所で済ませるため、hagaki-print のリポジトリのものを読む
const ZIP = 'https://raw.githubusercontent.com/yuduy/hagaki-print/main/zip.txt';
const Z = { by: new Map(), name: new Map(), list: [], ok: false };
// 表記の違いをそろえる（1文字ずつの置き換えなので、長さは変わらない）
const N = s => String(s).normalize('NFKC').replace(/[ヶケが]/g, 'ケ').replace(/[一二三四五六七八九]/g, c => '一二三四五六七八九'.indexOf(c) + 1);
const zipLoad = async () => {
  const res = await fetch(ZIP); if (!res.ok) throw new Error();
  const add = (m, k, v) => { const a = m.get(k); a ? a.push(v) : m.set(k, [v]); };
  for (const l of (await res.text()).split('\n')) {
    const [pref, city, T] = l.split('\t'); if (!T) continue;
    for (const n of [pref + city, city]) add(Z.name, N(n), { pref, city, town: '', area: true, full: pref + city, nf: N(pref + city) });
    for (const x of T.split(',')) {
      const d = { z: x.slice(0, 7), pref, city, town: x.slice(7) }; d.full = pref + city + d.town; d.nf = N(d.full);
      add(Z.by, d.z, d); Z.list.push(d);
      if (d.town) { add(Z.name, d.nf, d); add(Z.name, N(city + d.town), d); }
    }
  }
  Z.ok = true; for (const r of rows) delete r._e;
};
// 住所の先頭と最も長く一致する町域。町域がなければ市区町村（area）
const exact = a => { const n = N(a); for (let l = Math.min(n.length, 45); l > 1; l--) { const ds = Z.name.get(n.slice(0, l)); if (ds) return { ds, len: l, area: !!ds[0].area }; } return null; };
const byZip = z => Z.by.get(dig(z)) ?? [];
const guess = a => {
  const e = exact(a); if (e && !e.area) return e.ds;
  const n = N(a).trim(); return n.length < 3 ? [] : Z.list.filter(d => d.town && (d.nf.startsWith(n) || N(d.city + d.town).startsWith(n)));
};
const clash = (z, a) => {
  if (!Z.ok) return false;
  const e = exact(a), B = byZip(z);
  if (!B.length) return !!e && z[3] !== '8'; // 下4桁が8で始まる番号は、大口事業所の個別番号の可能性がある
  if (!e) return !B.some(b => N(a).includes(N(b.town || b.city)));
  return !e.ds.some(d => d.z === z || B.some(b => e.area ? b.pref === d.pref && b.city === d.city : b.nf.startsWith(d.nf)));
};
const check = r => {
  const z = dig(r['郵便番号']), a = r['住所1'];
  if (!r['姓'] && !r['名'] && !r['会社名']) return '名前なし';
  if (!z) return a ? '郵便番号なし' : '住所なし';
  if (z.length !== 7) return '桁数の誤り';
  if (!a) return '住所なし';
  return clash(z, a) ? '食い違い' : '';
};
const issue = r => r._e ??= check(r);
const hit = (r, q) => { const n = x => x.normalize('NFKC').toLowerCase(); return !q.trim() || n([name(r), ...COLS.map(c => r[c])].join(' ')).includes(n(q).trim()); };

// Apps Scriptの中では実際のスプレッドシートを使い、それ以外では見本データで動く（模擬）
const LIVE = !!window.google?.script?.run, MK = LIVE ? '' : '（模擬）';
const call = (fn, ...a) => new Promise((ok, ng) => google.script.run.withSuccessHandler(ok).withFailureHandler(ng)[fn](...a));

// 状態。覚えるのは、ファイルのIDと名前、印刷の設定、使用済みの面、配置（識別子だけ）。名前と住所は保存しない
const KEY = 'atena-seal-state', blank = n => ({ s: Array(n).fill(null), used: Array(n).fill(false) });
const first = () => ({ file: null, label: LABELS[0].id, pages: [blank(count(LABELS[0]))], p: 0, i: 0, font: 'mincho', fontn: '', ox: 0, oy: 0, guide: false });
// 利用者ごとの保存場所は1件9KBまでなので、短い形にして保存する
const pack = S => JSON.stringify({ ...S, pages: S.pages.map(p => ({ u: p.used.map(Number).join(''), s: Object.fromEntries(p.s.flatMap((k, i) => k ? [[i, k]] : [])) })) });
const unpack = t => {
  const o = JSON.parse(t), S = { ...first(), ...o }, L = LABELS.find(l => l.id === S.label); if (!L) return { ...first(), file: S.file };
  const n = count(L); S.pages = o.pages.map(p => ({ s: Array.from({ length: n }, (_, i) => p.s[i] ?? null), used: Array.from({ length: n }, (_, i) => p.u[i] === '1') }));
  if (!S.pages.length) S.pages = [blank(n)];
  S.p = Math.min(Math.max(0, S.p | 0), S.pages.length - 1); S.i = Math.min(Math.max(0, S.i | 0), n - 1);
  if (!FONTS.some(f => f[0] === S.font)) S.font = 'mincho';
  return S;
};
let tab = 'set', kind = '送り先', sort = '', time = '', loaded = false, gid = {}, past = [], tt, stt, saved = '';
const picks = new Map(); // 画面で変えた「印刷する」の選択。シートには書かない
const MIN = '"Shippori Mincho","Hiragino Mincho ProN","Yu Mincho",serif';
const FONTS = [['mincho', '明朝', '"Shippori Mincho"'], ['brush', '毛筆', '"Yuji Syuku"'], ['pen', '硬筆', '"Klee One"'], ['gothic', 'ゴシック', '"Zen Kaku Gothic New"'], ['maru', '丸ゴシック', '"Zen Maru Gothic"'], ['own', 'パソコンのフォント名を入力', '']];
let S = first();
try { const t = LIVE ? window.ATENA_BOOT?.state : localStorage.getItem(KEY); if (t) { S = unpack(t); saved = t; } } catch { S = first(); }
const own = () => S.fontn.replace(/["'\\<>&;{}]/g, '').trim();
const face = () => `${S.font === 'own' ? (own() ? `"${own()}"` : FONTS[0][2]) : FONTS.find(f => f[0] === S.font)[2]},${MIN}`;
// 代わりの書体と文字幅が変わらなければ、そのフォントは入っていないとみなす
const has = f => { const x = document.createElement('canvas').getContext('2d'), w = g => { x.font = '40px ' + g; return x.measureText('Wil10mあ、永').width; }; return ['serif', 'monospace'].some(g => w(`"${f}",${g}`) !== w(g)); };
$('font').innerHTML = FONTS.map(f => `<option value="${f[0]}">${f[1]}</option>`).join('');
const seg = () => ['送り先', '差出人'].map(x => `<button data-kind="${x}" aria-pressed="${x === kind}">${x}<small>(${rows.filter(r => r._s === x).length})</small></button>`).join('');
const lab = () => LABELS.find(l => l.id === S.label);
const toast = (s, stay) => { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(tt); if (!stay) tt = setTimeout(() => { $('toast').hidden = true; }, 3500); };
const mark = () => { past.push(JSON.stringify({ label: S.label, pages: S.pages, p: S.p, i: S.i })); if (past.length > 50) past.shift(); };
const placed = k => S.pages.flatMap((p, a) => p.s.flatMap((x, i) => x === k ? [S.pages.length > 1 ? `${a + 1}枚目の${i + 1}` : `${i + 1}`] : []));
const total = () => S.pages.reduce((n, p) => n + p.s.filter(Boolean).length, 0);

// 次の空き。いまの場所より後ろ、次のシート、最後に前へ戻って探す
const next = (p, i) => {
  const n = count(lab()), all = S.pages.length * n, at = p * n + i;
  for (let d = 0; d < all; d++) { const x = (at + d) % all, P = S.pages[Math.floor(x / n)]; if (!P.s[x % n] && !P.used[x % n]) return [Math.floor(x / n), x % n]; }
  return null;
};
const put = k => { // いま選んでいる面に置き、次の空きへ進む。空きがなければシートを足す
  let P = S.pages[S.p];
  if (P.used[S.i]) { const f = next(S.p, S.i); if (f) [S.p, S.i] = f; else { S.pages.push(blank(count(lab()))); S.p = S.pages.length - 1; S.i = 0; } P = S.pages[S.p]; }
  const at = [S.p, S.i]; P.s[S.i] = k;
  const f = next(S.p, S.i); if (f) [S.p, S.i] = f;
  return { at, full: !f };
};
// 面の複数選択。Shiftは前に選んだ面からの範囲、Ctrl（Macは⌘も）は1面ずつ追加・解除。S.i が動いたら1面の選択に戻る
let sel = new Set(), anchor = 0, at = '';
const where = () => [S.label, S.p, S.i].join();
const sync = () => { if (at !== where()) { sel = new Set([S.i]); anchor = S.i; at = where(); } };
const choose = (i, shift, ctrl) => {
  if (shift) { if (!ctrl) sel.clear(); for (let k = Math.min(anchor, i); k <= Math.max(anchor, i); k++) sel.add(k); S.i = i; }
  else if (ctrl) { if (sel.has(i) && sel.size > 1) { sel.delete(i); if (S.i === i) S.i = [...sel].at(-1); } else { sel.add(i); S.i = i; } anchor = i; }
  else { sel = new Set([i]); S.i = anchor = i; }
  at = where();
};
const picked = () => [...sel].sort((a, b) => a - b);
const nums = a => a.reduce((o, i) => { const l = o.at(-1); if (l && l[1] === i - 1) l[1] = i; else o.push([i, i]); return o; }, []).map(([x, y]) => x === y ? `${x + 1}` : y === x + 1 ? `${x + 1}、${y + 1}` : `${x + 1}〜${y + 1}`).join('、');
const addPage = () => { S.pages.push(blank(count(lab()))); S.p = S.pages.length - 1; S.i = 0; };
const waiting = () => rows.filter(r => on(r) && !issue(r) && !placed(r._k).length);

// シール1面の組版。長さはすべてmm
const len = s => [...s].reduce((n, c) => n + (/[ -~]/.test(c) ? .55 : 1), 0);
const text = (r, L) => {
  const W = L.w - 10, k0 = kei(r) && '　' + kei(r), man = r['姓'] || r['名'], out = [];
  const add = (s, max, c = '') => { if (s) { const l = len(s) + (c === 'in' ? 2 : 0), z = Math.max(2.7, Math.min(max, W / l)); out.push({ s, z, c, n: Math.ceil(l * z / W - .01) }); } }; // in: 全角2文字の字下げ
  add(r['郵便番号'] && '〒' + fmt(r['郵便番号']), 3.9); add(r['住所1'], 3.9); add(r['住所2'], 3.7, r['住所1'] && 'in');
  if (man) { add(r['会社名'], 3.7); add(r['部署役職'], 3.4); }
  else { // 個人名がない宛先。会社名を左、「部署＋敬称」を次の行に右揃えで、同じ大きさで置く
    const L2 = r['部署役職'] ? [r['会社名'], r['部署役職'] + k0] : [r['会社名'] + k0], z = Math.max(2.7, Math.min(5.2, ...L2.map((x, i) => W / (len(x) + i * 2))));
    L2.forEach((x, i) => x && out.push({ s: x, z, c: i ? 'e' : '', n: Math.ceil(len(x) * z / W - .01), gap: i ? .6 : 2 }));
  }
  if (man) { // 連名に「小林 葵」のように姓も書くと、その姓で印刷する
    const g = [[r['姓'], r['名']], ...MATES.map(c => r[c].trim()).filter(Boolean).map(x => { const a = x.split(/[ 　]+/); return a.length > 1 ? [a[0], a.slice(1).join('')] : ['', x]; })];
    const w = j => Math.max(...g.map(x => [...x[j]].length)), pad = (x, n) => x + '　'.repeat(n - [...x].length), ws = w(0), wm = w(1);
    const L2 = g.map(([a, b]) => pad(a, ws) + (ws && wm ? '　' : '') + pad(b, wm) + k0), z = Math.min(g.length > 2 ? 5 : 6, (W - 6) / Math.max(...L2.map(len)));
    L2.forEach((s, i) => out.push({ s, z, c: 'n', n: 1, gap: i ? 0 : 2 }));
  }
  const k = Math.min(1, (L.h - 6) / out.reduce((h, o) => h + o.z * 1.3 * o.n + (o.gap || 0), 0)), mm = v => `calc(${(v * k).toFixed(2)}*var(--mm))`;
  return `<div class="t"><div class="b">${out.map(o => `<div class="${o.c}" style="font-size:${mm(o.z)};margin-top:${mm(o.gap || 0)}">${esc(o.s)}</div>`).join('')}</div></div>`;
};
const box = (L, i) => { const { x, y } = rect(L, i), m = v => `calc(${v.toFixed(2)}*var(--mm))`; return `left:${m(x)};top:${m(y)};width:${m(L.w)};height:${m(L.h)};border-radius:${m(L.gx ? 2 : 0)}`; };
const lim = v => Math.max(-10, Math.min(10, +v || 0));
const mini = L => `<span class="mini" aria-hidden="true">${Array.from({ length: count(L) }, (_, i) => { const { x, y } = rect(L, i); return `<i style="left:${x / 2.1}%;top:${y / 2.97}%;width:${L.w / 2.1}%;height:${L.h / 2.97}%"></i>`; }).join('')}</span>`;
const codes = L => Object.entries(L.codes).map(([m, c]) => `${m} ${c.split(' ').join('、')}`).join(' ／ ');
const title = L => `A4・${count(L)}面（${L.w}×${L.h}mm）`;

const drawPrint = () => {
  sync();
  const L = lab(), P = S.pages[S.p], k = P.s[S.i], r = k && find(k), q = $('q').value;
  $('kind').innerHTML = seg();
  $('people').innerHTML = rows.filter(x => x._s === kind && hit(x, q)).map(x => { const a = placed(x._k), e = issue(x);
    return `<div class="per" role="button" tabindex="0" draggable="true" data-put="${x._k}"><b>${esc(name(x))}</b><span class="at">${a.length ? a.join('、') + '番' : ''}</span><small>${e ? `<span class="bad">${e}</span>　` : ''}${esc([x['住所1'], x['会社名'] !== name(x) && x['会社名']].filter(Boolean).join('　'))}</small></div>`; }).join('') || `<p class="pad">${rows.some(x => x._s === kind) ? '条件に合う宛名がありません。' : 'まだ住所がありません。スプレッドシートに書いてから再読み込みしてください。'}</p>`;
  const w = waiting().length, left = rows.filter(r => on(r) && issue(r) && !placed(r._k).length).length, many = sel.size > 1, room = picked().filter(i => !P.s[i] && !P.used[i]).length; $('fill').hidden = kind !== '送り先'; $('fill').disabled = !w || (many && !room);
  $('fill').textContent = w && many ? `選択した空き${room}面に印刷対象を順に配置` : w ? `印刷対象の残り${w}件を順に配置` : left ? `残りの${left}件は要確認です` : rows.some(on) ? '印刷対象は配置済み' : '印刷対象がありません';
  $('pages').innerHTML = S.pages.map((_, i) => `<button data-page="${i}" aria-pressed="${i === S.p}">${i + 1}枚目</button>`).join('') + '<button id="addp">＋ シートを追加</button>' + (S.pages.length > 1 ? '<button id="delp">このシートを削除</button>' : '');
  $('undo').disabled = !past.length; $('clear').disabled = !total(); $('fresh').disabled = !P.used.some(Boolean);
  $('view').innerHTML = `<div class="a4" style='--face:${face()}'>${P.s.map((x, i) => { const c = sel.has(i), u = P.used[i], y = x && find(x);
    return `<div role="button" tabindex="0" data-slot="${i}" ${y ? 'draggable="true"' : ''} aria-pressed="${c}" aria-label="${i + 1}番 ${y ? esc(name(y)) : u ? '使用済み' : '空き'}" class="s ${y ? 'has' : u ? 'used' : 'free'} ${c ? 'cur' : ''}" style="${box(L, i)}">${y ? text(y, L) : `<span class="st">${u ? '使用済み' : c ? (many ? '選択中' : '次はここに配置') : '空き（印刷しない）'}</span>`}<span class="no">${i + 1}</span></div>`; }).join('')}</div>`;
  const u = P.used[S.i];
  if (!many) $('slot').innerHTML = `<h2>${S.pages.length > 1 ? `${S.p + 1}枚目の` : ''}${S.i + 1}番の面</h2><p>${r ? `${esc(name(r))}${issue(r) ? `<br><span class="bad">${issue(r)}。スプレッドシートを直してください。</span>` : ''}` : u ? 'シールを使用済み。ここには印刷しません。' : '空き。一覧から宛名を選ぶとここに入ります。'}</p><div>${r ? '<button id="off">宛名を外す</button>' : `<button id="use">${u ? '未使用に戻す' : '使用済みにする'}</button>${u ? '' : '<button id="useto">1番からここまで使用済み</button>'}`}</div>`;
  else { const A = picked(), h = A.filter(i => P.s[i]).length, v = A.filter(i => P.used[i]).length;
    $('slot').innerHTML = `<h2>${S.pages.length > 1 ? `${S.p + 1}枚目の` : ''}${A.length}面を選択中</h2><p>${nums(A)}番<br><small>宛名あり${h}面、空き${room}面、使用済み${v}面。一覧から宛名を選ぶと、使用済み以外の面すべてに同じ宛名が入ります。</small></p><div>${h ? '<button id="moff">宛名を外す</button>' : ''}${room ? '<button id="muse">使用済みにする</button>' : ''}${v ? '<button id="mfree">未使用に戻す</button>' : ''}<button id="mnone">選択を解除</button></div>`; }
  $('label').innerHTML = `<select id="seal">${LABELS.map(l => `<option value="${l.id}" ${l === L ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select><div class="now">${mini(L)}<small>${esc(codes(L))}<br>${title(L)}</small></div>`;
  $('font').value = S.font; { const mine = S.font === 'own', bad = mine && own() && !has(own()); $('fontn').hidden = !mine; if (document.activeElement !== $('fontn')) $('fontn').value = S.fontn; $('fontw').className = bad ? 'bad' : ''; $('fontw').textContent = !mine ? '' : !own() ? '入力するまでは明朝で表示します。' : bad ? '見つかりません。明朝で表示します。' : 'このフォントを使います。'; }
  for (const i of ['ox', 'oy']) if (document.activeElement !== $(i)) $(i).value = S[i]; $('guide').checked = S.guide;
  const n = total(), bad = [...new Set(S.pages.flatMap(p => p.s))].filter(x => x && issue(find(x))).map(find);
  $('doprint').textContent = n + '面を印刷'; $('doprint').disabled = !n; $('msgn').textContent = bad.length + '件';
  $('msgs').innerHTML = bad.map(x => `<div><span>${esc(name(x))}<br><small class="bad">${issue(x)}</small></span><button class="sm" data-fix="${x._k}">確認する</button></div>`).join('') || '<p class="ok">配置した宛名に、確認が必要なものはありません。</p>';
  $('out').innerHTML = S.pages.filter(p => p.s.some(Boolean)).map(p => `<div class="a4" style='--face:${face()}'><div style="position:absolute;inset:0;transform:translate(${lim(S.ox)}mm,${lim(S.oy)}mm)">${p.s.map((x, i) => x || S.guide ? `<div class="s ${S.guide ? 'frame' : ''}" style="${box(L, i)}">${x ? text(find(x), L) : ''}</div>` : '').join('')}</div></div>`).join('');
};
const on = r => r._s === '送り先' && r['印刷'] !== '×';
const vis = () => { const p = $('pref').value, c = $('chk').value, V = rows.filter(r => r._s === kind && hit(r, $('q2').value) && (!p || r['住所1'].startsWith(p)) && (!c || (c === 'bad' ? issue(r) : c === 'on' ? on(r) : r._s === '送り先' && !on(r)))); return sort ? V.sort((a, b) => a[sort].localeCompare(b[sort], 'ja')) : V; };
const drawList = () => {
  const to = kind === '送り先', all = rows.filter(r => r._s === kind), pv = $('pref').value, P = [...new Set(rows.map(r => r['住所1'].match(/^(東京都|北海道|(?:京都|大阪)府|.{2,3}県)/)?.[0]).filter(Boolean))];
  $('kind2').innerHTML = seg(); $('pref').innerHTML = '<option value="">都道府県：すべて</option>' + P.map(p => `<option>${esc(p)}</option>`).join(''); $('pref').value = P.includes(pv) ? pv : '';
  if (!to && ['on', 'off'].includes($('chk').value)) $('chk').value = '';
  for (const o of $('chk').options) if (['on', 'off'].includes(o.value)) o.hidden = o.disabled = !to;
  const V = vis(), n = V.filter(on).length, sh = (c, t) => `<th><button id="s-${c}" data-sort="${c}">${t} ⇅</button></th>`;
  $('grid').innerHTML = `<table><thead><tr><th>${to ? '<label class="ck"><input type="checkbox" id="all">印刷</label>' : 'No'}</th>${sh('フリガナ', '氏名')}${sh('郵便番号', '郵便番号')}${sh('住所1', '住所')}<th>配置</th><th>メモ</th><th>状態</th><th>シート</th></tr></thead><tbody>${V.map(r => { const j = MATES.map(c => r[c].trim()).filter(Boolean).join('・'), a = placed(r._k), co = [r['会社名'] !== name(r) && r['会社名'], r['部署役職']].filter(Boolean).join(' '), e = issue(r), no = '<span class="bad">空欄</span>';
    return `<tr><td>${to ? `<input type="checkbox" id="pr-${r._n}" data-pr="${r._k}" aria-label="${esc(name(r))}を印刷する" ${on(r) ? 'checked' : ''}>` : esc(r['No'])}</td><td class="nw"><b>${esc(name(r))}</b>${to ? ' ' + esc(kei(r)) : ''}${j ? `<br><small>連名：${esc(j)}</small>` : ''}</td><td class="nw">${esc(fmt(r['郵便番号'])) || no}</td><td>${esc(r['住所1']) || no}${r['住所2'] ? '<br>' + esc(r['住所2']) : ''}${co ? `<br><small>${esc(co)}</small>` : ''}</td><td class="nw">${a.length ? a.join('、') + '番' : ''}</td><td><small>${esc(r['メモ'])}</small></td><td>${e ? `<button class="bad" data-fix="${r._k}">${e}</button>` : '<span class="ok">OK</span>'}</td><td><button data-open="${r._k}" aria-label="${esc(name(r))}の行をスプレッドシートで開く">${r._n}行目 ↗</button></td></tr>`; }).join('') || `<tr><td colspan="8" class="none">${all.length ? '条件に合う行がありません。' : 'まだ住所がありません。スプレッドシートに書いてから再読み込みしてください。'}</td></tr>`}</tbody></table>`;
  if ($('all')) { $('all').checked = n > 0 && n === V.length; $('all').indeterminate = n > 0 && n < V.length; }
  $('count').textContent = `全体: ${all.length}件　${V.length < all.length ? `表示中: ${V.length}件　` : ''}${to ? `印刷対象: ${rows.filter(on).length}件　` : ''}要確認: ${all.filter(issue).length}件`;
};
// 設定タブ。構成と文言は hagaki-print に合わせる
const FILES = ['宛名シール住所録', '宛名シール住所録（控え）'].map(n => ({ id: n, name: n }));
let found = null, note = '', noteBad = false, resetting = false;
const drawSet = () => {
  const b = (a, t, go) => `<button id="${a}" ${go ? 'class="go"' : ''}>${t}</button>`;
  let h = note ? `<p class="note ${noteBad ? 'bad' : ''}">${esc(note)}</p>` : '';
  if (found) h += `<h3>このツールで作ったファイル</h3>${found.map((f, i) => `<label class="ck"><input type="radio" name="df" id="df${i}" value="${i}" ${(found.some(x => x.id === S.file?.id) ? f.id === S.file.id : !i) ? 'checked' : ''}><span>${esc(f.name)}${f.modifiedTime ? ` <small>${new Date(f.modifiedTime).toLocaleDateString('ja-JP')} 更新</small>` : ''}</span></label>`).join('') || '<p>まだありません。テンプレートから作成してください。</p>'}<div class="r">${found.length ? b('usefile', 'このファイルを連携', 1) : ''}${b('cancel', 'やめる')}</div>`;
  else if (S.file) h += `<div class="linked"><b>${esc(S.file.name)}</b><br><small>${loaded ? '最終連携: ' + time : '連携中のファイル（まだ読み込めていません）'}</small></div>
<div class="r">${loaded ? '' : b('retry', '読み込む', 1)}${b('opensheet', 'スプレッドシートを開く ↗')}${b('change', '別のファイルを選ぶ')}${b('unlink', '連携を解除')}</div>
<p><small>連携を解除すると、覚えたファイルを忘れます。スプレッドシートは消えません。Googleのアクセス許可は、<a href="https://myaccount.google.com/connections" target="_blank" rel="noopener">Googleアカウントの設定</a>から取り消せます。</small></p>`;
  else h += `<p>列名と入力例が入ったスプレッドシートを、自分のGoogle Driveに作って連携します。すでに住所録がある場合は、作ったシートに中身を貼り付けてください。</p>
<label for="tn">ファイル名</label><div class="r"><input id="tn" value="宛名シール住所録" maxlength="80">${b('make', `テンプレートを作成${MK}`, 1)}</div>
<details><summary>テンプレートに入るもの</summary><div class="pv">${Object.entries(SHEETS).map(([s, c]) => `<div>「${s}」シート：${c.join('、')}</div>`).join('')}<div>入力例：送り先は個人あてと会社あて、差出人は1件</div><div>入力の補助：「差出人No」と「印刷」は選択式、郵便番号は先頭の0が消えない書式</div></div></details>
<div class="sub"><h3>前に作ったファイルがある場合</h3><p>このツールが読めるのは、このツールで作ったファイルだけです。</p><div class="r">${b('change', `作成済みのファイルから選ぶ${MK}`)}</div></div>`;
  $('sbody').innerHTML = h;
  $('rbody').innerHTML = resetting ? `<p><b>連携と印刷の設定をすべて消しますか？</b></p><div class="r">${b('reset2', 'リセットする', 1)}${b('reset0', 'やめる')}</div>` : `<div class="r">${b('reset1', '設定をすべてリセット')}</div>`;
};
const fix = r => {
  const e = exact(r['住所1']), B = byZip(r['郵便番号']), o = [], seen = new Set();
  let G = guess(r['住所1']).filter(d => d.z !== dig(r['郵便番号']) && !seen.has(d.z) && seen.add(d.z)), many = '';
  if (G.length > 10) { many = `候補が${G.length}件あります。住所を町名まで入れると絞り込めます。`; G = []; }
  for (const d of G) o.push(['郵便番号', fmt(d.z), d.full]);
  if (!r['住所1'] || (e && !e.area)) for (const b of B.slice(0, 5)) o.push(['住所1', b.full + (e ? r['住所1'].normalize('NFKC').slice(e.len) : ''), e ? '番地はそのまま' : '番地は書き足してください']);
  $('dlg').innerHTML = `<h2>${issue(r)}：${esc(name(r))}</h2><p>いまの内容：${esc(r['郵便番号'] || '郵便番号なし')}　${esc(r['住所1'] || '住所なし')}</p>${o.length ? `<h3>${o.length > 1 ? '候補' : '推定した内容'}</h3><div class="pv">${o.map(([c, v, n]) => `<div class="cand"><span>${c}：<b>${esc(v)}</b><br><small>${esc(n)}</small></span><button data-copy="${esc(v)}">コピー</button></div>`).join('')}</div>` : `<p>${Z.ok ? many || '候補が見つかりませんでした。' : '郵便番号データを読み込めていません。ページを開き直してください。'}</p>`}<div class="r end"><button data-close>やめる</button><button class="go" data-open="${r._k}">${r._n}行目を開く ↗</button></div>`;
  $('dlg').showModal();
};
const now = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
// ファイルが変わると行も変わるので、配置した宛名は外す。使用済みの面は手元のシールの状態なので残す
const empty = () => { for (const p of S.pages) p.s.fill(null); past = []; [S.p, S.i] = next(0, 0) ?? [0, 0]; };
// シートから消えた人や、名前が変わった人の配置を外す。外した面の数を返す
const prune = () => { let n = 0; for (const p of S.pages) p.s.forEach((k, i) => { if (k && !find(k)) { p.s[i] = null; n++; } }); return n; };
const start = (f, R) => {
  rows = ident(R); for (const r of rows) if (picks.has(r._k)) r['印刷'] = picks.get(r._k);
  S.file = { id: f.id, name: f.name }; loaded = true; time = now(); note = ''; found = null;
  const n = prune(); return n ? `シートにない宛名を${n}面から外しました。` : '';
};
const enter = (f, R, to = 'list') => { if (f.id !== S.file?.id) { empty(); picks.clear(); } const m = start(f, R); kind = '送り先'; sort = ''; $('q').value = $('q2').value = $('chk').value = ''; tab = to; if (m) toast(m); };
const leave = m => { empty(); S.file = null; rows = []; loaded = false; gid = {}; picks.clear(); found = null; resetting = false; note = m; noteBad = false; tab = 'set'; };

// シートの値を住所の行に直す
const parse = (s, v = []) => {
  const H = (v[0] ?? []).map(h => no(h).toLowerCase()), at = c => H.indexOf(c.toLowerCase());
  const miss = ['姓', '郵便番号', '住所1'].filter(c => at(c) < 0);
  if (miss.length) throw new Error(`「${s}」シートの1行目に、次の列名がありません：${miss.join('、')}`);
  return v.slice(1).map((a, i) => {
    const r = { _s: s, _n: i + 2 };
    for (const c of COLS) r[c] = SHEETS[s].includes(c) && at(c) >= 0 ? String(a[at(c)] ?? '').trim() : '';
    if (/^\d{5,6}$/.test(r['郵便番号'])) r['郵便番号'] = r['郵便番号'].padStart(7, '0'); // 数値扱いで消えた先頭の0を補う
    r['印刷'] = /^[×xX✕✖☓]$/.test(r['印刷'].normalize('NFKC')) ? '×' : r['印刷'];
    return r;
  }).filter(r => ['姓', '名', '会社名', '郵便番号', '住所1', '住所2'].some(c => r[c]));
};
let loads = 0;
const load = async f => {
  if (!LIVE) { // 見本では、再読み込みすると鈴木さんの郵便番号がシートで直された想定にする
    const demo = FILES.some(x => x.id === f.id), R = table(demo ? SAMPLE : TEMPLATE); if (demo && loads++) R.find(r => r['姓'] === '鈴木')['郵便番号'] = '107-0052';
    return { f, R };
  }
  const T = Object.keys(SHEETS), m = await call('loadFile', f.id, T);
  if (m.error) throw new Error('ファイルが見つからないか、このツールでは開けません。ごみ箱に入れていないか確認するか、別のファイルを選んでください。');
  if (!m.values) throw new Error(`「${m.name}」に${T.filter(s => !m.tabs.some(t => t.title === s)).map(s => `「${s}」`).join('と')}シートがありません（いまあるシート：${m.tabs.map(t => t.title).join('、')}）。シートの名前を直してください。`);
  gid = Object.fromEntries(m.tabs.map(t => [t.title, t.id]));
  return { f: { id: f.id, name: m.name }, R: T.flatMap((s, i) => parse(s, m.values[i])) };
};
// 処理中は二重に押せないようにし、失敗は「設定」に表示する
const run = async (m, fn) => {
  if (LIVE) toast(m, true); document.body.inert = true;
  let e; try { await fn(); } catch (x) { e = x; }
  document.body.inert = false; if ($('toast').textContent === m) $('toast').hidden = true;
  if (e) { note = /authoriz|permission|承認|権限/i.test(e.message) ? 'Googleのアクセス許可が必要です。ページを開き直して許可してください。' : String(e.message || e).replace(/^(\w*Error|Exception): /, ''); noteBad = true; tab = 'set'; }
  draw();
};
const openFile = (f, to) => run('読み込んでいます…', async () => { const x = await load(f); enter(x.f, x.R, to); });
const create = title => run('作成しています…', async () => {
  if (!LIVE) { const n = FILES.some(f => f.id === title) ? title + '（新規）' : title, x = await load({ id: n, name: n }); enter(x.f, x.R); return toast('テンプレートを作成しました（模擬）'); }
  const ids = { '送り先': 1, '差出人': 2 }, T = table(TEMPLATE), cell = (s, bold) => ({ userEnteredValue: { stringValue: s }, userEnteredFormat: { numberFormat: { type: 'TEXT' }, textFormat: { bold } } });
  const rng = (s, c) => { const i = SHEETS[s].indexOf(c); return { sheetId: ids[s], startRowIndex: 1, startColumnIndex: i, endColumnIndex: i + 1 }; };
  const list = (c, type, V) => ({ setDataValidation: { range: rng('送り先', c), rule: { condition: { type, values: V.map(userEnteredValue => ({ userEnteredValue })) }, showCustomUi: true, strict: false } } });
  const f = await call('createFile', {
    properties: { title, locale: 'ja_JP', timeZone: 'Asia/Tokyo' },
    sheets: Object.entries(SHEETS).map(([s, C]) => ({ properties: { sheetId: ids[s], title: s, gridProperties: { frozenRowCount: 1, rowCount: 500, columnCount: C.length } },
      data: [{ rowData: [{ values: C.map(c => cell(c, true)) }, ...T.filter(r => r._s === s).map(r => ({ values: C.map(c => cell(r[c], false)) }))] }] })),
  }, [
    ...Object.keys(SHEETS).map(s => ({ repeatCell: { range: { sheetId: ids[s], startRowIndex: 1 }, cell: { userEnteredFormat: { numberFormat: { type: 'TEXT' } } }, fields: 'userEnteredFormat.numberFormat' } })),
    list('印刷', 'ONE_OF_LIST', ['○', '×']), list('差出人No', 'ONE_OF_RANGE', ["='差出人'!$A$2:$A$500"]),
  ]);
  empty(); picks.clear(); S.file = { id: f.id, name: f.name }; // ここから先で失敗しても、作ったファイルを見失わない
  loaded = false; const x = await load(f); enter(x.f, x.R);
  toast(f.warning ? 'テンプレートを作成しました（選択式などの書式は付けられませんでした）' : 'テンプレートを作成しました。「設定」からスプレッドシートを開いて住所を書き込みます');
});
const jump = r => {
  if (LIVE) { const g = gid[r ? r._s : '送り先']; window.open(`https://docs.google.com/spreadsheets/d/${encodeURIComponent(S.file.id)}/edit${g == null ? '' : `#gid=${g}${r ? `&range=A${r._n}` : ''}`}`, '_blank', 'noopener'); return; }
  $('dlg').innerHTML = `<h2>スプレッドシートを開く（模擬）</h2><p>本番では「${esc(S.file.name)}」を新しいタブで開き、${r ? `「${r._s}」シートの${r._n}行目（${esc(name(r))}）を選んだ状態` : '「送り先」シート'}を表示します。</p><p>直したあとは、このページの再読み込みボタン（丸い矢印）を押します。</p><div class="r end"><button data-close>閉じる</button></div>`; $('dlg').showModal();
};
// パネルの大きさ。l: A4の図の幅、r: 宛名の幅、t: 設定の高さ（px）。ないものは自動
const lay = () => { const L = S.lay ?? {}, y = $('print').style; for (const k of ['l', 'r', 't']) L[k] > 0 ? y.setProperty('--' + k, L[k] + 'px') : y.removeProperty('--' + k); L.t > 0 ? y.setProperty('--m', '90px') : y.removeProperty('--m'); };
const layNow = k => $({ l: 'desk', r: 'who', t: 'ctl' }[k])[k === 't' ? 'offsetHeight' : 'offsetWidth'];
const laySet = (k, v) => { const w = $('print').clientWidth, m = { l: [340, Math.min(w * .55, w - layNow('r') - 262)], r: [180, Math.min(w * .35, w - layNow('l') - 262)], t: [80, $('mid').offsetHeight - 91] }[k]; S.lay = { ...S.lay, [k]: Math.round(Math.max(m[0], Math.min(m[1], v))) }; lay(); };
const save = () => {
  const t = pack(S); if (t === saved) return; saved = t;
  if (!LIVE) { try { localStorage.setItem(KEY, t); } catch { } return; }
  clearTimeout(stt); stt = setTimeout(() => call('saveState', t).catch(() => { saved = ''; toast('設定を保存できませんでした'); }), 600);
};
const draw = () => {
  const a = document.activeElement, id = a?.id, sl = a?.dataset?.slot, pk = a?.dataset?.put, sc = $('people').scrollTop;
  if (!loaded) tab = 'set';
  for (const t of ['list', 'print', 'set']) { $(t).hidden = t !== tab; $('t-' + t).setAttribute('aria-selected', t === tab); const w = t !== 'set' && !loaded; $('t-' + t).setAttribute('aria-disabled', w); if (w) $('t-' + t).dataset.why = S.file ? '住所ファイルを読み込むと使えます' : '住所ファイルを連携すると使えます'; else delete $('t-' + t).dataset.why; }
  $('reload').hidden = !loaded; $('relay').hidden = tab !== 'print'; lay(); $('reload').dataset.tip = `スプレッドシートの最新の内容を読み込みます\n最終連携: ${time}`;
  if (tab === 'print') drawPrint(); else if (tab === 'list') drawList(); else drawSet();
  $('people').scrollTop = sc;
  if (sl != null) document.querySelector(`[data-slot="${S.i}"]`)?.focus({ preventScroll: true }); else if (pk) document.querySelector(`[data-put="${pk}"]`)?.focus({ preventScroll: true }); else if (id && document.activeElement !== $(id)) $(id)?.focus({ preventScroll: true });
  save();
};

const setLabel = id => { // 配置した宛名は番号順に詰め直す。使用済みは別のシートの話なので引き継がない
  if (id === S.label) return;
  mark(); const K = S.pages.flatMap(p => p.s).filter(Boolean); S.label = id; const n = count(lab()); S.pages = [];
  for (let i = 0; i < Math.max(1, K.length); i += n) { const p = blank(n); K.slice(i, i + n).forEach((k, j) => { p.s[j] = k; }); S.pages.push(p); }
  [S.p, S.i] = next(0, 0) ?? [0, 0]; draw(); toast(K.length ? '宛名を1番から並べ直しました。「元に戻す」で戻せます。' : 'シールを変更しました。');
};
const dlgPrint = () => {
  const L = lab(), sh = S.pages.map((p, i) => [p, i]).filter(([p]) => p.s.some(Boolean));
  $('dlg').innerHTML = `<h2>印刷の確認</h2><p><b>${esc(L.name)}　${title(L)}</b>のシールをプリンターに入れてください。</p>${sh.map(([p, i]) => `<p>${i + 1}枚目：${p.used.some(Boolean) ? `使いかけのシート（${p.used.filter(Boolean).length}面使用済み）` : '新しいシート'}に、${p.s.flatMap((x, j) => x ? [j + 1] : []).join('、')}番を印刷</p>`).join('')}${S.guide ? '<p>シールの枠線が、<b>すべてのシート</b>に印刷されます。本番のシールに印刷するときは、枠線を外してください。</p><p><button id="noguide">枠線を外す</button></p>' : ''}${!LIVE && self !== top ? '<p class="bad">この公開ページでは印刷画面は開きません。手元の index.html を開くと実際に印刷できます。</p>' : ''}<div class="r end"><button data-close>戻る</button><button class="go" id="open">${S.guide ? '枠線を付けて試し刷り' : '印刷画面を開く'}</button></div>`;
  if (!$('dlg').open) $('dlg').showModal();
};
const after = () => { $('dlg').innerHTML = '<h2>うまく印刷できましたか？</h2><p>印刷した面を使用済みにすると、次回は残りの面だけに配置できます。試し刷りのときは、そのまま残してください。</p><div class="r end"><button data-close>配置を残す</button><button class="go" id="done">印刷した面を使用済みにする</button></div>'; };

const acts = {
  addp: () => { mark(); addPage(); }, delp: () => { mark(); S.pages.splice(S.p, 1); S.p = Math.max(0, S.p - 1); S.i = 0; },
  undo: () => { const o = past.pop(); if (o) { Object.assign(S, JSON.parse(o)); prune(); } },
  clear: () => { mark(); for (const p of S.pages) p.s.fill(null); S.pages = S.pages.filter((p, i) => !i || p.used.some(Boolean)); [S.p, S.i] = next(0, 0) ?? [0, 0]; },
  fresh: () => { mark(); S.pages[S.p].used.fill(false); const f = next(S.p, 0); if (f) [S.p, S.i] = f; toast(`${S.pages.length > 1 ? `${S.p + 1}枚目を` : ''}全部未使用に戻しました。「元に戻す」で取り消せます。`); },
  moff: () => { mark(); for (const i of sel) S.pages[S.p].s[i] = null; },
  muse: () => { mark(); const P = S.pages[S.p]; for (const i of sel) if (!P.s[i]) P.used[i] = true; },
  mfree: () => { mark(); for (const i of sel) S.pages[S.p].used[i] = false; },
  mnone: () => choose(S.i),
  off: () => { mark(); S.pages[S.p].s[S.i] = null; },
  use: () => { mark(); const P = S.pages[S.p]; P.used[S.i] = !P.used[S.i]; if (P.used[S.i]) { const f = next(S.p, S.i); if (f) [S.p, S.i] = f; } },
  useto: () => { mark(); const P = S.pages[S.p]; for (let i = 0; i <= S.i; i++) if (!P.s[i]) P.used[i] = true; const f = next(S.p, S.i); if (f) [S.p, S.i] = f; },
  fill: () => { mark();
    if (sel.size > 1) { const P = S.pages[S.p], W = waiting(), E = picked().filter(i => !P.s[i] && !P.used[i]).slice(0, W.length); E.forEach((i, j) => { P.s[i] = W[j]._k; }); const f = next(S.p, E.at(-1)); if (f) [S.p, S.i] = f; at = ''; return toast(`${E.length}件を${nums(E)}番に配置しました。`); }
    const W = waiting(); let f = next(S.p, S.i); for (const r of W) { if (!f) { addPage(); f = [S.p, S.i]; } [S.p, S.i] = f; put(r._k); f = next(S.p, S.i); } const x = rows.filter(r => on(r) && issue(r) && !placed(r._k).length).length; toast(`${W.length}件を空いている面に配置しました。${x ? `要確認の${x}件は配置していません。` : ''}`); },
  doprint: dlgPrint,
  relay: () => { delete S.lay; toast('レイアウトを初期化しました'); },
  noguide: () => { S.guide = false; dlgPrint(); },
  // 印刷する文字のフォントを読み込んでから、印刷画面を開く
  open: async () => { const t = [...new Set($('out').textContent)].join('') || '永'; await Promise.race([Promise.all(FONTS.filter(f => f[2] && (f[0] === S.font || f[0] === 'mincho')).map(f => document.fonts.load(`500 16px ${f[2]}`, t))).catch(() => { }), new Promise(f => setTimeout(f, 5000))]); print(); after(); },
  done: () => { mark(); for (const p of S.pages) p.s.forEach((x, i) => { if (x) { p.s[i] = null; p.used[i] = true; } }); S.pages = S.pages.filter(p => p.used.some(u => !u)); if (!S.pages.length) S.pages = [blank(count(lab()))]; [S.p, S.i] = next(0, 0); $('dlg').close(); toast('使用済みにしました。残りの面は次回使えます。'); },
  reload: () => run('読み込んでいます…', async () => { const x = await load(S.file), m = start(x.f, x.R); toast(m ? '再読み込みしました。' + m : LIVE ? '再読み込みしました' : '再読み込みしました（見本では、鈴木さんの郵便番号がシートで直された想定です）'); }),
  retry: () => openFile(S.file),
  unlink: () => leave('連携を解除しました。'), opensheet: () => jump(), change: () => { note = ''; if (!LIVE) found = FILES; else run('ファイルを探しています…', async () => { found = await call('listFiles'); }); }, cancel: () => { found = null; },
  usefile: () => openFile(found[+document.querySelector('[name=df]:checked').value]),
  make: () => create($('tn').value.trim() || FILES[0].name),
  reset1: () => { resetting = true; }, reset0: () => { resetting = false; },
  reset2: () => { S = first(); leave('設定をすべてリセットしました。'); },
};
const drop = (k, from, i) => { mark(); const P = S.pages[S.p]; if (from != null) { if (from === i) return past.pop(); [P.s[i], P.s[from]] = [P.s[from], P.s[i]]; } else P.s[i] = k; S.i = i; const f = next(S.p, i); if (f) [S.p, S.i] = f; };

// MacではCtrl+クリックが右クリック扱いになり、clickが届かないことがあるので、ここで受ける
const MAC = /Mac/.test(navigator.platform);
document.addEventListener('contextmenu', e => { const b = e.target.closest('[data-slot]'); if (b && MAC && e.ctrlKey && e.button === 0) { e.preventDefault(); choose(+b.dataset.slot, e.shiftKey, true); draw(); } });
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-slot],[data-put]'); if (!b || b.disabled) return; const d = b.dataset;
  if ('close' in d) return $('dlg').close();
  if (d.open) { $('dlg').close(); return jump(find(d.open)); }
  if (d.copy) return navigator.clipboard.writeText(d.copy).then(() => toast(`「${d.copy}」をコピーしました。シートに貼り付けてください`), () => toast('コピーできませんでした。手で入力してください'));
  if (d.fix) return fix(find(d.fix));
  if (d.sort) { sort = sort === d.sort ? '' : d.sort; toast(sort ? `${sort}の順に並べました` : 'シートの順に戻しました'); }
  else if (d.why) return toast(d.why);
  else if (d.tab) { tab = d.tab; note = ''; found = null; resetting = false; } else if (d.kind) { kind = d.kind; $('pref').value = ''; } else if (d.page) { S.p = +d.page; S.i = (next(S.p, 0) ?? [])[0] === S.p ? next(S.p, 0)[1] : 0; }
  else if (d.slot) { if (e.ctrlKey && MAC) return; choose(+d.slot, e.shiftKey, e.ctrlKey || e.metaKey); }
  else if (d.put && sel.size > 1) { const P = S.pages[S.p], E = picked().filter(i => !P.used[i]); if (!E.length) return toast('選択した面はすべて使用済みです。'); mark(); for (const i of E) P.s[i] = d.put; const f = next(S.p, E.at(-1)); if (f) [S.p, S.i] = f; at = ''; toast(`${name(find(d.put))}を${nums(E)}番に配置しました。`); }
  else if (d.put) { mark(); const { at, full } = put(d.put); toast(`${name(find(d.put))}${find(d.put)['姓'] ? 'さん' : ''}を${S.pages.length > 1 ? at[0] + 1 + '枚目の' : ''}${at[1] + 1}番に配置しました。${full ? '空きがなくなりました。' : ''}`); }
  else if (acts[b.id]) acts[b.id](); else return;
  draw();
});
document.addEventListener('keydown', e => {
  if (e.target.dataset?.put && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return e.target.click(); }
  const s = e.target.dataset?.slot; if (s == null) return; const n = count(lab()), m = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[e.key];
  if (m) choose(Math.max(0, Math.min(n - 1, +s + m)), e.shiftKey); else if (e.key === 'Escape') choose(+s); else if (e.key === 'Enter' || e.key === ' ') choose(+s, e.shiftKey, e.ctrlKey || e.metaKey); else if ((e.key === 'Delete' || e.key === 'Backspace') && picked().some(i => S.pages[S.p].s[i])) acts.moff(); else return;
  e.preventDefault(); draw();
});
let drag = null;
document.addEventListener('dragstart', e => { const b = e.target.closest?.('[data-put],[data-slot]'); if (!b) return; drag = b.dataset.put ? { k: b.dataset.put } : { k: S.pages[S.p].s[+b.dataset.slot], from: +b.dataset.slot }; e.dataTransfer.setData('text/plain', name(find(drag.k))); e.dataTransfer.effectAllowed = 'copyMove'; setTimeout(() => { if (drag) { document.body.classList.add('dragging'); b.classList.add('lift'); } }); });
document.addEventListener('dragover', e => { const b = drag && e.target.closest?.('[data-slot]'); for (const o of document.querySelectorAll('.over')) if (o !== b) o.classList.remove('over'); if (b && !S.pages[S.p].used[+b.dataset.slot]) { e.preventDefault(); b.classList.add('over'); } });
document.addEventListener('drop', e => { const b = drag && e.target.closest?.('[data-slot]'); if (b) { e.preventDefault(); const i = +b.dataset.slot; if (!S.pages[S.p].used[i]) { drop(drag.k, drag.from, i); if (drag.from == null) toast(`${name(find(drag.k))}を${i + 1}番に配置しました。`); draw(); } dragEnd(); } });
// パネルの境目のドラッグ。矢印キーでも動かせ、ダブルクリックでその境目だけ自動に戻る
for (const el of document.querySelectorAll('.sp')) {
  const k = el.dataset.sp, xy = e => k === 't' ? e.clientY : e.clientX;
  el.onpointerdown = e => {
    if (e.button) return; e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('on'); document.body.classList.add('sizing');
    const x0 = xy(e), v0 = layNow(k); let moved = false;
    el.onpointermove = m => { const d = xy(m) - x0; if (d || moved) { moved = true; laySet(k, v0 + d); } };
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = el.onpointerup = el.onpointercancel = null; el.classList.remove('on'); document.body.classList.remove('sizing'); if (moved) save(); };
  };
  el.ondblclick = () => { if (S.lay) { delete S.lay[k]; lay(); save(); } };
  el.onkeydown = e => { const d = (k === 't' ? { ArrowUp: -16, ArrowDown: 16 } : { ArrowLeft: -16, ArrowRight: 16 })[e.key]; if (d) { e.preventDefault(); laySet(k, layNow(k) + d); save(); } };
}
const dragEnd = () => { drag = null; document.body.classList.remove('dragging'); for (const o of document.querySelectorAll('.over,.lift')) o.classList.remove('over', 'lift'); };
document.addEventListener('dragend', dragEnd);
document.addEventListener('input', e => {
  const i = e.target.id; if (i === 'seal') return setLabel(e.target.value);
  if (i === 'q') return drawPrint(); if (['q2', 'pref', 'chk'].includes(i)) return drawList();
  const pick = r => { r['印刷'] = e.target.checked ? '○' : '×'; picks.set(r._k, r['印刷']); };
  if (e.target.dataset.pr) pick(find(e.target.dataset.pr)); else if (i === 'all') vis().forEach(pick);
  else if (i === 'font' || i === 'fontn') S[i] = e.target.value; else if (i === 'ox' || i === 'oy') S[i] = lim(e.target.value); else if (i === 'guide') S.guide = e.target.checked; else return;
  draw();
});
{ const d = new Date(document.lastModified), z = n => String(n).padStart(2, '0'); $('ver').textContent = `バージョン: ${window.ATENA_BUILD ?? `${d.getFullYear()}/${z(d.getMonth() + 1)}/${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`} 更新`; }
$('demo').hidden = LIVE;

// 連携済みなら住所ファイルを読み込み、まだなら「設定」を開く。見本では、使いかけのシートに配置した状態から始める
const virgin = !saved;
draw();
if (S.file) openFile(S.file, 'print');
else if (!LIVE && virgin) openFile(FILES[0], 'print').then(() => {
  const P = S.pages[0], id = n => rows.find(r => r._s === '送り先' && r._n === n)._k;
  P.used.fill(true, 0, 3); P.s[4] = id(2); P.s[5] = id(5); P.s[7] = id(14); P.s[8] = id(11); S.i = 6; draw();
});
zipLoad().catch(() => toast('郵便番号データを読み込めませんでした。食い違いの確認はできません')).then(() => { if (loaded) draw(); });
}
