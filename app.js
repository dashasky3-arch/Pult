(() => {
'use strict';

// ---------- помощники ----------
const KEY = 'pult-di-v1';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monday = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return add(x, -((x.getDay() + 6) % 7)); };
const short = d => d.getDate() + '.' + (d.getMonth() + 1);
const WD = ['вс','пн','вт','ср','чт','пт','сб'];
const WDL = ['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
const MG = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const num = n => new Intl.NumberFormat('ru-RU').format(Math.round(n));
const one = n => new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1}).format(n);
const RK = Object.keys(RUB);

// ---------- данные ----------
const GOALS = () => ({fol: 10000, by: '2027-03-31', reels: 26, leads: 30});
const BLANK = () => ({v: 1, done: {}, slots: {}, reels: [], followers: [], leads: {}, my: [], shot: {}, goals: GOALS()});
const fill = d => ({...BLANK(), ...d, goals: {...GOALS(), ...(d.goals || {})}, shot: d.shot || {}});
let S = BLANK();
try { const raw = localStorage.getItem(KEY); if (raw) S = fill(JSON.parse(raw)); } catch (e) {}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); $('saved').textContent = 'Сохранено на этом устройстве · ' + new Date().toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'}); }
  catch (e) { $('saved').textContent = 'Не удалось сохранить. Скачай копию, чтобы ничего не потерять.'; }
}
function commit() { save(); render(); }

const all = () => IDEAS.concat((S.my || []).map(x => ({...x, mine: true})));
const ideaOf = id => id ? all().find(x => x.id === id) : null;

// ---------- план по ротации ----------
const weekInfo = ms => { const i = Math.round((ms - parse(START)) / 6048e5); return {i, ab: ((i % 2) + 2) % 2 ? 'B' : 'A'}; };
const lastThu = d => d.getDay() === 4 && add(d, 7).getMonth() !== d.getMonth();
function slots(ms) {
  const {i, ab} = weekInfo(ms), D = n => add(ms, n), o = [];
  if (ab === 'A' && i >= 0) o.push({d: D(0), k: 'film', n: '90 минут: 4 ролика, голос, видео-фон'});
  o.push({d: D(0), k: 'st', n: 'Опрос или вопрос подписчикам'});
  o.push({d: D(1), k: 'reel', r: ab === 'A' ? 'money' : 'cz'});
  o.push({d: D(2), k: 'st', n: 'День из жизни: учёба, офис, кофе'});
  const th = D(3);
  o.push({d: th, k: 'reel', r: lastThu(th) ? 'team' : ab === 'A' ? 'psy' : 'cnb'});
  o.push({d: D(4), k: 'st', n: 'Ответ на вопрос из Директа'});
  o.push({d: D(5), k: 'post', n: 'Карусель с музыкой, 2-й слайд — самый сильный'});
  o.forEach(s => s.id = key(s.d) + '-' + s.k);
  return o;
}
const planStart = () => { const m = monday(new Date()); return key(m) < START ? parse(START) : m; };
const TITLE = {film: 'Съёмка на 2 недели', st: 'Сторис', post: 'Пост-карусель'};
const sTitle = s => s.k === 'reel' ? 'Reels · ' + RUB[s.r] : TITLE[s.k];
function nextFilm(t) {
  let m = monday(t);
  if (key(m) < START) return parse(START);
  for (let i = 0; i < 3; i++) { const x = add(m, 7 * i); if (weekInfo(x).ab === 'A' && key(x) >= key(t)) return x; }
  return null;
}
function upcomingReels(from, count) {
  const out = [];
  let m = monday(from);
  if (key(m) < START) m = parse(START);
  for (let w = 0; w < 6 && out.length < count; w++)
    for (const s of slots(add(m, 7 * w))) if (s.k === 'reel' && key(s.d) >= key(from) && out.length < count) out.push(s);
  return out;
}

function slotRow(s, pick) {
  const on = !!S.done[s.id], idea = ideaOf(S.slots[s.id]), media = s.k === 'reel' || s.k === 'post';
  const sub = media ? (idea ? esc(idea.h) : pick ? (s.n || '') : 'Идея не выбрана — вкладка «План»') : s.n;
  const sel = pick && media ? `<select data-pick="${s.id}" aria-label="Идея: ${esc(sTitle(s))}, ${short(s.d)}">${options(s)}</select>` : '';
  return `<div class="slot ${on ? 'done' : ''} ${s.k}"><div class="head">
    <input type="checkbox" id="c-${s.id}" data-slot="${s.id}" ${on ? 'checked' : ''}>
    <label for="c-${s.id}"><b>${esc(sTitle(s))}</b>${sub ? `<i>${sub}</i>` : ''}</label>
    <span class="when">${WD[s.d.getDay()]} ${short(s.d)}</span></div>${sel}</div>`;
}
function options(s) {
  const cur = S.slots[s.id] || '', list = all();
  const order = s.k === 'reel' ? [s.r, ...RK.filter(r => r !== s.r)] : RK;
  return `<option value="">— выбрать идею —</option>` + order.map(r => {
    const g = list.filter(x => x.r === r);
    return g.length ? `<optgroup label="${esc(RUB[r])}">${g.map(x => `<option value="${esc(x.id)}"${x.id === cur ? ' selected' : ''}>${esc((x.mine ? '★ ' : x.id + '. ') + x.h)}</option>`).join('')}</optgroup>` : '';
  }).join('');
}

// ---------- шапка ----------
function vHeader() {
  const t = new Date(), h = t.getHours();
  $('hello').textContent = (h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер') + ', Даша';
  $('date').textContent = WDL[t.getDay()] + ', ' + t.getDate() + ' ' + MG[t.getMonth()];
  const p = [];
  if (key(t) < START) p.push(['Старт системы ' + short(parse(START)), '']);
  else p.push(['Неделя ' + weekInfo(monday(t)).ab, '']);
  const f = nextFilm(t);
  if (f) p.push([key(f) === key(t) ? 'Сегодня съёмка' : 'Съёмка ' + WD[f.getDay()] + ' ' + short(f), key(f) === key(t) ? 'hot' : '']);
  $('pills').innerHTML = p.map(([x, c]) => `<span class="pill ${c}">${esc(x)}</span>`).join('');
}

// ---------- Сегодня ----------
function vToday() {
  const t = new Date(), k = key(t);
  if (k < START) {
    const first = slots(parse(START));
    $('today-card').innerHTML = `<p class="kicker">Подготовка к старту</p>
      <h2>Старт — понедельник, ${short(parse(START))}. Это день съёмки</h2>
      <ol class="steps">
        <li>Выбери 4 идеи на первые 2 недели: вкладка «Идеи», кнопка «В план».</li>
        <li>Скопируй промпт и отправь Claude — получишь сценарии.</li>
        <li>В день съёмки сними всё за 90 минут.</li>
      </ol>
      <div class="row2"><a class="btn" href="#ideas">К идеям</a><button class="btn ghost" type="button" data-copy="prompt">Скопировать промпт</button></div>
      <p class="note">Первая неделя:</p>${first.map(s => slotRow(s, false)).join('')}`;
  } else {
    const today = slots(monday(t)).filter(s => key(s.d) === k);
    const tm = add(t, 1), tomorrow = slots(monday(tm)).filter(s => key(s.d) === key(tm));
    $('today-card').innerHTML = `<p class="kicker">Сегодня по плану</p>
      ${today.length ? today.map(s => slotRow(s, false)).join('') : '<p class="empty">Сегодня свободный день. Можно снять пару кадров для будущих роликов.</p>'}
      ${tomorrow.length ? `<p class="note">Завтра: ${tomorrow.map(s => esc(sTitle(s))).join(', ')}</p>` : ''}`;
  }
  // день съёмки
  const isFilm = k >= START && slots(monday(t)).some(s => s.k === 'film' && key(s.d) === k);
  $('film-card').hidden = !isFilm;
  if (isFilm) {
    const up = upcomingReels(t, 4);
    $('film-card').innerHTML = `<h2>Что снимаем сегодня</h2>
      ${up.map(s => { const i = ideaOf(S.slots[s.id]); return `<div class="slot"><div class="head"><label><b>${esc(RUB[s.r])}</b><i>${i ? esc(i.h) : 'Идея не выбрана'}</i></label><span class="when">${WD[s.d.getDay()]} ${short(s.d)}</span></div>${i ? (S.shot[i.id] ? '<span class="status">снято ✓</span>' : `<button class="btn ghost sm" type="button" data-shot="${esc(i.id)}">Снято</button>`) : ''}</div>`; }).join('')}
      <ul class="check"><li>Протереть объектив камеры</li><li>Свет строго спереди</li><li>Снимать строго лицом к окну</li></ul>
      <button class="btn ghost wide" type="button" data-copy="prompt">Скопировать промпт для сценариев</button>`;
  }
  // прогресс недели
  const m = key(t) < START ? parse(START) : monday(t), ws = slots(m);
  const done = ws.filter(s => S.done[s.id]).length;
  $('week-range').textContent = short(m) + '–' + short(add(m, 6));
  $('week-bar').style.width = Math.round(done / ws.length * 100) + '%';
  const reels = ws.filter(s => s.k === 'reel'), rd = reels.filter(s => S.done[s.id]).length;
  $('week-note').textContent = `Сделано ${done} из ${ws.length}: Reels ${rd} из ${reels.length}, пост ${ws.some(s => s.k === 'post' && S.done[s.id]) ? 'вышел' : 'ещё нет'}, сторис ${ws.filter(s => s.k === 'st' && S.done[s.id]).length} из 3.`;
  // заявки
  const lt = S.leads[k] || {};
  let wk = 0; for (let i = 0; i < 7; i++) { const e = S.leads[key(add(monday(t), i))]; if (e) wk += Object.values(e).reduce((a, b) => a + b, 0); }
  const td = Object.values(lt).reduce((a, b) => a + b, 0);
  $('leads-sum').textContent = 'сегодня ' + td + ' · неделя ' + wk;
  $('chips').innerHTML = CODES.map(c => `<button class="chip" type="button" data-lead="${esc(c)}">${esc(c)}<em>${lt[c] || 0}</em></button>`).join('');
  $('undo').hidden = !lastLead;
}
let lastLead = null;

// ---------- План ----------
let weeksShown = 4;
function vPlan() {
  const open = new Set([...document.querySelectorAll('#weeks details[open]')].map(x => x.dataset.w));
  const s0 = planStart();
  $('weeks').innerHTML = Array.from({length: weeksShown}, (_, i) => {
    const m = add(s0, 7 * i), wi = weekInfo(m), ss = slots(m), id = key(m);
    const nd = ss.filter(s => S.done[s.id]).length;
    const isOpen = open.size ? open.has(id) : i < 2;
    return `<details class="week ${i === 0 ? 'now' : ''}" data-w="${id}"${isOpen ? ' open' : ''}>
      <summary><b>Неделя ${wi.ab}${wi.ab === 'A' ? ' · съёмка' : ''}</b><small>${short(m)}–${short(add(m, 6))} · ${nd}/${ss.length}</small></summary>
      ${ss.map(s => slotRow(s, true)).join('')}</details>`;
  }).join('');
}

// ---------- Идеи: доска ----------
let rubF = 'all', flashT;
const COLS = [['idea', 'Идеи'], ['plan', 'В плане'], ['shot', 'Снято'], ['out', 'Вышло']];
function ideaStatus(id) {
  const sid = Object.keys(S.slots).find(k => S.slots[k] === id);
  return sid ? {sid, d: parse(sid.slice(0, 10)), done: !!S.done[sid]} : null;
}
function colOf(x) { const st = ideaStatus(x.id); return !st ? 'idea' : st.done ? 'out' : S.shot[x.id] ? 'shot' : 'plan'; }
function ideaCard(x, col) {
  const st = ideaStatus(x.id), when = st ? WD[st.d.getDay()] + ' ' + short(st.d) : '';
  const late = st && !st.done && key(st.d) < key(new Date());
  const acts = {
    idea: `<button class="btn sm" type="button" data-plan="${esc(x.id)}">В план</button>${x.mine ? `<button class="link" type="button" data-delmy="${esc(x.id)}">Удалить</button>` : ''}`,
    plan: `<button class="btn sm" type="button" data-shot="${esc(x.id)}">Снято</button><button class="link" type="button" data-unplan="${esc(x.id)}">Убрать из плана</button>`,
    shot: `<span class="note">Отметь галочкой в «Плане», когда выйдет</span><button class="link" type="button" data-unshot="${esc(x.id)}">Не снято</button>`,
    out: ''
  }[col];
  return `<article class="icard"><div class="meta"><span class="tag">${esc(RUB[x.r])}</span>${when ? `<span class="${late ? 'warn' : 'status'}">${late ? 'не отмечено: ' : ''}${when}</span>` : ''}</div>
    <b>${esc(x.h)}</b>${x.g && col === 'idea' ? `<p>${esc(x.g)}</p>` : ''}${x.c && col !== 'out' ? `<p>CTA: ${esc(x.c)}</p>` : ''}
    ${acts ? `<div class="meta acts">${acts}</div>` : ''}</article>`;
}
function vIdeas() {
  const list = all().filter(x => rubF === 'all' || x.r === rubF);
  const by = Object.fromEntries(COLS.map(([c]) => [c, []]));
  list.forEach(x => by[colOf(x)].push(x));
  $('cols-nav').innerHTML = COLS.map(([c, l]) => `<button class="chip" type="button" data-col="${c}">${l}<em>${by[c].length}</em></button>`).join('');
  $('ideas-box').innerHTML = COLS.map(([c, l]) => `<div class="col" id="col-${c}"><h3>${l}<span>${by[c].length}</span></h3>
    ${by[c].map(x => ideaCard(x, c)).join('') || `<p class="note">${{idea: 'Все идеи уже в работе', plan: 'Нажми «В план» у идеи', shot: 'Отмечай «Снято» после съёмки', out: 'Здесь будут вышедшие ролики'}[c]}</p>`}</div>`).join('');
}
function planIdea(id) {
  const x = ideaOf(id), t = new Date(), s0 = planStart();
  for (let w = 0; w < 12; w++) for (const s of slots(add(s0, 7 * w))) {
    if (s.k === 'reel' && s.r === x.r && key(s.d) >= key(t) && !S.slots[s.id] && !S.done[s.id]) {
      S.slots[s.id] = id; commit(); flash('flash', 'Добавлено на ' + WD[s.d.getDay()] + ' ' + short(s.d)); return;
    }
  }
  flash('flash', 'Свободных дней этой рубрики нет. Выбери день во вкладке «План».');
}
function flash(id, text) { $(id).textContent = text; clearTimeout(flashT); flashT = setTimeout(() => { $(id).textContent = ''; }, 3500); }

// ---------- Статистика ----------
let armed = null, sortBy = 'd';
const spkOf = r => r.v ? (r.s || 0) / r.v * 1000 : 0;
function quarter(t) {
  const b = key(t) < '2027-01-01' ? parse('2027-01-01') : t;
  const q0 = new Date(b.getFullYear(), Math.floor(b.getMonth() / 3) * 3, 1);
  return {q0, q1: new Date(q0.getFullYear(), q0.getMonth() + 3, 0), n: Math.floor(q0.getMonth() / 3) + 1, y: q0.getFullYear()};
}
function vGoals() {
  const t = new Date(), g = S.goals, {q0, q1, n, y} = quarter(t), a = key(q0), z = key(q1);
  $('q-name').textContent = n + '-й квартал ' + y;
  const pace = Math.max(0, Math.min(1, (t - q0) / (add(q1, 1) - q0)));
  const fol = S.followers.slice().sort((p, q) => p.d < q.d ? -1 : 1).pop();
  const reels = Object.keys(S.done).filter(k => k.endsWith('-reel') && k.slice(0, 10) >= a && k.slice(0, 10) <= z).length;
  let leads = 0; for (const d in S.leads) if (d >= a && d <= z) leads += Object.values(S.leads[d]).reduce((p, q) => p + q, 0);
  const rows = [
    ['Подписчики', fol ? fol.n : 0, g.fol, 'к ' + short(parse(g.by)), null],
    ['Reels', reels, g.reels, 'за квартал', pace],
    ['Заявки в Директ', leads, g.leads, 'за квартал', pace]
  ];
  $('goals').innerHTML = rows.map(([l, v, tg, sub, p]) => `<div class="goal"><div class="goal-h"><span>${l} <small>${sub}</small></span><b>${num(v)} <small>из ${num(tg)}</small></b></div>
    <div class="progress"><div style="width:${Math.min(100, v / Math.max(1, tg) * 100)}%"></div>${p !== null ? `<span class="pace" style="left:${(p * 100).toFixed(1)}%" title="где нужно быть сегодня"></span>` : ''}</div></div>`).join('') +
    '<p class="note">Черта на полосе — где нужно быть к сегодняшнему дню.</p>';
  if (!$('goal-form').contains(document.activeElement)) { $('g-fol').value = g.fol; $('g-by').value = g.by; $('g-reels').value = g.reels; $('g-leads').value = g.leads; }
}
function vStats() {
  vGoals();
  const t = new Date(), from = key(add(t, -30));
  const cmp = {d: r => r.d, spk: spkOf, v: r => r.v || 0, sv: r => r.sv || 0, l: r => r.l || 0}[sortBy];
  const rs = S.reels.slice().sort((a, b) => cmp(a) < cmp(b) ? 1 : cmp(a) > cmp(b) ? -1 : 0);
  const last = rs.filter(r => r.d >= from);
  const sum = (a, f) => a.reduce((s, r) => s + (Number(r[f]) || 0), 0);
  const v = sum(last, 'v'), spk = v ? sum(last, 's') / v * 1000 : 0;
  const withW = last.filter(r => r.w > 0);
  $('kpis').innerHTML = [
    ['main', last.length ? one(spk) : '—', 'отправок на 1000 просмотров'],
    ['', last.length, 'роликов'],
    ['', last.length ? num(v / last.length) : '—', 'просмотров в среднем'],
    ['', withW.length ? one(sum(withW, 'w') / withW.length) + ' с' : '—', 'среднее время просмотра']
  ].map(([c, b, s]) => `<div class="kpi ${c}"><b>${b}</b><span>${s}</span></div>`).join('');
  // рубрики
  const by = RK.map(r => { const a = S.reels.filter(x => x.r === r && x.v > 0); const vv = sum(a, 'v'); return {r, n: a.length, k: vv ? sum(a, 's') / vv * 1000 : 0}; }).filter(x => x.n);
  const mx = Math.max(1, ...by.map(x => x.k));
  $('rub-card').hidden = !by.length;
  $('rub-bars').innerHTML = by.sort((a, b) => b.k - a.k).map(x => `<div class="rbar"><span>${esc(RUB[x.r])}</span><div class="t"><div style="width:${Math.max(2, x.k / mx * 100)}%"></div></div><span>${one(x.k)}</span></div>`).join('');
  // таблица
  $('reels-count').textContent = rs.length ? rs.length + ' шт.' : '';
  $('reels-body').innerHTML = rs.length ? rs.map(r => `<tr><td>${short(parse(r.d))}</td><td>${esc(r.t)}<br><small class="note">${esc(RUB[r.r] || '')}</small></td><td>${num(r.v || 0)}</td><td>${r.w ? one(r.w) + ' с' : '—'}</td><td>${num(r.s || 0)}</td><td><b>${r.v ? one(spkOf(r)) : '—'}</b></td><td>${num(r.l || 0)}</td><td>${num(r.sv || 0)}</td><td>${num(r.f || 0)}</td><td>${num(r.m || 0)}</td><td><button class="del ${armed === r.id ? 'arm' : ''}" type="button" data-del="${esc(r.id)}">${armed === r.id ? 'Точно?' : 'Удалить'}</button></td></tr>`).join('')
    : '<tr><td colspan="11" class="note">Пока пусто. Добавь первый ролик через 2–3 дня после публикации.</td></tr>';
  drawFollowers();
}
function drawFollowers() {
  const box = $('fol-chart'), pts = S.followers.slice().sort((a, b) => a.d < b.d ? -1 : 1);
  $('fol-now').textContent = pts.length ? 'сейчас ' + num(pts[pts.length - 1].n) : '';
  if (pts.length < 2) { box.innerHTML = '<p class="note">График появится после двух записей. Записывай число раз в неделю.</p>'; return; }
  const W = Math.max(280, box.clientWidth || 320), H = 170, L = 46, R = 14, T = 14, B = 26;
  const t0 = parse(pts[0].d), t1 = parse(pts[pts.length - 1].d);
  let lo = Math.min(...pts.map(p => p.n)), hi = Math.max(...pts.map(p => p.n)); if (hi === lo) hi = lo + 10;
  const x = d => L + (parse(d) - t0) / Math.max(1, t1 - t0) * (W - L - R);
  const y = n => T + (1 - (n - lo) / (hi - lo)) * (H - T - B);
  const path = pts.map((p, i) => (i ? 'L' : 'M') + x(p.d).toFixed(1) + ',' + y(p.n).toFixed(1)).join('');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Подписчики по датам">
    <line x1="${L}" x2="${W - R}" y1="${y(lo)}" y2="${y(lo)}" stroke="var(--line)"/><line x1="${L}" x2="${W - R}" y1="${y(hi)}" y2="${y(hi)}" stroke="var(--line)"/>
    <text x="${L - 8}" y="${y(lo) + 4}" text-anchor="end">${num(lo)}</text><text x="${L - 8}" y="${y(hi) + 4}" text-anchor="end">${num(hi)}</text>
    <path d="${path}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map(p => `<circle cx="${x(p.d)}" cy="${y(p.n)}" r="5" fill="var(--accent)" stroke="var(--panel)" stroke-width="2"><title>${short(parse(p.d))}: ${num(p.n)}</title></circle>`).join('')}
    <text x="${L}" y="${H - 6}">${short(t0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${short(t1)}</text></svg>`;
}

// ---------- Ещё ----------
function vMore() {
  $('tips').innerHTML = MOSSERI.map(([b, s]) => `<div class="tip"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('');
}

// ---------- навигация ----------
const VIEWS = ['today', 'plan', 'stats', 'ideas', 'more'];
let view = 'today';
function render() {
  vHeader();
  ({today: vToday, plan: vPlan, stats: vStats, ideas: vIdeas, more: vMore})[view]();
}
function show(v) {
  view = VIEWS.includes(v) ? v : 'today';
  document.querySelectorAll('[data-view]').forEach(s => s.hidden = s.dataset.view !== view);
  document.querySelectorAll('.nav a').forEach(a => a.dataset.tab === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  render();
  window.scrollTo(0, 0);
}
addEventListener('hashchange', () => show(location.hash.slice(1)));

// ---------- события ----------
function setSlot(id, on) { if (on) S.done[id] = true; else delete S.done[id]; commit(); }
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.slot) setSlot(el.dataset.slot, el.checked);
  if (el.dataset.pick) { if (el.value) { for (const k in S.slots) if (S.slots[k] === el.value) delete S.slots[k]; S.slots[el.dataset.pick] = el.value; } else delete S.slots[el.dataset.pick]; commit(); }
});
document.addEventListener('click', e => {
  const b = e.target.closest('button,a');
  if (!b) return;
  const d = b.dataset;
  if (d.lead) { const k = key(new Date()); S.leads[k] = S.leads[k] || {}; S.leads[k][d.lead] = (S.leads[k][d.lead] || 0) + 1; lastLead = {k, c: d.lead}; commit(); }
  if (d.plan) planIdea(d.plan);
  if (d.unplan) { for (const k in S.slots) if (S.slots[k] === d.unplan) delete S.slots[k]; delete S.shot[d.unplan]; commit(); }
  if (d.shot) { S.shot[d.shot] = true; commit(); flash('flash', 'Отмечено как снятое'); }
  if (d.unshot) { delete S.shot[d.unshot]; commit(); }
  if (d.col) { const c = $('col-' + d.col); if (c) c.scrollIntoView({behavior: 'smooth', block: 'nearest', inline: 'start'}); }
  if (d.delmy) { S.my = S.my.filter(x => x.id !== d.delmy); commit(); }
  if (d.del) { if (armed === d.del) { S.reels = S.reels.filter(r => r.id !== d.del); armed = null; commit(); } else { armed = d.del; vStats(); } }
  if (d.copy) copy($(d.copy).textContent, b);
});
$('undo').addEventListener('click', () => {
  if (!lastLead) return;
  const e = S.leads[lastLead.k]; if (e && e[lastLead.c]) e[lastLead.c]--;
  lastLead = null; commit();
});
function copy(text, btn) {
  const old = btn.textContent;
  navigator.clipboard.writeText(text).then(() => { btn.textContent = 'Скопировано ✓'; }, () => {
    const r = document.createRange(); r.selectNodeContents($('prompt')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    btn.textContent = 'Текст выделен — скопируй вручную';
  });
  setTimeout(() => { btn.textContent = old; }, 2500);
}
$('reel-form').addEventListener('submit', e => {
  e.preventDefault();
  const n = id => Math.max(0, Number($(id).value) || 0);
  S.reels.push({id: 'r' + Date.now(), d: $('r-d').value || key(new Date()), t: $('r-t').value.trim(), r: $('r-r').value, v: n('r-v'), w: n('r-w'), s: n('r-s'), l: n('r-l'), sv: n('r-sv'), f: n('r-f'), m: n('r-m')});
  ['r-t', 'r-v', 'r-w', 'r-s', 'r-l', 'r-sv', 'r-f', 'r-m'].forEach(id => $(id).value = '');
  commit();
});
$('fol-form').addEventListener('submit', e => {
  e.preventDefault();
  const n = parseInt($('fol-n').value, 10); if (!(n >= 0)) return;
  const k = key(new Date()); S.followers = S.followers.filter(p => p.d !== k).concat({d: k, n});
  $('fol-n').value = ''; commit();
});
$('my-form').addEventListener('submit', e => {
  e.preventDefault();
  const h = $('my-h').value.trim(); if (!h) return;
  S.my.push({id: 'm' + Date.now(), r: $('my-r').value, h, g: '', c: ''});
  $('my-h').value = ''; rubF = 'all'; $('rub-filter').value = 'all'; commit(); flash('flash', 'Идея добавлена в банк');
});
$('goal-form').addEventListener('submit', e => {
  e.preventDefault();
  const n = id => Math.max(1, parseInt($(id).value, 10) || 1);
  S.goals = {fol: n('g-fol'), by: /^\d{4}-\d{2}-\d{2}$/.test($('g-by').value) ? $('g-by').value : S.goals.by, reels: n('g-reels'), leads: n('g-leads')};
  document.activeElement.blur(); e.target.closest('details').open = false; commit();
});
$('sort').addEventListener('change', e => { sortBy = e.target.value; armed = null; vStats(); });
$('rub-filter').addEventListener('change', e => { rubF = e.target.value; vIdeas(); });
$('export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(S, null, 1)], {type: 'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pult-dashi-' + key(new Date()) + '.json';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  flash('data-flash', 'Копия скачана');
});
$('import').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (!d || typeof d !== 'object' || !('done' in d)) throw 0; S = fill(d); commit(); flash('data-flash', 'Данные загружены'); }
  catch (err) { flash('data-flash', 'Это не файл копии Пульта'); }
  e.target.value = '';
});

// установка приложения (Android, Chrome)
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('install').hidden = false; });
$('install').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('install').hidden = true; });
if (matchMedia('(display-mode: standalone)').matches) $('install-note').textContent = 'Приложение установлено на этот телефон.';

// ---------- запуск ----------
const rubOpts = RK.map(r => `<option value="${r}">${esc(RUB[r])}</option>`).join('');
$('r-r').innerHTML = rubOpts; $('my-r').innerHTML = rubOpts;
$('rub-filter').innerHTML = '<option value="all">Все рубрики</option>' + rubOpts;
$('r-d').value = key(new Date());
$('idea-list').innerHTML = all().map(x => `<option value="${esc(x.h)}">`).join('');
$('doc-link').href = DOC_URL;
new ResizeObserver(() => { if (view === 'stats') drawFollowers(); }).observe($('fol-chart'));
show(location.hash.slice(1));
setInterval(() => { if (!document.hidden) vHeader(); }, 60000);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
