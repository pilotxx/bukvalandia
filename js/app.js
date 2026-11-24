'use strict';
/* ============================================================
   Букваландия — приложение
   ============================================================ */

const KEY = 'bukvalandia_v1';   // ключ хранилища не меняем: в нём прогресс ребёнка
const VERSION = 7;   // 7 — с версии программы 16 (6 занимала линия Codex на GitHub)
const LESSON_LEN = 10;
let S = null;               // состояние
let TAB = 'map';
let SHOP_TAB = 'food';
let L = null;               // активный урок / бой / работа над ошибками
let modalOpen = 0;
const Q = [];               // очередь праздничных окон
const ACTIVE = { ms: 0, last: Date.now(), due: false };

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
function defaults() {
  return {
    v: VERSION, created: Date.now(), name: '', onboarded: false, subject: 'ru', seenSubjects: {},
    coins: 0, earned: 0, xp: 0,
    stars: {}, stats: {}, bosses: {}, weakKnown: {},
    history: {}, streak: { last: '', count: 0, best: 0 }, bestCombo: 0,
    pet: { species: 'dragon', name: '', color: null, hat: null, glasses: null, neck: null, body: null, feet: null, back: null, costume: null, satiety: 70, tick: Date.now(), stageSeen: 0, maxStage: 0, microSeen: 0 },
    owned: { th_sky: true, ball: true }, food: {}, hidden: {},
    room: { pos: {} }, costumes: {}, memoSeen: {}, riddle: { day: '', n: 0 }, greetDay: '',
    piggy: { goal: null, saved: 0 },
    gameProg: {},
    theme: 'sky', ach: {}, mistakes: [],
    mul: { facts: {}, unlocked: 2 },
    weekly: { week: '', ids: [], prog: {}, done: {}, bonus: false, days: [] },
    counters: { lessons: 0, correct: 0, wrong: 0, perfect: 0, fixed: 0, bought: 0, fed: 0, weeklyAll: 0, polyDays: 0, play: 0, riddles: 0, piggy: 0 },
    records: { balloons: 0, memory: 0 },
    settings: { sound: true, tts: true, petVoice: true, dailyLimit: 700, breakMin: 20, openAll: false, sleepFrom: 21, piggyShare: 50, autoBackup: true, lv: {} },
    parent: {
      pin: null, requests: [], coinLog: [],
      prizes: [{ id: 'p1', name: 'Выбрать десерт на ужин', price: 1000 }, { id: 'p2', name: '30 минут мультиков', price: 1500 }, { id: 'p3', name: 'Поход в кино', price: 6000 }],
    },
    giftNews: [],
    /* этап 4: двор, желания, память, коллекции, раскраски, сказки (js/yard.js) */
    life: { beds: [], wDay: '', wishes: [], allDay: '', petDay: '', mem: [], memInit: false, coll: {}, shows: {}, art: {}, artLast: '',
      findDay: '', finds: 0, appleDay: '', snow: { day: '', n: 0 }, lessonAt: 0, lessonDay: '', yardVisits: 0 },
    /* этап 5: награды за главных боссов (js/bigrew.js): школа питомца, путешествие, свой остров */
    big: { seen: {}, opened: {}, school: { pts: 0, n: 0 }, trip: { done: {}, best: {}, all: 0, greet: 0 }, isl: { size: 0, cells: {}, store: {}, built: 0, spent: 0 } },
    lastBackup: 0, lastAutoDay: '', limitToast: '',
  };
}
function merge(d, o) {
  if (o === undefined || o === null) return d;
  if (typeof d !== 'object' || d === null || Array.isArray(d) || typeof o !== 'object' || Array.isArray(o)) return o;
  const r = { ...d };
  for (const k of Object.keys(o)) r[k] = merge(d[k], o[k]);
  return r;
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const prev = raw ? JSON.parse(raw) : null;
    /* перед первым запуском новой версии — нетронутая копия прежнего сохранения (идея из версии Codex) */
    if (prev && (prev.v || 1) < VERSION) {
      try { if (!localStorage.getItem(KEY + '_before_v16')) localStorage.setItem(KEY + '_before_v16', raw); } catch (e) { /* основное сохранение не трогаем */ }
    }
    S = prev ? merge(defaults(), prev) : defaults();
  } catch (e) { S = defaults(); }
  migrate();
}
/* Перенос прогресса со старых версий: ничего из заработанного не теряется */
function migrate() {
  if ((S.v || 1) < 2) {
    const t = totalStars();
    let st = 0; PET_STAGES_V1.forEach((at, i) => { if (t >= at) st = i; });
    S.pet.maxStage = Math.max(S.pet.maxStage || 0, st);           // питомец не «уменьшится» из-за новых порогов
    if (S.settings.dailyLimit === 500) S.settings.dailyLimit = 700; // предметов стало больше
    if (S.onboarded) S.seenSubjects = { ru: true };                 // покажем новость про Числоград
    else S.seenSubjects = { ru: true, math: true };
  }
  if ((S.v || 1) < 3) {
    /* пороги роста питомца выросли (появился английский) — сохраняем достигнутую стадию */
    const t = totalStars();
    let st = 0; [0, 1, 20, 60, 130].forEach((at, i) => { if (t >= at) st = i; });
    S.pet.maxStage = Math.max(S.pet.maxStage || 0, st);
  }
  if ((S.v || 1) < 4) {
    /* версия 4: комната, копилка, взросление по шагам — мяч в подарок, старые шаги роста не показываем заново */
    S.owned.ball = true;
    S.pet.microSeen = PET_MICRO.filter(m => totalStars() >= m.at).length;
  }
  if ((S.v || 1) < 5) {
    /* версия 5: побеждённые боссы — плюшевые игрушки в домике; уже побеждённым — сразу */
    ALL_WORLDS.forEach(w => { if (S.bosses[w.id]) S.owned['boss_' + w.boss.id] = true; });
  }
  S.v = VERSION;
  if (typeof Life !== "undefined") Life.init();   // двор и память питомца: грядки, «воспоминания» о побеждённых боссах
}
let RESETTING = false;      // идёт сброс прогресса — больше ничего не сохранять (иначе автосохранение вернёт старое)
function save() {
  if (RESETTING) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* хранилище недоступно */ }
}
/* Автосохранение: каждые 30 секунд и при сворачивании; просим браузер не стирать данные сам */
setInterval(() => { if (S) save(); }, 30000);
window.addEventListener('pagehide', () => { if (S) save(); });
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* */ }
function day() {
  const k = U.dayKey();
  if (!S.history[k]) {
    S.history[k] = { time: 0, correct: 0, wrong: 0, coins: 0, games: 0 };
    const keys = Object.keys(S.history).sort();
    while (keys.length > 120) delete S.history[keys.shift()];
  }
  return S.history[k];
}

/* ---------- Производные величины ---------- */
const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0) + Object.keys(S.bosses).length * 3;
const subjStars = s => s.worlds.reduce((a, w) => a + w.lessons.reduce((b, l) => b + (S.stars[l.id] || 0), 0) + (S.bosses[w.id] ? 3 : 0), 0);
const lvl = () => LEVEL.of(S.xp);
const petStageRaw = () => { const t = totalStars(); let s = 0; PET_STAGES.forEach((p, i) => { if (t >= p.at) s = i; }); return s; };
const petStage = () => Math.max(petStageRaw(), S.pet.maxStage || 0);
const curSubj = () => SUBJ[S.subject] || SUBJECTS[0];
const petColor = () => (S.pet.color && ITEMS[S.pet.color]) ? ITEMS[S.pet.color].color : PET_SPECIES[S.pet.species].color;
const petMood = () => S.pet.satiety < 30 ? 'sad' : 'happy';
const itemOf = id => id && ITEMS[id] ? ITEMS[id] : null;
function petSVG(extra = {}) {
  const c = activeCostume();
  const o = {
    species: S.pet.species, color: petColor(), stage: petStage(), grow: totalStars(),
    hat: itemOf(S.pet.hat), glasses: itemOf(S.pet.glasses), neck: itemOf(S.pet.neck),
    body: itemOf(S.pet.body), feet: itemOf(S.pet.feet), back: itemOf(S.pet.back),
    mood: petMood(), setIcon: c ? c.icon : null,
  };
  Object.keys(extra).forEach(k => { if (extra[k] !== undefined) o[k] = extra[k]; });
  return Pet.svg(o);
}
const streakNow = () => {
  const y = U.dayKey(new Date(Date.now() - 86400000));
  return (S.streak.last === U.dayKey() || S.streak.last === y) ? S.streak.count : 0;
};
const prevWorld = w => w.wi > 0 ? w.subject.worlds[w.wi - 1] : null;
/* мир открыт: первый, «открыть всё», побеждён прошлый босс или все темы прошлого мира выключены взрослым */
const worldOpen = w => w.wi === 0 || S.settings.openAll || !!S.bosses[prevWorld(w).id] || (Level.worldOff(prevWorld(w)) && worldOpen(prevWorld(w)));
/* предыдущая включённая тема того же мира (выключенные взрослым пропускаются) */
const prevOnLesson = les => les.world.lessons.slice(0, les.li).filter(Level.on).pop() || null;
function lessonOpen(les) {
  if (!Level.on(les) || !worldOpen(les.world)) return false;
  const prev = prevOnLesson(les);
  if (S.settings.openAll || !prev) return true;
  return (S.stars[prev.id] || 0) >= 1;
}
const bossReady = w => worldOpen(w) && !Level.worldOff(w) && Level.lessons(w).every(l => (S.stars[l.id] || 0) >= 2);
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/* ---------- Свежесть темы: мягкая защита от повторов ради монет ----------
   Тема изучается (0–1★) — всегда полная награда.
   С 2★: 1-й раз за день 100%, 2-й — 60%, 3-й — 30%, дальше 10%; назавтра восстанавливается.
   Освоенная тема (3★) — 50%, но раз в неделю «Пора повторить!» даёт 100% (интервальное повторение). */
const REVIEW_DAYS = 7;
const FRESH = [1, 0.6, 0.3, 0.1];
function rewardInfo(key, stars) {
  const st = S.stats[key] || {};
  const today = st.day === U.dayKey() ? (st.today || 0) : 0;
  const fresh = FRESH[Math.min(3, today)];
  if (stars < 2) return { f: 1, kind: 'learn', today };
  if (stars < 3) return { f: fresh, kind: today ? 'tired' : 'ok', today };
  const days = st.lastAt ? (Date.now() - st.lastAt) / 86400000 : 99;
  if (days >= REVIEW_DAYS && !today) return { f: 1, kind: 'review', today };
  return { f: 0.5 * fresh, kind: today ? 'tired' : 'mastered', today, days };
}
const lessonReward = id => rewardInfo(id, S.stars[id] || 0);
const bossReward = w => rewardInfo('boss_' + w.id, S.bosses[w.id] ? 3 : 0);
function markPlayed(key) {
  const st = S.stats[key] || (S.stats[key] = { plays: 0, best: 0, last: 0 });
  if (st.day !== U.dayKey()) { st.day = U.dayKey(); st.today = 0; }
  st.today++; st.lastAt = Date.now();
  return st;
}
/* Следующая полезная тема: незавершённая и открытая, иначе тема «пора повторить» */
function recommendLesson(subj = curSubj(), except = null) {
  const all = subj.worlds.flatMap(w => w.lessons).filter(l => l.id !== except && lessonOpen(l));
  return all.find(l => (S.stars[l.id] || 0) === 0) || all.find(l => (S.stars[l.id] || 0) < 3 && lessonReward(l.id).f === 1)
    || all.find(l => lessonReward(l.id).kind === 'review') || null;
}
/* Ошибки «созревают» к следующему дню — так лучше запоминается и нельзя ошибаться нарочно ради монет */
const dayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const readyMistakes = subj => S.mistakes.filter(m => LESSONS[m.l] && LESSONS[m.l].subject === subj && Level.on(LESSONS[m.l]) && m.t < dayStart());
const subjMistakes = subj => S.mistakes.filter(m => LESSONS[m.l] && LESSONS[m.l].subject === subj && Level.on(LESSONS[m.l]));

/* ---------- Время: смена дня, голод питомца, неделя ---------- */
function tick() {
  day();
  const now = Date.now();
  const h = (now - S.pet.tick) / 3600000;
  if (h > 0) { S.pet.satiety = Math.max(0, S.pet.satiety - h * 1.5); S.pet.tick = now; }
  ensureWeek();
}

/* ============================================================
   НАГРАДЫ
   ============================================================ */
function earnCoins(n, bypass = false) {
  n = Math.max(0, Math.round(n));
  let add = n;
  const d = day();
  if (!bypass) {
    const lim = S.settings.dailyLimit;
    if (lim > 0) add = Math.min(n, Math.max(0, lim - d.coins));
    d.coins += add;
    if (lim > 0 && d.coins >= lim && S.limitToast !== U.dayKey()) {
      S.limitToast = U.dayKey();
      celebrate(() => modal({
        html: `<div class="m-icon">🌙</div><h2>Монетки на сегодня собраны!</h2><p>Отличная работа! Звёзды и опыт продолжают копиться, а новые монетки будут завтра.</p>`,
      }));
    }
  }
  /* Доля заработка — в копилку на выбранную цель (сверх цены не копится) */
  const g = piggyGoal();
  const pig = g ? Math.min(Math.round(add * (S.settings.piggyShare || 0) / 100), Math.max(0, g.price - S.piggy.saved)) : 0;
  if (pig) {
    S.piggy.saved += pig;
    if (S.piggy.saved >= g.price) celebrate(() => { Sound.play('star'); modal({ cls: 'celebrate', html: `<div class="m-icon">🐷</div><h2>Копилка полна!</h2><p>Накоплено на «${U.esc(g.name)}»! Загляни в магазин → 🐷 Копилка.</p>`, buttons: [{ label: 'Ура!', cls: 'primary', onClick: () => { TAB = 'shop'; SHOP_TAB = 'prizes'; render(); } }] }); });
  }
  S.coins += add - pig; S.earned += add;
  return add;
}
function addXP(n) {
  const before = lvl();
  S.xp += Math.round(n);
  const after = lvl();
  for (let L2 = before + 1; L2 <= after; L2++) {
    const bonus = 40 * L2;
    earnCoins(bonus, true);
    const newItems = SHOP.filter(i => i.lvl === L2);
    celebrate(() => {
      Sound.play('level'); confetti();
      modal({
        cls: 'celebrate',
        html: `<div class="lvl-burst">${L2}</div><h2>Новый уровень!</h2><p>${LEVEL.title(L2) !== LEVEL.title(L2 - 1) ? `Новое звание: <b>${LEVEL.title(L2)}</b>!` : 'Так держать!'}</p><p class="reward">+${bonus} <i class="ci"></i></p>
          ${newItems.length ? `<p class="small">В магазине открылось:</p><div class="unlock-row">${newItems.map(i => `<span title="${i.name}">${i.icon}</span>`).join('')}</div>` : ''}`,
        buttons: [{ label: 'Ура!', cls: 'primary' }],
      });
    });
  }
}

const ACH_TEST = {
  first: () => S.counters.lessons >= 1,
  star3: () => Object.values(S.stars).some(v => v >= 3),
  stars10: () => totalStars() >= 10, stars30: () => totalStars() >= 30, stars60: () => totalStars() >= 60, stars100: () => totalStars() >= 100,
  streak3: () => S.streak.best >= 3, streak7: () => S.streak.best >= 7, streak14: () => S.streak.best >= 14, streak30: () => S.streak.best >= 30,
  combo10: () => S.bestCombo >= 10, combo25: () => S.bestCombo >= 25,
  correct100: () => S.counters.correct >= 100, correct500: () => S.counters.correct >= 500, correct1000: () => S.counters.correct >= 1000,
  perfect5: () => S.counters.perfect >= 5, fix20: () => S.counters.fixed >= 20,
  shop1: () => S.counters.bought >= 1, feed10: () => S.counters.fed >= 10,
  pet2: () => petStage() >= 2, pet3: () => petStage() >= 3, pet4: () => petStage() >= 4,
  level5: () => lvl() >= 5, level10: () => lvl() >= 10, level15: () => lvl() >= 15,
  weekly1: () => S.counters.weeklyAll >= 1,
  stars200: () => totalStars() >= 200,
  poly1: () => S.counters.polyDays >= 1, poly10: () => S.counters.polyDays >= 10,
  mul_all: () => mulLearned() >= MUL_FACTS.length,
  hero: () => SUBJ.ru.worlds.every(w => S.bosses[w.id]),
  mayor: () => SUBJ.math.worlds.every(w => S.bosses[w.id]),
  en_all: () => SUBJ.en.worlds.every(w => S.bosses[w.id]),
  stars300: () => totalStars() >= 300,
  play50: () => (S.counters.play || 0) >= 50, riddle10: () => (S.counters.riddles || 0) >= 10,
  costume1: () => Object.keys(S.costumes).length >= 1, costume5: () => Object.keys(S.costumes).length >= 5,
  piggy1: () => (S.counters.piggy || 0) >= 1,
};
ALL_WORLDS.forEach(w => { ACH_TEST['boss_' + w.id] = () => !!S.bosses[w.id]; });
const mulBox = (a, b) => (S.mul.facts[mulKey(a, b)] || {}).b || 0;
const mulLearned = () => MUL_FACTS.filter(([a, b]) => mulBox(a, b) >= 3).length;

function checkAch() {
  ACH.forEach(a => {
    if (S.ach[a.id] || !ACH_TEST[a.id] || !ACH_TEST[a.id]()) return;
    S.ach[a.id] = Date.now();
    earnCoins(a.reward, true);
    celebrate(() => {
      Sound.play('star');
      modal({
        cls: 'celebrate',
        html: `<div class="medal-big">${a.icon}</div><p class="small">Новая медаль!</p><h2>${a.name}</h2><p>${a.desc}</p><p class="reward">+${a.reward} <i class="ci"></i></p>`,
        buttons: [{ label: 'Здорово!', cls: 'primary' }],
      });
    });
  });
}

/* ---------- Недельные испытания ---------- */
function ensureWeek() {
  const wk = U.weekKey();
  if (S.weekly.week === wk) return;
  const rnd = U.seeded(U.hash(wk));
  const below3 = Object.keys(LESSONS).filter(id => (S.stars[id] || 0) < 3).length;
  let pool = WEEKLY_POOL.filter(c => (c.ev !== 'star' || TOTAL_STARS - totalStars() >= c.goal + 2) && (c.ev !== 'three' || below3 >= 4));
  pool = pool.map(c => [rnd(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  S.weekly = { week: wk, ids: pool.slice(0, 3).map(c => c.id), prog: {}, done: {}, bonus: false, days: [] };
}
function weekly(ev, n = 1) {
  S.weekly.ids.forEach(id => {
    const c = WEEKLY_POOL.find(x => x.id === id);
    if (!c || c.ev !== ev || S.weekly.done[id]) return;
    S.weekly.prog[id] = c.max ? Math.max(S.weekly.prog[id] || 0, n) : (S.weekly.prog[id] || 0) + n;
    if (S.weekly.prog[id] >= c.goal) {
      S.weekly.done[id] = true;
      earnCoins(WEEKLY_REWARD, true);
      celebrate(() => {
        Sound.play('star');
        modal({ cls: 'celebrate', html: `<div class="m-icon">📅</div><p class="small">Испытание недели выполнено!</p><h2>${c.text}</h2><p class="reward">+${WEEKLY_REWARD} <i class="ci"></i></p>`, buttons: [{ label: 'Отлично!', cls: 'primary' }] });
      });
    }
  });
  if (!S.weekly.bonus && S.weekly.ids.length && S.weekly.ids.every(id => S.weekly.done[id])) {
    S.weekly.bonus = true;
    S.counters.weeklyAll++;
    autoBackup();
    const item = EXCLUSIVE.find(x => !S.owned[x.id]);
    if (item) S.owned[item.id] = true;
    celebrate(() => {
      Sound.play('level'); confetti();
      modal({
        cls: 'celebrate',
        html: item
          ? `<div class="medal-big">${item.icon}</div><p class="small">Все испытания недели пройдены!</p><h2>Редкий подарок: ${item.name}</h2><p>Его нельзя купить в магазине. Он уже стоит в домике питомца!</p>`
          : `<div class="medal-big">🎁</div><h2>Все испытания недели пройдены!</h2><p class="reward">+300 <i class="ci"></i></p>`,
        buttons: [{ label: 'Ура!', cls: 'primary' }],
      });
      if (!item) earnCoins(300, true);
    });
  }
}

/* ---------- Ошибки (интервальное повторение) ---------- */
function addMistake(l, i, label) {
  const m = S.mistakes.find(x => x.l === l && x.i === i);
  if (m) { m.n++; m.t = Date.now(); m.label = label; }
  else S.mistakes.push({ l, i, n: 1, t: Date.now(), label });
  /* список полон — убираем самые редкие и старые, но только что сделанная ошибка остаётся всегда */
  if (S.mistakes.length > 80) {
    const cur = m || S.mistakes[S.mistakes.length - 1];
    S.mistakes.sort((a, b) => b.n - a.n || b.t - a.t);
    S.mistakes = [cur, ...S.mistakes.filter(x => x !== cur)].slice(0, 80);
  }
}
function fixMistake(l, i) {
  const k = S.mistakes.findIndex(x => x.l === l && x.i === i);
  if (k < 0) return false;
  S.mistakes[k].n--;
  if (S.mistakes[k].n <= 0) S.mistakes.splice(k, 1);
  S.counters.fixed++;
  weekly('fix');
  return true;
}

/* ============================================================
   ОКНА, ТОСТЫ, КОНФЕТТИ
   ============================================================ */
function modal({ html, buttons = [{ label: 'Хорошо', cls: 'primary' }], cls = '', onClose, dismiss = true }) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${cls}" role="dialog">${html}<div class="modal-btns">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-mb="${i}">${b.label}</button>`).join('')}</div></div>`;
  $('#modal-root').appendChild(wrap);
  modalOpen++;
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    wrap.classList.add('out');
    setTimeout(() => wrap.remove(), 180);
    modalOpen--;
    if (onClose) onClose();
    setTimeout(flushQueue, 220);
  };
  wrap.addEventListener('click', ev => {
    /* окно уже закрывается: второе быстрое нажатие не должно повторить покупку */
    if (closed) return;
    const b = ev.target.closest('[data-mb]');
    if (b) {
      Sound.play('tap');
      const bt = buttons[+b.dataset.mb];
      const r = bt.onClick ? bt.onClick(wrap) : undefined;
      if (r !== false) close();
    } else if (dismiss && ev.target === wrap) close();
  });
  wrap.close = close;
  return wrap;
}
function confirmBox(html, yes, onYes, no = 'Отмена') {
  return modal({ html, buttons: [{ label: no, cls: 'ghost' }, { label: yes, cls: 'primary', onClick: onYes }] });
}
function celebrate(fn, first = false) { if (first) Q.unshift(fn); else Q.push(fn); }
function flushQueue() {
  if (modalOpen > 0 || L || $('.overlay')) return;
  const fn = Q.shift();
  if (fn) { fn(); save(); render(); return; }
  if (ACTIVE.due) { ACTIVE.due = false; showBreak(); }
}
function toast(text, cls = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + cls;
  t.innerHTML = text;
  $('#toast-root').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2200);
  setTimeout(() => t.remove(), 2600);
}
function confetti(n = 70) {
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#FF6B9A', '#FFD34E', '#5ED6A0', '#6EC6FF', '#B39DFF', '#FF9F43'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%';
    p.style.background = U.rnd(colors);
    p.style.animationDelay = Math.random() * 0.5 + 's';
    p.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
    p.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
    p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3600);
}
function bump(sel) {
  const el = $(sel); if (!el) return;
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}

/* ---------- Кнопка «Назад» на Android ---------- */
const Back = {
  stack: [], skip: 0,
  push(fn) { this.stack.push(fn); history.pushState({ b: this.stack.length }, ''); },
  done() { if (this.stack.length) { this.stack.pop(); this.skip++; history.back(); } },
};
window.addEventListener('popstate', () => {
  if (Back.skip) { Back.skip--; return; }
  if (modalOpen > 0) {
    const w = $$('.modal-wrap').pop();
    if (w && w.close) w.close();
    history.pushState({}, '');
    return;
  }
  const fn = Back.stack.pop();
  if (fn && fn() === false) { Back.stack.push(fn); history.pushState({}, ''); }
});

/* ============================================================
   ОТРИСОВКА: каркас
   ============================================================ */
function applyTheme() {
  document.documentElement.dataset.theme = S.theme || 'sky';
  Sound.enabled = S.settings.sound;
  Speech.enabled = S.settings.tts;
  Speech.petOn = S.settings.petVoice;
  PetVoice.load(S.pet.species);
}
function render() {
  applyTheme();
  renderTop();
  const scr = $('#screen');
  const y = scr.scrollTop;
  if (TAB === 'map') scr.innerHTML = renderMap();
  else if (TAB === 'pet') scr.innerHTML = renderPet();
  else if (TAB === 'shop') scr.innerHTML = renderShop();
  else if (TAB === 'awards') scr.innerHTML = renderAwards();
  scr.dataset.tab = TAB;
  if (TAB === 'pet') Room.mount(); else Room.unmount();
  if (scr.dataset.keep === TAB) scr.scrollTop = y;
  scr.dataset.keep = TAB;
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.arg === TAB));
  const on = $('.tabs .tab.on', scr);
  if (on) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.clientWidth / 2 + on.clientWidth / 2;
}
function renderTop() {
  const L2 = lvl(), x0 = LEVEL.start(L2), need = LEVEL.need(L2);
  const p = Math.min(1, (S.xp - x0) / need);
  const st = streakNow();
  $('#topbar').innerHTML = `
    <button class="lvl" data-act="tab" data-arg="awards" aria-label="Уровень ${L2}">
      <svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" class="ring-bg"/><circle cx="22" cy="22" r="19" class="ring" style="stroke-dasharray:${(p * 119.4).toFixed(1)} 200"/></svg>
      <span>${L2}</span></button>
    <div class="who"><b>${U.esc(S.name || 'Герой')}</b><small>${LEVEL.title(L2)}</small></div>
    <div class="chips">
      <span class="chip ${st ? 'fire' : 'cold'}" title="Дней подряд">🔥<b>${st}</b></span>
      <span class="chip" id="chip-stars" title="Звёзды">⭐<b>${totalStars()}</b></span>
      <span class="chip coin" id="chip-coins" title="Монеты"><i class="ci"></i><b>${fmt(S.coins)}</b></span>
      ${piggyGoal() ? `<button class="chip pig" id="chip-pig" data-act="piggyOpen" title="Копилка">🐷<b>${Math.min(100, Math.floor(100 * S.piggy.saved / piggyGoal().price))}%</b></button>` : ''}
    </div>
    <button class="gear" data-act="parent" aria-label="Для взрослых">⚙️</button>`;
}

/* ============================================================
   КАРТА
   ============================================================ */
function petPhrase() {
  const n = U.esc(S.name || 'друг');
  if (petStage() === 0) return 'Я ещё в яйце! Получи первую звезду — и я вылуплюсь 🥚';
  if (Room.night()) return 'Уже поздно… Пора спать! 🌙 Завтра продолжим.';
  if (S.pet.satiety < 30) return `${n}, я хочу кушать… Покорми меня, пожалуйста! 🍎`;
  const subj = curSubj();
  if (readyMistakes(subj).length >= 3) return 'Давай исправим вчерашние ошибки — так лучше запоминается! 🩹';
  const rec = recommendLesson(subj);
  if (rec && Math.random() < 0.4) return `Предлагаю тему «${rec.title}» ${rec.icon} — за неё больше всего наград!`;
  return U.rnd([`Привет, ${n}! Отправимся в путь?`, 'Каждая звезда делает меня сильнее! ⭐', 'Вперёд, к новой теме!', 'Мне так нравится учиться с тобой!',
    'Кляксус не дремлет — нужно спешить!', 'Три звезды за урок — это настоящее мастерство!', 'Позанимайся всеми предметами сегодня — будет «Учёный день»! 🎓']);
}
function mulCard() {
  const n = mulLearned(), g = S.mul.unlocked;
  return `<button class="fix-card mul-card" data-act="mul"><span class="fix-ic">✖️</span><span><b>Тренажёр таблицы умножения</b>
    <small>Выучено: ${n} из ${MUL_FACTS.length} · сейчас учим ${g === 2 ? 'таблицу на 2' : `таблицы ×2…×${g}`}</small><span class="bar"><span style="width:${100 * n / MUL_FACTS.length}%"></span></span></span><span class="go">›</span></button>`;
}
function renderMap() {
  const subj = curSubj();
  const backupDue = S.counters.lessons >= 3 && Date.now() - S.lastBackup > 7 * 86400000;
  let h = `<div class="map">
    <div class="hello" data-act="tab" data-arg="pet"><div class="hello-pet">${petSVG({ uid: 'hp' })}</div><div class="bubble">${petPhrase()}</div></div>
    <div class="subj-tabs">${SUBJECTS.map(s => `<button class="subj ${s === subj ? 'on' : ''}" data-act="subject" data-arg="${s.id}"><span>${s.icon}</span><b>${s.name}</b><small>⭐ ${subjStars(s)}/${s.total}</small></button>`).join('')}</div>`;
  if (backupDue) h += `<button class="banner warn" data-act="parent" data-arg="backup">🛟 Пора сохранить прогресс — позови взрослого</button>`;
  const ready = readyMistakes(subj), allM = subjMistakes(subj);
  if (ready.length) {
    h += `<button class="fix-card" data-act="fix"><span class="fix-pet">${petSVG({ uid: 'fx', mood: 'wow' })}</span><span><b>Питомец зовёт: исправим ошибки!</b><small>Готово к исправлению: ${ready.length} · +8 <i class="ci"></i> за каждую${day().fixBonus ? '' : ' · все исправишь — ещё +25'}</small></span><span class="go">›</span></button>`;
  } else if (allM.length) {
    h += `<div class="fix-card wait"><span class="fix-ic">🌙</span><span><b>Работа над ошибками</b><small>Сегодняшние ошибки (${allM.length}) можно будет исправить завтра — так они лучше запомнятся</small></span></div>`;
  }
  if (subj.id === 'math') h += mulCard();
  subj.worlds.forEach(w => {
    const wi = w.wi;
    if (w.g3 && !(subj.worlds[wi - 1] || {}).g3) h += `<div class="map-grade">🎒 <b>3 класс</b> — новые миры после главного босса</div>`;
    const open = worldOpen(w);
    const got = w.lessons.reduce((a, l) => a + (S.stars[l.id] || 0), 0) + (S.bosses[w.id] ? 3 : 0);
    const max = w.lessons.length * 3 + 3;
    const n = w.lessons.length + 1, gapY = 150, H = (n - 1) * gapY + 150;
    const pts = [];
    for (let i = 0; i < n; i++) pts.push([50 + Math.sin(i * 1.3 + wi * 0.9) * 24, 64 + i * gapY]);
    let path = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < n; i++) path += ` C${pts[i - 1][0]} ${pts[i - 1][1] + 58} ${pts[i][0]} ${pts[i][1] - 58} ${pts[i][0]} ${pts[i][1]}`;
    let nodes = '';
    let currentSet = false;
    w.lessons.forEach((les, i) => {
      const st = S.stars[les.id] || 0, op = lessonOpen(les), off = !Level.on(les);
      let cls = off ? 'locked off' : op ? (st ? 'done' : 'open') : 'locked';
      if (op && !st && !currentSet) { cls += ' current'; currentSet = true; }
      const rk = op && st >= 2 ? lessonReward(les.id).kind : '';
      const badge = rk === 'review' ? '<em class="nb review" title="Пора повторить">🔁</em>' : rk === 'tired' ? '<em class="nb tired" title="Тема отдыхает до завтра">💤</em>' : '';
      nodes += `<div class="nw" style="left:${pts[i][0]}%;top:${pts[i][1]}px">
        <button class="node ${cls}" data-act="lesson" data-arg="${les.id}" aria-label="${les.title}">${off ? '💤' : op ? les.icon : '🔒'}${badge}</button>
        <div class="nstars">${[1, 2, 3].map(k => `<i class="${k <= st ? 'on' : ''}">★</i>`).join('')}</div>
        <div class="ntitle">${les.title}<span class="gr">${les.grade} кл</span></div></div>`;
    });
    const bp = pts[n - 1], won = !!S.bosses[w.id], ready = bossReady(w), wOff = Level.worldOff(w);
    nodes += `<div class="nw boss" style="left:${bp[0]}%;top:${bp[1]}px">
      <button class="node bossn ${won ? 'won' : ready ? 'ready' : 'locked'}" data-act="boss" data-arg="${w.id}" aria-label="Босс ${w.boss.name}">${w.boss.emoji}${won ? '<em>✓</em>' : !ready ? '<em>🔒</em>' : ''}</button>
      <div class="ntitle bt">${won ? 'Побеждён!' : wOff ? 'Темы мира выключены' : 'Босс: ' + w.boss.name}</div></div>`;
    h += `<section class="world ${open ? '' : 'wlocked'}" style="--c1:${w.c1};--c2:${w.c2}">
      <div class="whead"><span class="wemoji">${w.emoji}</span><div><small>Мир ${wi + 1}</small><h3>${w.name}</h3></div><span class="wstars">⭐ ${got}/${max}</span></div>
      ${open ? '' : `<div class="wlock">🔒 Победи босса «${prevWorld(w).boss.name}», чтобы открыть этот мир</div>`}
      <div class="path" style="height:${H}px"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none"><path d="${path}" vector-effect="non-scaling-stroke"/></svg>${nodes}</div>
    </section>${BigRew.mapCard(w)}`;
  });
  h += `<div class="map-end">${subj.id === 'math' ? '🌆' : '🏰'} Конец пути… пока что!</div></div>`;
  return h;
}
function rewardNote(r, subj, exceptId) {
  const pct = Math.round(r.f * 100);
  let note = '';
  if (r.kind === 'review') note = '🔁 <b>Пора повторить!</b> Прошла неделя — повторение сейчас лучше всего закрепит знания. Награда полная!';
  else if (r.kind === 'tired') note = `💤 Сегодня мы уже ${r.today === 1 ? 'проходили эту тему' : `проходили эту тему ${r.today} ${U.plural(r.today, 'раз', 'раза', 'раз')}`}. Монет и опыта будет <b>${pct}%</b>. Завтра награда восстановится.`;
  else if (r.kind === 'mastered') { const left = Math.max(1, Math.ceil(REVIEW_DAYS - r.days)); note = `✅ Тема освоена! За повтор — <b>${pct}%</b> монет. Через ${left} ${U.plural(left, 'день', 'дня', 'дней')} появится 🔁 «Пора повторить» с полной наградой.`; }
  if (!note || r.kind === 'review') return note ? `<p class="note">${note}</p>` : '';
  const rec = recommendLesson(subj, exceptId);
  return `<p class="note">${note}</p>${rec ? `<button class="btn rec-btn" data-rec="${rec.id}">Лучше попробуй: ${rec.icon} ${rec.title} ›</button>` : ''}`;
}

function openLessonSheet(id) {
  const les = LESSONS[id];
  if (!Level.on(les)) {
    modal({ html: `<div class="m-icon">💤</div><h2>Тема отдыхает</h2><p>Взрослые пока выключили тему «${les.title}». Её можно будет пройти позже.</p>` });
    return;
  }
  if (!lessonOpen(les)) {
    const prev = prevOnLesson(les);
    modal({ html: `<div class="m-icon">🔒</div><h2>Тема закрыта</h2><p>${!worldOpen(les.world) ? `Сначала победи босса «${prevWorld(les.world).boss.name}».` : `Получи хотя бы 1 звезду в теме «${prev.title}».`}</p>` });
    return;
  }
  const st = S.stars[id] || 0, s = S.stats[id];
  const r = lessonReward(id);
  const m = modal({
    cls: 'sheet',
    html: `<div class="sheet-head" style="--c1:${les.world.c1};--c2:${les.world.c2}"><span class="sh-ic">${les.icon}</span><div><small>${les.world.name} · ${les.grade} класс</small><h2>${les.title}</h2>
      <div class="sh-stars">${[1, 2, 3].map(k => `<i class="${k <= st ? 'on' : ''}">★</i>`).join('')}${s ? `<span>лучший результат: ${s.best}%</span>` : ''}</div></div></div>
      ${RU_MEMO[id] ? `<div class="memo"><span class="memo-pet">${petSVG({ uid: 'memo', mood: 'wow' })}</span><p>${RU_MEMO[id]}</p><button class="say" data-memo="1" aria-label="Послушать">🔊</button></div>` : ''}
      <div class="rule"><div class="rule-t">📘 Вспомни правило <button class="say" data-say="1" aria-label="Прочитать вслух">🔊</button></div><div class="rule-b">${les.rule}</div></div>
      <div class="goals"><span>⭐ 6 из 10 верно с первой попытки</span><span>⭐⭐ 8 из 10 — без ошибок и подсказок</span><span>⭐⭐⭐ 9 из 10 — без ошибок и подсказок</span></div>
      ${les.subject.id === 'math' && st >= 2 ? '<p class="small">📈 На 2+ звёздах примеры становятся сложнее.</p>' : ''}
      ${les.subject.id === 'en' ? (Speech.enOk() ? '<p class="small">🔊 Слова звучат вслух. Нажимай 🔊 и 🐢 (медленно) сколько угодно раз!</p>' : '<p class="note">На этом устройстве не найден английский голос, поэтому задания на слух заменены чтением. Взрослым: как включить голос — ⚙️ → Настройки.</p>') : ''}
      ${rewardNote(r, les.subject, id)}`,
    buttons: [{ label: 'Закрыть', cls: 'ghost' }, { label: r.kind === 'review' ? 'Повторить 🔁' : st ? 'Пройти ещё раз' : 'Начать урок', cls: 'primary big', onClick: () => { startSession('lesson', id); } }],
  });
  m.querySelector('[data-say]').addEventListener('click', () => Speech.say(les.rule));
  const mb = m.querySelector('[data-memo]');
  if (mb) {
    mb.addEventListener('click', () => Speech.sayPet(RU_MEMO[id], petStage()));
    if (!S.memoSeen[id]) { S.memoSeen[id] = 1; save(); setTimeout(() => Speech.sayPet(RU_MEMO[id], petStage()), 400); }
  }
  const rb = m.querySelector('[data-rec]');
  if (rb) rb.addEventListener('click', () => { const to = rb.dataset.rec; m.close(); setTimeout(() => openLessonSheet(to), 220); });
}
function openBossSheet(wid) {
  const w = WORLD_BY_ID[wid], wi = w.wi;
  if (!worldOpen(w)) { modal({ html: `<div class="m-icon">🔒</div><h2>Мир закрыт</h2><p>Сначала победи босса «${prevWorld(w).boss.name}».</p>` }); return; }
  const won = !!S.bosses[wid], ready = bossReady(w), br = bossReward(w);
  if (Level.worldOff(w)) { modal({ html: `<div class="m-icon">💤</div><h2>Босс отдыхает</h2><p>Все темы этого мира взрослые пока выключили.</p>` }); return; }
  const need = Level.lessons(w).filter(l => (S.stars[l.id] || 0) < 2);
  modal({
    cls: 'sheet',
    html: `<div class="boss-intro"><div class="boss-face">${w.boss.emoji}</div><h2>${w.boss.name}</h2><p>${w.boss.story}</p>
      <div class="goals"><span>❤️ У тебя 3 жизни</span><span>💥 Здоровье босса: ${w.boss.hp}</span><span>🚫 Без подсказок</span></div>
      ${!ready ? `<div class="need"><b>Чтобы сразиться, получи по 2 звезды в темах:</b>${need.map(l => `<div>${l.icon} ${l.title} — ${'★'.repeat(S.stars[l.id] || 0)}${'☆'.repeat(2 - Math.min(2, S.stars[l.id] || 0))}</div>`).join('')}</div>` : ''}
      ${won ? `<p class="note">Этот босс уже побеждён. Можно сразиться снова ради тренировки — монет будет ${Math.round(br.f * 100)}%.</p>` : `<p class="reward">Награда: ${150 + 60 * wi} <i class="ci"></i>${w.subject.worlds[wi + 1] ? ' и новый мир!' : ''}</p>`}</div>`,
    buttons: ready ? [{ label: 'Не сейчас', cls: 'ghost' }, { label: 'В бой! ⚔️', cls: 'primary big', onClick: () => startSession('boss', wid) }] : [{ label: 'Понятно', cls: 'primary' }],
  });
}

/* ============================================================
   УРОК / БОЙ / РАБОТА НАД ОШИБКАМИ
   ============================================================ */
function makeTask(lid, i) {
  const les = LESSONS[lid];
  try {
    const t = Level.apply(EnFun.transform(MathFun.transform(RuFun.transform(Level.base(les, i), les, i), les, i), les, i), les);   // часть заданий — игровые; уровень темы — level.js
    t.lid = lid; t.idx = i;
    return t;
  } catch (e) { console.error('Ошибка генерации', lid, i, e); return null; }
}
function buildLessonTasks(lid) {
  const les = LESSONS[lid];
  const mist = S.mistakes.filter(m => m.l === lid && m.i < les.bank.length).sort((a, b) => b.n - a.n).slice(0, 2);
  const used = new Set(mist.map(m => m.i));
  const idx = Level.bankIdx(les);
  /* уровень оставил мало ступеней (математика: 4 лёгких) — ступени повторяем, генератор каждый раз даёт новые числа */
  const rest = idx.length < les.bank.length ? [0, 1, 2].flatMap(() => U.shuffle(idx)) : U.shuffle(idx.filter(i => !used.has(i)));
  const out = [], labels = new Set();
  const pre = les.pre && Level.of(les) === 1;      // «первые шаги»: перед заданием — шаг-подготовка (падежи: сначала вопрос)
  const preOf = i => { const p = les.pre(les.bank[i]); if (p) { p.lid = lid; p.idx = i; p.lv = 1; p.step = true; } return p; };
  mist.forEach(m => { const t = makeTask(lid, m.i); if (!t) return; if (pre) { const p = preOf(m.i); if (p) out.push({ t: p, pair: m.i, fromMistake: true }); out.push({ t, pair: m.i, fromMistake: true }); } else out.push({ t, fromMistake: true }); labels.add(t.label); });
  for (const i of rest) {
    if (out.length >= LESSON_LEN) break;
    let t = null;
    for (let k = 0; k < 4; k++) { t = makeTask(lid, i); if (t && !labels.has(t.label)) break; }
    if (!t) continue;
    labels.add(t.label);
    if (pre) {
      if (out.length + 2 > LESSON_LEN) break;
      const p = preOf(i);
      if (p) out.push({ t: p, pair: i });
      out.push({ t, pair: i });
      continue;
    }
    out.push({ t, d: les.ramp ? les.bank[i] : 0 });
  }
  if (pre) {      // пары «вопрос → падеж» не разрываем
    const pairs = [];
    out.forEach(e => { const last = pairs[pairs.length - 1]; if (last && e.pair !== undefined && last[0].pair === e.pair) last.push(e); else pairs.push([e]); });
    return U.shuffle(pairs).flat();
  }
  /* В математике задания идут от простых к сложным */
  return les.ramp ? U.shuffle(out).sort((a, b) => (a.d || 0) - (b.d || 0)) : U.shuffle(out);
}
/* ---------- Тренажёр таблицы умножения (интервальное повторение по каждому примеру) ---------- */
const MUL_W = [5, 3, 2, 1, 0.4];
function mulTask(a, b) {
  const p = a * b, [x, y] = Math.random() < 0.5 ? [a, b] : [b, a];
  if (mulBox(a, b) >= 2 && Math.random() < 0.4) {
    return inTask('Реши пример', eq(`${p} : ${x} = [?]`), y, { explain: `${p} : ${x} = <b>${y}</b>, потому что ${x} · ${y} = ${p}.`, hint: `Вспомни умножение: ${x} · ? = ${p}.`, label: `${p} : ${x}` });
  }
  const hint = y > 5 ? `${x} · ${y} = ${x} · 5 + ${x} · ${y - 5} = ${x * 5} + ${x * (y - 5)}.` : `${x} · ${y} = ${y} · ${x}. Считай по ${x}: ${Array.from({ length: y }, (_, i) => x * (i + 1)).join(', ')}.`;
  return inTask('Реши пример', eq(`${x} · ${y} = [?]`), p, { explain: `${x} · ${y} = <b>${p}</b>.`, hint, label: `${x} · ${y}` });
}
function mulTasks(n) {
  const pool = MUL_FACTS.filter(([a]) => a <= S.mul.unlocked);
  const out = [];
  let last = '';
  for (let guard = 0; out.length < n && guard < 500; guard++) {
    const tot = pool.reduce((s, [a, b]) => s + MUL_W[mulBox(a, b)], 0);
    let r = Math.random() * tot, f = pool[0];
    for (const p of pool) { r -= MUL_W[mulBox(p[0], p[1])]; if (r <= 0) { f = p; break; } }
    const key = mulKey(f[0], f[1]);
    if (key === last && pool.length > 1) continue;
    last = key;
    out.push({ t: mulTask(f[0], f[1]), mul: f });
  }
  return out;
}
function bossTasks(w, n) {
  const out = [];
  while (out.length < n) {
    /* примерно каждое пятое задание боя — «выбери все верные» (не два подряд) */
    if (out.length && Math.random() < 0.2 && out[out.length - 1].t.kind !== 'multi') { const m = Multi.make(w); if (m) { out.push({ t: m }); continue; } }
    const les = U.rnd(Level.lessons(w));
    const t = makeTask(les.id, U.rnd(Level.bankIdx(les)));
    if (t && !out.some(x => x.t.label === t.label)) out.push({ t });
  }
  return out;
}
function startSession(mode, ref) {
  if (L || $('#lesson')) return;    // двойное нажатие «Начать» / «В путь» — второй урок поверх первого не открываем
  Sound.init();
  let queue = [], world = null, subject = null, factor = 1;
  GEN.boost = 0;
  if (mode === 'lesson') {
    const les = LESSONS[ref];
    world = les.world; subject = les.subject;
    GEN.boost = Level.boost(les, (S.stars[ref] || 0) >= 2 ? 1 : 0);      // после 2 звёзд примеры сложнее; уровень темы может изменить
    queue = buildLessonTasks(ref);
    factor = lessonReward(ref).f;
  }
  if (mode === 'boss') {
    world = WORLD_BY_ID[ref]; subject = world.subject;
    queue = bossTasks(world, world.boss.hp + 4);
    factor = S.bosses[ref] ? bossReward(world).f : 1;
  }
  if (mode === 'fix') {
    subject = SUBJ[ref] || curSubj();
    const list = readyMistakes(subject).sort((a, b) => b.n - a.n || a.t - b.t).slice(0, LESSON_LEN);
    queue = list.map(m => ({ t: makeTask(m.l, m.i), fix: true })).filter(x => x.t);
    if (!queue.length) return;
  }
  if (mode === 'trip') {
    /* путешествие (награда за Биг-Бена): сценки + задания сложнее обычных, без подсказок */
    subject = SUBJ.en;
    GEN.boost = 1;
    queue = Trip.tasks(ref);
    factor = rewardInfo('trip_' + ref, S.big.trip.done[ref] ? 2 : 1).f;
  }
  if (mode === 'mul') {
    subject = SUBJ.math;
    queue = mulTasks(12);
    factor = rewardInfo('mul', 2).f;
  }
  L = {
    mode, ref, world, subject, queue, pos: 0, total: queue.length,
    clean: 0, first: 0, wrongs: 0, hints: 0, combo: 0, maxCombo: 0, coins: 0, xp: 0, fixed: 0, correctAll: 0,
    factor, fresh: factor >= 0.6,
    hp: world && mode === 'boss' ? world.boss.hp : 0, hpMax: world && mode === 'boss' ? world.boss.hp : 0, hearts: 3,
    start: Date.now(), fastWrong: 0, petMul: petBonusMul(), mulStart: mode === 'mul' ? mulLearned() : 0,
  };
  const ov = document.createElement('div');
  ov.className = 'overlay lesson-ov';
  ov.id = 'lesson';
  if (mode === 'trip') { ov.style.setProperty('--c1', TRIP[ref].c1); ov.style.setProperty('--c2', TRIP[ref].c2); }
  else ov.style.setProperty('--c1', world ? world.c1 : mode === 'mul' ? '#C3A6FF' : '#FF9EC4');
  if (mode !== 'trip') ov.style.setProperty('--c2', world ? world.c2 : mode === 'mul' ? '#8A5CF6' : '#E8569A');
  if (mode === 'boss') ov.classList.add('boss-ov');
  ov.innerHTML = `<div class="l-top"><button class="x" data-act="quit" aria-label="Выйти">✕</button>
      ${mode === 'boss' ? Boss.topHTML(world) : `<div class="l-progress"><div id="lProg"></div></div>`}
      <div class="combo" id="combo"></div></div>
    ${mode === 'lesson' ? RuFun.blotHTML(world) : ''}${mode === 'boss' ? Boss.arenaHTML(world) : ''}
    <div class="l-title">${mode === 'lesson' ? LESSONS[ref].icon + ' ' + LESSONS[ref].title : mode === 'boss' ? '⚔️ Бой: ' + world.boss.name : mode === 'mul' ? '✖️ Тренажёр таблицы умножения' : mode === 'trip' ? '✈️ ' + TRIP[ref].name : '🩹 Работа над ошибками'}${L.factor < 1 ? ` <span class="fresh-tag">монеты ${Math.round(L.factor * 100)}%</span>` : ''}</div>
    <div class="l-body" id="lBody"></div>
    <div class="l-foot" id="lFoot"></div>
    ${mode === 'boss' ? Boss.petHTML() : ''}
    <div class="feedback" id="fb"></div>`;
  document.body.appendChild(ov);
  document.body.classList.add('no-scroll');
  Back.push(() => { askQuit(); return false; });
  if (mode === 'boss') Boss.start();
  showTask();
  if (mode === 'fix') Speech.sayPet('Смотри, вот ошибки. Давай исправим их вместе!', petStage());
}
function askQuit() {
  if (!L) return;
  if (L.finished) { closeLesson(); Back.done(); return; }
  confirmBox('<div class="m-icon">🚪</div><h2>Выйти?</h2><p>Если выйти сейчас, звёзды и монеты за этот урок не начислятся.</p>', 'Выйти', () => { Back.done(); closeLesson(); }, 'Остаться');
}
function closeLesson() {
  /* бой: если босс так и не вернул украденную монетку — она возвращается при выходе (без бонуса) */
  if (L && L.stolen) { S.coins += L.stolen; L.stolen = 0; save(); }
  if (L && !L.finished) {
    const d = day();
    d.time += Math.min(30 * 60000, Date.now() - L.start);
    save();
  }
  const ov = $('#lesson');
  if (ov) ov.remove();
  document.body.classList.remove('no-scroll');
  L = null;
  GEN.boost = 0;
  Speech.enabled && 'speechSynthesis' in window && speechSynthesis.cancel();
  BossVoice.stop();
  render();
  setTimeout(flushQueue, 300);
}

function curTask() { return L.queue[L.pos]; }
function showTask() {
  if (L.mode === 'boss') Boss.prepTask();
  const e = curTask(), t = e.t;
  L.answered = false; L.hint = false; L.shown = Date.now(); L.ord = []; L.typed = '';
  const body = $('#lBody');
  if (L.mode !== 'boss') $('#lProg').style.width = (100 * L.pos / L.queue.length) + '%';
  let show = '';
  if (t.word) show = `<div class="${t.small ? 'sentence' : 'word'}" id="word">${t.word.before}<span class="gap" id="gap">?</span>${t.word.after}</div>`;
  else if (t.kind === 'input') show = `<div class="mshow">${t.show.replace('[?]', '<span class="inbox" id="inbox"></span>')}</div>`;
  else if (t.show) show = `<div class="${t.small ? 'sentence' : t.show.startsWith('<div') || t.show.startsWith('<svg') ? 'mshow' : 'word'}">${t.show}</div>`;
  /* картинка и кнопки «послушать» (английский) */
  const canSay = !!t.say && Speech.enOk();
  if (t.pic || canSay) {
    show = `<div class="en-show">${t.pic ? `<div class="pic">${t.pic}</div>` : ''}${show}
      ${canSay ? '<div class="say-row"><button class="big-say" data-act="sayEn" aria-label="Послушать">🔊</button><button class="slow-say" data-act="sayEnSlow" aria-label="Медленно">🐢</button></div>' : ''}</div>`;
  }
  let ans = '';
  if (t.kind === 'input') {
    ans = `<div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<button data-act="key" data-arg="${k}">${k}</button>`).join('')}
      <button class="kdel" data-act="key" data-arg="del" aria-label="Стереть">⌫</button><button data-act="key" data-arg="0">0</button>
      <button class="kok" data-act="key" data-arg="ok" id="kok" disabled aria-label="Проверить">✓</button></div>`;
  }
  if (t.kind === 'choice') {
    const short = t.options.every(o => o.html || o.label.length <= 3);
    const cls = short ? 'opts letters' : t.grid ? 'opts grid2' : (t.options.length === 2 && t.options.every(o => o.label.length <= 16)) ? 'opts two' : 'opts list';
    ans = `<div class="${cls}">${t.options.map(o => `<button class="opt" data-act="ans" data-arg="${U.esc(o.v)}">${o.html ? o.label : U.esc(o.label)}</button>`).join('')}</div>`;
  } else if (t.kind === 'stress') {
    ans = `<div class="stress">${t.letters.map((c, i) => U.isV(c) ? `<button class="sv" data-act="ans" data-arg="${i}">${c}</button>` : `<span>${c}</span>`).join('')}</div>`;
  } else if (t.kind === 'tap') {
    ans = `<div class="tapline">${t.tokens.map((w, i) => `<button class="tw" data-act="ans" data-arg="${i}">${U.esc(w)}</button>`).join('')}</div>`;
  } else if (t.kind === 'order') {
    ans = `<div class="ord-line ${t.join === '' ? 'letters' : ''}" id="ordLine"><span class="ph">${t.ph || (t.join === '' ? 'Нажимай на буквы по порядку' : 'Нажимай на слова по порядку')}</span></div>
      <div class="ord-pool ${t.join === '' ? 'letters' : ''}" id="ordPool">${t.pieces.map((p, i) => `<button class="piece" data-act="ordAdd" data-arg="${i}">${U.esc(p)}</button>`).join('')}</div>`;
  }
  if (t.kind === 'multi') ans = Multi.html(t);
  else if (t.kind === 'mf') ans = MathFun.html(t);
  else if (t.kind === 'ef') ans = EnFun.html(t);
  else if (t.ui) ans = RuFun.html(t);
  body.innerHTML = `${e.retry ? '<div class="retry-tag">🔁 Исправь ошибку</div>' : e.fromMistake || e.fix ? '<div class="retry-tag fix">🩹 Повторение</div>' : ''}
    <div class="prompt"><span>${t.prompt}</span>${Speech.available() && S.settings.tts ? `<button class="say" data-act="say" aria-label="Прочитать вслух">🔊</button>` : ''}</div>
    ${show}<div class="ans">${ans}</div><div class="hintbox" id="hintbox"></div>`;
  body.scrollTop = 0;
  if (t.kind === 'multi') Multi.bind(t, body);
  else if (t.kind === 'mf') MathFun.bind(t, body);
  else if (t.kind === 'ef') EnFun.bind(t, body);
  else if (t.ui) RuFun.bind(t, body);
  Level.afterShow(t, body);
  body.classList.remove('enter'); void body.offsetWidth; body.classList.add('enter');
  if (canSay && t.auto) setTimeout(() => { if (L && L.queue[L.pos] === e && !L.answered) Speech.sayEn(t.say); }, 450);
  const foot = $('#lFoot');
  foot.innerHTML = `${L.mode !== 'boss' && L.mode !== 'trip' && !t.noHint ? '<button class="btn hint" data-act="hint">💡 Подсказка</button>' : ''}
    ${t.kind === 'order' ? '<button class="btn primary" data-act="ordCheck" id="ordCheck" disabled>Проверить</button>' : ''}`;
  $('#fb').className = 'feedback';
  if (L.mode === 'boss') Boss.onTask(e);
}
/* Дробь 1/3 вслух — «одна третья» (иначе прочтётся «13») */
const frSay = s => String(s || '').replace(/<span class="frac"><b>(\d+)<\/b><i>(\d+)<\/i><\/span>/g, (m, a, b) => ' ' + (FR_NAME[b] || a + ' из ' + b).replace(/ \(.*/, '') + ' ');
function sayTask() {
  const t = curTask().t;
  let extra = '';
  if (L.subject && L.subject.id === 'math' && t.show) {
    const div = document.createElement('div');
    div.innerHTML = frSay(t.show);
    div.querySelectorAll('svg,.b10,.tenf,.grp').forEach(x => x.remove());
    extra = div.textContent.replace(/(\d{1,2}):(\d{2})/g, '$1 $2').replace(/\[\?\]|\?/g, ' сколько ').replace(/·/g, ' умножить на ')
      .replace(/ : /g, ' разделить на ').replace(/−/g, ' минус ').replace(/\+/g, ' плюс ').replace(/=/g, ' равно ').replace(/○/g, ' ').replace(/\bx\b/g, ' икс ');
  } else if (t.small && t.show && !(L.subject && L.subject.id === 'en')) extra = t.show;
  const plain = t.prompt.replace(/<[^>]+>/g, '');
  if (L.subject && L.subject.id === 'en' && !/[а-яё]/i.test(plain) && Speech.enOk()) { Speech.sayEn(plain); return; }
  Speech.say(frSay(t.prompt) + (extra ? '. ' + extra : ''));
}

/* ---------- Подсказка ---------- */
function useHint() {
  if (!L || L.answered || L.hint) return;
  const e = curTask(), t = e.t;
  L.hint = true; L.hints++;
  Sound.play('tap');
  if (t.kind === 'choice' && t.options.length >= 3) {
    const wrong = $$('#lBody .opt').filter(b => b.dataset.arg !== String(t.answer) && !b.disabled);
    if (wrong.length) { const b = U.rnd(wrong); b.disabled = true; b.classList.add('gone'); }
  } else if (t.kind === 'stress') {
    const wrong = $$('#lBody .sv').filter(b => +b.dataset.arg !== t.answer);
    if (wrong.length >= 2) { const b = U.rnd(wrong); b.disabled = true; b.classList.add('gone'); }
  } else if (t.kind === 'tap') {
    const wrong = $$('#lBody .tw').filter(b => +b.dataset.arg !== t.answer && !b.disabled);
    U.sample(wrong, Math.ceil(wrong.length / 2)).forEach(b => { b.disabled = true; b.classList.add('gone'); });
  } else if (t.kind === 'order') {
    const first = t.join === '' ? t.answers[0][0] : t.answers[0].split(' ')[0];
    L.ord = [];
    const idx = t.pieces.findIndex(p => p === first);
    if (idx >= 0) L.ord.push(idx);
    renderOrder();
  }
  const les = LESSONS[t.lid];
  $('#hintbox').innerHTML = t.hint
    ? `<div class="hint-card"><b>💡 Подсказка:</b> ${t.hint}</div>`
    : `<div class="hint-card"><b>💡 Правило:</b> ${les ? les.rule : ''}</div>`;
  $('#hintbox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  const hb = $('[data-act="hint"]'); if (hb) { hb.disabled = true; hb.textContent = '💡 Подсказка взята (награда меньше)'; }
}

/* ---------- Составление предложения ---------- */
function renderOrder() {
  const t = curTask().t;
  const line = $('#ordLine'), pool = $('#ordPool');
  line.innerHTML = L.ord.length ? L.ord.map((i, k) => `<button class="piece in" data-act="ordDel" data-arg="${k}">${U.esc(t.pieces[i])}</button>`).join('') : `<span class="ph">${t.ph || (t.join === '' ? 'Нажимай на буквы по порядку' : 'Нажимай на слова по порядку')}</span>`;
  $$('.piece', pool).forEach(b => { b.classList.toggle('used', L.ord.includes(+b.dataset.arg)); });
  $('#ordCheck').disabled = L.ord.length !== t.pieces.length;
}

/* ---------- Проверка ответа ---------- */
function answer(val) {
  if (!L || L.answered) return;
  const e = curTask(), t = e.t;
  let ok;
  if (t.kind === 'choice') ok = String(val) === String(t.answer);
  else if (t.kind === 'stress' || t.kind === 'tap') ok = +val === t.answer;
  else if (t.kind === 'order') ok = t.answers.includes(L.ord.map(i => t.pieces[i]).join(t.join ?? ' '));
  else if (t.kind === 'input') ok = String(Number(val)) === String(Number(t.answer));
  else if (Multi.KINDS.includes(t.kind) || RuFun.KINDS.includes(t.kind) || MathFun.KINDS.includes(t.kind) || EnFun.KINDS.includes(t.kind)) ok = val === 'ok';
  L.answered = true;
  const fast = Date.now() - L.shown < 1300;
  const d = day();
  let gain = 0;

  /* подсветка */
  if (t.kind === 'choice') {
    $$('#lBody .opt').forEach(b => {
      b.disabled = true;
      if (b.dataset.arg === String(t.answer)) b.classList.add('right');
      else if (b.dataset.arg === String(val)) b.classList.add('wrong');
    });
    if (t.word) {
      const g = $('#gap');
      g.textContent = t.word.fill || '';
      g.classList.add(ok ? 'ok' : 'fixd');
      if (!t.word.fill) g.classList.add('empty');
    }
  } else if (t.kind === 'stress' || t.kind === 'tap') {
    const sel = t.kind === 'stress' ? '.sv' : '.tw';
    $$('#lBody ' + sel).forEach(b => {
      b.disabled = true;
      if (+b.dataset.arg === t.answer) b.classList.add('right');
      else if (+b.dataset.arg === +val) b.classList.add('wrong');
    });
  } else if (t.kind === 'order') {
    $('#ordLine').classList.add(ok ? 'right' : 'wrong');
    $$('#lBody .piece').forEach(b => { b.disabled = true; });
    const cb = $('#ordCheck'); if (cb) cb.disabled = true;
  } else if (t.kind === 'input') {
    const box = $('#inbox');
    box.classList.add(ok ? 'ok' : 'bad');
    if (!ok) box.insertAdjacentHTML('afterend', `<span class="inbox fixd">${U.esc(t.answer)}</span>`);
    $$('#lBody .keypad button').forEach(b => { b.disabled = true; });
  }

  /* тренажёр таблицы: «коробка» примера растёт при верном ответе и обнуляется при ошибке */
  if (L.mode === 'mul' && e.mul) {
    const k = mulKey(e.mul[0], e.mul[1]);
    const f = S.mul.facts[k] || (S.mul.facts[k] = { b: 0, n: 0, w: 0 });
    f.n++;
    L.mulSeen = L.mulSeen || {};
    /* за одну тренировку пример продвигается не больше чем на шаг — знание закрепляется в разные подходы */
    if (ok && !e.retry && !L.hint && !L.mulSeen[k]) f.b = Math.min(4, f.b + 1);
    if (!ok) { f.b = 0; f.w++; }
    L.mulSeen[k] = true;
    if (ok) weekly('mul');
  }

  if (ok) {
    L.correctAll++; d.correct++; S.counters.correct++;
    if (L.fresh) weekly('correct');
    if (!e.retry) {
      L.first++;
      L.combo++;
      L.maxCombo = Math.max(L.maxCombo, L.combo);
      if (!L.hint) L.clean++;
      if (L.mode === 'fix') { gain = 8; }
      else if (L.mode === 'mul') { gain = Math.max(1, Math.round((L.hint ? 2 : 5) * L.factor)); }
      else {
        const base = L.hint ? 4 : L.mode === 'trip' ? 14 : 10 + (L.world ? L.world.wi : 0);
        const mult = L.combo >= 10 ? 2 : L.combo >= 5 ? 1.5 : 1;
        gain = Math.max(1, Math.round(base * mult * L.factor));
      }
      L.xp += Math.round((L.hint ? 4 : 10) * Math.max(0.3, L.factor));
    }
    if (e.fromMistake || e.fix) { if (fixMistake(t.lid, t.idx)) L.fixed++; }
    L.coins += gain;
    if (L.combo > S.bestCombo) S.bestCombo = L.combo;
    L.fastWrong = 0;
    if (L.mode === 'boss') Boss.correct(e, t);
    if (L.mode === 'lesson' && !e.retry) RuFun.unblot();
    Sound.play(L.combo >= 5 && L.combo % 5 === 0 ? 'combo' : 'right');
  } else {
    L.combo = 0;
    d.wrong++; S.counters.wrong++;
    if (!e.retry) L.wrongs++;
    if (t.lid) addMistake(t.lid, t.idx, t.label);
    if (L.mode === 'boss') Boss.wrong();
    else if (!e.retry || e.retryCount < 2) {
      const nt = L.mode === 'mul' ? mulTask(e.mul[0], e.mul[1]) : e.remake ? e.remake() : makeTask(t.lid, t.idx);
      if (nt) L.queue.push({ t: nt, retry: true, retryCount: (e.retryCount || 0) + 1, fix: e.fix, mul: e.mul, remake: e.remake });
    }
    Sound.play('wrong');
    if (fast) { L.fastWrong++; if (L.fastWrong >= 2) { toast('🐢 Не спеши! Сначала подумай, потом нажимай.'); L.fastWrong = 0; } }
  }
  renderCombo();
  const exp = t.explainFor ? t.explainFor(String(val)) : t.explain;
  const titles = ok ? (L.mode === 'boss' && L.lastCrit ? ['Суперудар! 💥'] : e.shield ? ['Щит разбит! 🛡️'] : e.retry ? ['Исправлено! 👏'] : ['Верно!', 'Молодец!', 'Отлично!', 'Правильно!', 'Здорово!']) : ['Не совсем…', 'Ошибочка!', 'Почти!'];
  const fb = $('#fb');
  fb.innerHTML = `<div class="fb-in"><div class="fb-h"><span class="fb-ic">${ok ? '✅' : '🧐'}</span><b>${U.rnd(titles)}</b>${gain ? `<span class="fb-coins">+${gain} <i class="ci"></i></span>` : ''}</div>
    ${exp ? `<div class="fb-exp">${exp}</div>` : ''}
    <button class="btn ${ok ? 'primary' : 'warm'} big" data-act="next">${ok ? 'Дальше' : 'Понятно'}</button></div>`;
  const fbCls = 'feedback show ' + (ok ? 'ok' : 'bad');
  if (L.mode !== 'boss') fb.className = fbCls;
  /* бой: сначала видно, как летит снаряд; последний удар — сразу расколдовывание, без панели */
  else if (L.hp <= 0) Boss.defeat(() => finishBoss(true));
  else setTimeout(() => { if (L && L.queue[L.pos] === e && !L.finished) fb.className = fbCls; }, 900);
  /* английский: после ответа ещё раз звучит правильное слово или фраза */
  const after = t.sayAfter || t.say;
  if (after && Speech.enOk()) setTimeout(() => Speech.sayEn(after), ok ? 350 : 700);
  const hb = $('[data-act="hint"]'); if (hb) hb.disabled = true;
  save();
}
function renderCombo() {
  const c = $('#combo');
  if (!c) return;
  if (L.combo >= 3) {
    c.innerHTML = `🔥${L.combo}${L.combo >= 10 ? '<small>×2</small>' : L.combo >= 5 ? '<small>×1.5</small>' : ''}`;
    c.className = 'combo show' + (L.combo >= 10 ? ' hot' : '');
  } else c.className = 'combo';
}
function next() {
  if (!L) return;
  Sound.play('tap');
  if (L.mode === 'boss') {
    if (L.defeating) return;
    if (L.hp <= 0) return finishBoss(true);
    if (L.hearts <= 0) return finishBoss(false);
    if (L.pos + 1 >= L.queue.length) L.queue.push(...bossTasks(L.world, 5));
  }
  L.pos++;
  if (L.pos >= L.queue.length) return L.mode === 'trip' ? Trip.finish() : finishLesson();
  showTask();
}

/* ---------- Итоги урока ---------- */
function touchStreak() {
  const t = U.dayKey();
  if (S.streak.last === t) return false;
  const y = U.dayKey(new Date(Date.now() - 86400000));
  S.streak.count = S.streak.last === y ? S.streak.count + 1 : 1;
  S.streak.last = t;
  S.streak.best = Math.max(S.streak.best, S.streak.count);
  return true;
}
function commonFinish() {
  L.finished = true;
  const d = day();
  d.time += Math.min(30 * 60000, Date.now() - L.start);
  if (touchStreak()) weekly('day');
  weekly('combo', L.maxCombo);
  if (L.fresh && L.mode !== 'fix') weekly('lesson_' + L.subject.id);
  /* «Учёный день»: уроки по всем предметам за один день */
  d.subj = d.subj || {};
  d.subj[L.subject.id] = true;
  if (!d.poly && SUBJECTS.every(s => d.subj[s.id])) {
    d.poly = true;
    S.counters.polyDays++;
    weekly('poly');
    earnCoins(60, true);
    celebrate(() => {
      Sound.play('star');
      modal({ cls: 'celebrate', html: `<div class="m-icon">🎓</div><h2>Учёный день!</h2><p>Сегодня были занятия по всем предметам: ${SUBJECTS.map(s => s.icon + ' ' + s.name).join(', ')}.</p><p class="reward">+60 <i class="ci"></i></p>`, buttons: [{ label: 'Ура!', cls: 'primary' }] });
    });
  }
}
function petBonusMul() { return S.pet.satiety >= 50 && petStage() > 0 ? 1.1 : 1; }

function finishLesson() {
  const stageBefore = petStage();
  commonFinish();
  let html;
  if (L.mode === 'fix') {
    /* Разовый дневной бонус: все «созревшие» ошибки предмета исправлены */
    let bonus = 0;
    const left = readyMistakes(L.subject).length;
    if (L.fixed > 0 && !left && !day().fixBonus) { day().fixBonus = 1; bonus = 25; }
    /* бонус обещан ребёнку — мимо дневного предела монет */
    const got = earnCoins(L.coins * L.petMul) + earnCoins(bonus, true);
    addXP(L.xp);
    S.counters.lessons++;
    weekly('lesson');
    html = resultHTML({ title: !L.fixed ? 'Хорошая тренировка!' : left ? 'Ошибки исправляются!' : 'Ошибки исправлены!', stars: null, lines: [`Исправлено ошибок: <b>${L.fixed}</b>`, `Осталось в списке: <b>${subjMistakes(L.subject).length}</b>`, ...(bonus ? [`🏅 Все ошибки дня исправлены: <b>+${bonus}</b> <i class="ci"></i>`] : [])], coins: got, raw: Math.round(L.coins * L.petMul) + bonus, xp: L.xp });
  } else if (L.mode === 'mul') {
    markPlayed('mul');
    const got = earnCoins(L.coins * L.petMul);
    addXP(L.xp);
    S.counters.lessons++;
    if (L.fresh) weekly('lesson');
    const g = S.mul.unlocked;
    let opened = '';
    if (g < 9) {
      const pool = MUL_FACTS.filter(([a]) => a <= g);
      if (pool.filter(([a, b]) => mulBox(a, b) >= 2).length / pool.length >= 0.8) { S.mul.unlocked = g + 1; opened = `🎉 <b>Открыта таблица на ${g + 1}!</b>`; }
    }
    const learned = mulLearned();
    html = resultHTML({
      title: 'Тренировка окончена!', stars: null, icon: '✖️', lines: [
        `Верно с первой попытки: <b>${L.first} из ${L.total}</b>`,
        `Выучено примеров: <b>${learned} из ${MUL_FACTS.length}</b>${learned > L.mulStart ? ` <span class="up">+${learned - L.mulStart}</span>` : ''}`,
        ...(opened ? [opened] : []),
        ...(L.factor < 1 ? [`<span class="muted">Сегодня тренировка уже была — монет ${Math.round(L.factor * 100)}%. Опыт и прогресс таблицы засчитаны полностью!</span>`] : []),
      ], coins: got, raw: Math.round(L.coins * L.petMul), xp: L.xp, retry: 'mul', againAct: 'mulAgain',
      tip: 'Пример считается выученным, когда ты решишь его верно в 3 разных тренировках подряд. Лучше всего тренироваться понемногу каждый день!',
    });
  } else {
    const id = L.ref, N = L.total;
    const stars = L.clean / N >= 0.9 ? 3 : L.clean / N >= 0.8 ? 2 : L.first / N >= 0.6 ? 1 : 0;
    const prev = S.stars[id] || 0;
    const newStars = Math.max(0, stars - prev);
    S.stars[id] = Math.max(prev, stars);
    const st = markPlayed(id);
    const acc = Math.round(100 * L.first / N);
    st.plays = (st.plays || 0) + 1; st.last = acc; st.best = Math.max(st.best || 0, acc);
    st.low = acc < 50 ? (st.low || 0) + 1 : 0;      // два урока подряд < 50 % — во взрослом разделе «⚠️ трудно»
    S.counters.lessons++;
    const perfect = L.wrongs === 0 && L.hints === 0;
    if (perfect && L.fresh) { S.counters.perfect++; weekly('perfect'); Life.remember('perfect', '💯', `Урок без ошибок: «${LESSONS[id].title}»`); }
    if (L.fresh) weekly('lesson');
    if (newStars) weekly('star', newStars);
    if (stars === 3 && prev < 3) weekly('three');
    const starCoins = newStars * 40;
    const raw = Math.round((L.coins + starCoins) * L.petMul);
    const got = earnCoins(raw);
    const xp = L.xp + newStars * 30;
    addXP(xp);
    const titles = ['Попробуй ещё раз!', 'Неплохо!', 'Хорошо!', 'Превосходно!'];
    html = resultHTML({
      title: titles[stars], stars, newStars, lines: [
        `С первой попытки: <b>${L.first} из ${N}</b>`, `Без подсказок: <b>${L.clean}</b>`, `Лучшая серия: <b>🔥 ${L.maxCombo}</b>`,
        ...(newStars ? [`Новых звёзд: <b>+${newStars}</b> (+${starCoins} <i class="ci"></i>)`] : []),
        ...(L.factor < 1 ? [`<span class="muted">Награда за повтор: ${Math.round(L.factor * 100)}%. Новые темы и «🔁 Пора повторить» дают больше!</span>`] : []),
      ], coins: got, raw, xp, retry: id,
      tip: stars === 0 ? 'Перечитай правило и попробуй снова — у тебя получится!' : stars < 3 ? 'Для 3 звёзд нужно 9 ответов без подсказок и ошибок.' : '',
    });
  }
  afterFinish(stageBefore);
  showResult(html);
}
function finishBoss(win) {
  if (L.finished) return;
  if (L.stolen) { S.coins += L.stolen; L.stolen = 0; }
  const stageBefore = petStage();
  commonFinish();
  const w = L.world, wi = w.wi, first = !S.bosses[w.id];
  if (!first) markPlayed('boss_' + w.id);
  let html;
  if (win) {
    S.counters.lessons++;
    if (L.fresh) weekly('lesson');
    const reward = first ? 150 + 60 * wi : Math.round(30 * L.factor);
    const got = earnCoins(L.coins * L.petMul) + earnCoins(reward, true);
    const toy = 'boss_' + w.boss.id, newToy = !S.owned[toy];
    S.owned[toy] = true;
    L.chest = Boss.chestPrize(first, wi);
    if (first) { S.bosses[w.id] = true; weekly('star', 3); autoBackup(); Life.remember('boss', w.boss.emoji, 'Победа над боссом: ' + w.boss.name); BigRew.announce(); }
    addXP(L.xp + (first ? 200 : 20));
    const nextW = w.subject.worlds[wi + 1];
    const saved = { math: 'Числоград спасён', en: 'Остров Hello спасён', ru: 'Букваландия спасена' }[w.subject.id];
    html = `<div class="result win"><div class="boss-kind">${w.boss.emoji}</div><h2>Победа!</h2><p>Чары развеяны! ${w.boss.name} больше не злится.</p>
      ${Boss.chestHTML()}<p class="chest-tip">Нажми на сундук!</p>
      <div class="after-chest" hidden>
      <div class="prize-card">${L.chest.html}</div>
      ${newToy ? `<div class="prize-card toy">${w.boss.emoji} В домике новая игрушка: <b>${w.boss.name}</b>. Её можно обнять!</div>` : ''}
      <div class="res-coins">+${got} <i class="ci"></i> <span>+${L.xp + (first ? 200 : 20)} опыта</span></div>
      ${first && nextW ? `<div class="unlock-card" style="--c1:${nextW.c1};--c2:${nextW.c2}">${nextW.emoji} Открыт новый мир: <b>${nextW.name}</b></div>` : ''}
      ${first && !nextW ? `<div class="unlock-card">👑 ${saved}! Это настоящий подвиг!</div>` : ''}
      <button class="btn primary big" data-act="resClose">На карту</button></div></div>`;
  } else {
    const got = earnCoins(L.coins * L.petMul);
    addXP(L.xp);
    Sound.play('lose');
    html = `<div class="result lose"><div class="boss-laugh">${w.boss.emoji}</div><h2>${w.boss.name} пока сильнее</h2>
      <p>Не сдавайся! Повтори темы этого мира и попробуй снова. Боссы побеждаются тренировкой!</p>
      <div class="res-coins">+${got} <i class="ci"></i></div>
      <div class="res-btns"><button class="btn ghost" data-act="resClose">На карту</button><button class="btn primary" data-act="bossAgain" data-arg="${w.id}">Ещё раз</button></div></div>`;
  }
  afterFinish(stageBefore);
  showResult(html);
}
function afterFinish(stageBefore) {
  const after = petStage();
  S.pet.maxStage = Math.max(S.pet.maxStage || 0, after);
  /* Мелкие шаги взросления: новая черта каждые ~10–15 звёзд */
  const mc = PET_MICRO.filter(m => totalStars() >= m.at).length;
  if (mc > (S.pet.microSeen || 0)) {
    const fresh = PET_MICRO.slice(S.pet.microSeen || 0, mc);
    S.pet.microSeen = mc;
    if (after === stageBefore && after > 0) celebrate(() => {
      Sound.play('star');
      modal({ cls: 'celebrate', html: `<div class="evo">${petSVG({ mood: 'love', uid: 'mc' })}</div><h2>Питомец немного подрос!</h2><p>Появилось: <b>${fresh.map(m => m.name).join(', ')}</b></p>`, buttons: [{ label: 'Здорово!', cls: 'primary' }] });
      Speech.sayPet(U.rnd(['Смотри, я расту!', 'Ура, я взрослею!', 'Видишь, что у меня появилось?']), after);
    });
    if (after > 0) autoBackup();
  }
  if (after > stageBefore) autoBackup();
  if (after > stageBefore && stageBefore > 0) Life.remember('stage', '🌟', 'Новая стадия: ' + PET_STAGES[after].name);
  if (after > stageBefore && stageBefore === 0) Life.remember('stage', '🐣', 'Питомец вылупился');
  Life.onLesson();
  if (Date.now() - (S.lastBackup || 0) > 7 * 86400000) autoBackup();
  if (after > stageBefore) {
    celebrate(() => {
      Sound.play('level'); confetti();
      const hatch = stageBefore === 0;
      const m = modal({
        cls: 'celebrate',
        html: `<div class="evo">${petSVG({ mood: 'wow', uid: 'evo' })}</div><h2>${hatch ? 'Питомец вылупился!' : 'Питомец вырос!'}</h2>
          <p>${hatch ? 'Привет! Я твой новый друг. Давай учиться вместе!' : `Теперь ${U.esc(S.pet.name || PET_SPECIES[S.pet.species].name)} — <b>${PET_STAGES[after].name}</b>!`}</p>
          ${hatch && !S.pet.name ? '<input class="inp" id="petNameInp" maxlength="14" placeholder="Придумай мне имя">' : ''}`,
        buttons: [{
          label: 'Ура!', cls: 'primary', onClick: w2 => {
            const inp = w2.querySelector('#petNameInp');
            if (inp) S.pet.name = inp.value.trim() || PET_SPECIES[S.pet.species].name;
          },
        }],
        dismiss: false,
      });
      void m;
    }, true);
  }
  checkAch();
  save();
}
function resultHTML({ title, stars, newStars = 0, lines, coins, raw, xp, retry, tip, icon = '🩹', againAct = 'again' }) {
  const lim = S.settings.dailyLimit;
  const capped = coins < raw;
  return `<div class="result">
    <h2>${title}</h2>
    ${stars !== null ? `<div class="big-stars">${[1, 2, 3].map(k => `<i class="${k <= stars ? 'on' : ''}" style="animation-delay:${0.25 + k * 0.3}s">★</i>`).join('')}</div>` : `<div class="m-icon">${icon}</div>`}
    <div class="res-coins">+${coins} <i class="ci"></i> <span>+${xp} опыта</span></div>
    ${capped ? `<p class="note">Дневной лимит монет достигнут (${lim}). Звёзды и опыт засчитаны!</p>` : ''}
    ${L && L.petMul > 1 ? '<p class="small">🐾 Сытый питомец дал +10% монет</p>' : petStage() > 0 ? '<p class="small muted">Покорми питомца — сытый питомец даёт +10% монет</p>' : ''}
    <ul class="res-lines">${lines.map(l => `<li>${l}</li>`).join('')}</ul>
    ${tip ? `<p class="tip">${tip}</p>` : ''}
    <div class="res-pet">${petSVG({ mood: stars === 0 ? 'happy' : 'wow', uid: 'rp' })}</div>
    <div class="res-btns">${retry ? `<button class="btn ghost" data-act="${againAct}" data-arg="${retry}">Ещё раз</button>` : ''}<button class="btn primary big" data-act="resClose">На карту</button></div>
  </div>`;
}
function showResult(html) {
  const ov = $('#lesson');
  ov.querySelector('.l-body').innerHTML = html;
  ov.querySelector('.l-foot').innerHTML = '';
  $('#fb').className = 'feedback';
  ov.classList.add('done');
  const stars = $$('.big-stars i.on', ov);
  stars.forEach((s, i) => setTimeout(() => Sound.play('star'), 300 + i * 300));
  if (stars.length === 3) setTimeout(() => confetti(), 1200);
  save();
}

/* ============================================================
   ПИТОМЕЦ
   ============================================================ */
function renderPet() {
  const stg = petStage(), t = totalStars();
  const nextSt = PET_STAGES[stg + 1];
  const prog = nextSt ? Math.max(0, Math.min(1, (t - PET_STAGES[stg].at) / (nextSt.at - PET_STAGES[stg].at))) : 1;
  const sat = Math.round(S.pet.satiety);
  const name = U.esc(S.pet.name || (stg === 0 ? 'Яйцо' : PET_SPECIES[S.pet.species].name));
  const nextMicro = PET_MICRO.find(m => t < m.at);
  const rd = riddlesLeft();
  const cos = activeCostume();
  const yard = Room.scene === 'yard';
  return `<div class="pet-screen">
    ${stg > 0 ? `<div class="scene-tabs"><button class="${yard ? '' : 'on'}" data-act="scene" data-arg="room">🏠 Домик</button><button class="${yard ? 'on' : ''}" data-act="scene" data-arg="yard">🌳 Двор</button></div>` : ''}
    ${Room.html()}
    ${yard && (S.life.yardVisits || 0) < 6 ? '<p class="room-hint">👆 Во дворе: грядки (посадить, полить, собрать), качели, яблоня, а в земле у дома — клад ✨</p>' : ''}
    ${!yard && (S.counters.play || 0) < 15 && stg > 0 ? `<p class="room-hint">👆 Нажми на питомца или на подарок. Подарки можно двигать пальцем${S.owned.ball ? ', а мяч — бросить' : ''}!</p>` : ''}
    ${stg > 0 ? BigRew.petRow() : ''}
    <div class="card pet-card">
      <div class="pc-head"><h2>${name}</h2><span class="stage-tag">${PET_STAGES[stg].name}</span></div>
      ${cos ? `<p class="costume-tag">${cos.icon} Костюм: <b>${cos.name}</b></p>` : ''}
      <div class="bar-l"><span>⭐ Взросление</span><small>${nextSt ? `${t} / ${nextSt.at} звёзд до стадии «${nextSt.name}»` : 'Максимальная стадия!'}</small></div>
      <div class="bar"><div style="width:${prog * 100}%"></div></div>
      ${stg > 0 && nextMicro ? `<p class="small micro-next">🌱 Скоро появится: <b>${nextMicro.name}</b> — ещё ${nextMicro.at - t} ⭐</p>` : ''}
      ${stg > 0 ? `<div class="bar-l"><span>🍎 Сытость</span><small>${sat}%${sat >= 50 ? ' · даёт +10% монет' : ''}</small></div>
      <div class="bar sat ${sat < 30 ? 'low' : ''}"><div style="width:${sat}%"></div></div>` : '<p class="small">Получи первую звезду в любом уроке — и питомец вылупится!</p>'}
      <div class="pc-btns">
        <button class="btn primary" data-act="feed" ${stg === 0 ? 'disabled' : ''}>🍎 Покормить</button>
        <button class="btn" data-act="wardrobe" ${stg === 0 ? 'disabled' : ''}>👗 Гардероб</button>
      </div>
      <div class="pc-btns">
        <button class="btn" data-act="riddle" ${stg === 0 || !rd ? 'disabled' : ''}>❓ Загадка${rd ? ` <small class="cnt">${rd}</small>` : ' · завтра'}</button>
        <button class="btn" data-act="hideSeek" ${stg === 0 ? 'disabled' : ''}>🙈 Прятки</button>
      </div>
      ${stg > 0 ? Life.cardHTML() : ''}
    </div></div>`;
}
function openFeed() {
  const foods = SHOP.filter(i => i.cat === 'food' && S.food[i.id] > 0);
  const m = modal({
    cls: 'sheet',
    html: `<h2>Покормить питомца</h2><p class="small">Сытость: ${Math.round(S.pet.satiety)}%</p>
      ${foods.length ? `<div class="feed-grid">${foods.map(f => `<button class="feed-it" data-food="${f.id}"><span>${f.icon}</span><b>${f.name}</b><small>×${S.food[f.id]} · +${f.sat}%</small></button>`).join('')}</div>`
    : '<p>Еды пока нет. Её можно купить в магазине за монетки или поймать в игре «Поймай еду»!</p>'}`,
    buttons: foods.length ? [{ label: 'Закрыть', cls: 'ghost' }] : [{ label: 'Закрыть', cls: 'ghost' }, { label: 'В магазин', cls: 'primary', onClick: () => { SHOP_TAB = 'food'; TAB = 'shop'; render(); } }],
  });
  m.addEventListener('click', ev => {
    const b = ev.target.closest('[data-food]');
    if (!b) return;
    const f = ITEMS[b.dataset.food];
    if (!S.food[f.id]) return;
    if (S.pet.satiety >= 100) { toast('🐾 Спасибо, больше не хочется!'); return; }
    S.food[f.id]--; S.pet.satiety = Math.min(100, S.pet.satiety + f.sat);
    S.counters.fed++;
    Life.touch(); Life.done('feed');
    checkAch(); save();
    m.close();
    render();
    setTimeout(() => Room.eat(f), 250);
  });
}

/* ---------- Гардероб и костюмы ---------- */
const activeCostume = () => COSTUMES.find(c => c.items.every(id => ITEMS[id] && S.pet[ITEMS[id].cat] === id)) || null;
function wear(id) {
  const i = ITEMS[id];
  if (!i) return;
  if (i.cat === 'color') S.pet.color = id; else S.pet[i.cat] = id;
}
/* Сложился полный костюм — питомец радуется (один раз на каждое новое надевание) */
function checkCostume() {
  const c = activeCostume();
  const was = S.pet.costume || null;
  S.pet.costume = c ? c.id : null;
  if (!c || c.id === was) return;
  const first = !S.costumes[c.id];
  if (first) S.costumes[c.id] = Date.now();
  Speech.sayPet(c.say, petStage());
  Sound.play('star');
  toast(`${c.icon} Костюм «${c.name}»${first ? ' — новый!' : ''}`);
  checkAch();
  setTimeout(flushQueue, 600);
}
function openWardrobe() {
  const slots = [...WEAR_CATS, ['color', 'Цвет']];
  const build = () => slots.map(([cat, nm]) => {
    const items = SHOP.filter(i => i.cat === cat && S.owned[i.id]);
    const cur = cat === 'color' ? S.pet.color : S.pet[cat];
    return `<div class="wd-sec"><b>${nm}</b><div class="wd-row">
      <button class="wd-it ${!cur ? 'on' : ''}" data-wd="${cat}:">${cat === 'color' ? '🎨' : '✖️'}<small>${cat === 'color' ? 'Обычный' : 'Снять'}</small></button>
      ${items.map(i => `<button class="wd-it ${cur === i.id ? 'on' : ''}" data-wd="${cat}:${i.id}">${i.icon}<small>${i.name}</small></button>`).join('')}
      ${items.length ? '' : '<span class="small muted">Купи в магазине</span>'}</div></div>`;
  }).join('') + `<div class="wd-sec"><b>Костюмы</b> <small class="muted">надень все вещи набора</small><div class="wd-row">${COSTUMES.map(c => {
    const have = c.items.filter(id => S.owned[id]).length;
    return `<button class="wd-it cos ${have === c.items.length ? 'full' : ''} ${S.pet.costume === c.id ? 'on' : ''}" data-cos="${c.id}">${c.icon}<small>${c.name}<br>${have} из ${c.items.length}</small></button>`;
  }).join('')}</div></div>` + (() => {
    const dec = [...SHOP, ...EXCLUSIVE, ...BOSS_TOYS].filter(i => i.cat === 'decor' && S.owned[i.id]);
    return dec.length ? `<div class="wd-sec"><b>Домик (показать / спрятать)</b><div class="wd-row">${dec.map(i => `<button class="wd-it ${S.hidden[i.id] ? '' : 'on'}" data-dec="${i.id}">${i.icon}<small>${i.name}</small></button>`).join('')}</div>
      <button class="link" data-roomreset="1">Расставить подарки как было</button></div>` : '';
  })();
  const m = modal({ cls: 'sheet', html: `<h2>Гардероб</h2><div class="wd-pet">${petSVG({ uid: 'wd' })}</div><div id="wdBody">${build()}</div>`, buttons: [{ label: 'Готово', cls: 'primary' }] });
  m.addEventListener('click', ev => {
    if (ev.target.closest('[data-roomreset]')) { S.room.pos = {}; save(); render(); toast('🏠 Подарки на своих местах'); return; }
    const b = ev.target.closest('[data-wd],[data-dec],[data-cos]');
    if (!b) return;
    Sound.play('tap');
    if (b.dataset.dec) { const id = b.dataset.dec; S.hidden[id] = !S.hidden[id]; }
    else if (b.dataset.cos) {
      const c = COSTUMES.find(x => x.id === b.dataset.cos);
      const miss = c.items.filter(id => !S.owned[id]);
      if (miss.length) { toast(`Не хватает: ${miss.map(id => ITEMS[id].icon + ' ' + ITEMS[id].name).join(', ')}`); return; }
      c.items.forEach(wear);
    } else {
      const [cat, id] = b.dataset.wd.split(':');
      if (cat === 'color') S.pet.color = id || null; else S.pet[cat] = id || null;
    }
    checkCostume();
    save();
    m.querySelector('.wd-pet').innerHTML = petSVG({ uid: 'wd' });
    m.querySelector('#wdBody').innerHTML = build();
    render();
  });
}

/* ============================================================
   МАГАЗИН
   ============================================================ */
const isWear = i => WEAR_CATS.some(c => c[0] === i.cat);
function shopCard(i, L2) {
  const locked = i.lvl > L2;
  const owned = i.cat !== 'food' && S.owned[i.id];
  const equipped = (i.cat === 'theme' && S.theme === i.theme) || (i.cat === 'color' && S.pet.color === i.id) || (isWear(i) && S.pet[i.cat] === i.id);
  let btn;
  if (locked) btn = `<span class="lock-lv">🔒 Уровень ${i.lvl}</span>`;
  else if (equipped) btn = `<span class="eq">✓ Надето</span>`;
  else if (owned) btn = i.cat === 'decor' ? `<span class="eq">✓ В домике</span>` : `<button class="btn sm" data-act="equip" data-arg="${i.id}">${i.cat === 'theme' ? 'Включить' : 'Надеть'}</button>`;
  else btn = `<button class="btn sm ${S.coins >= i.price ? 'primary' : 'ghost'}" data-act="buy" data-arg="${i.id}">${fmt(i.price)} <i class="ci"></i></button>`;
  const sw = i.cat === 'color' ? `<span class="swatch" style="background:${i.color === 'rainbow' ? 'linear-gradient(135deg,#FF6B9A,#FFD34E,#5ED6A0,#6EC6FF,#B39DFF)' : i.color === 'gold' ? 'linear-gradient(135deg,#FFF3B0,#F5C542,#C98B12)' : i.color}"></span>` : '';
  /* Одежда, нарисованная по фигуре, показывается сразу на питомце */
  const prev = i.shape ? `<span class="it-pet">${petSVG({ uid: 'sh' + i.id, stage: Math.max(2, petStage()), [i.cat]: i, mood: 'happy', setIcon: null })}</span>` : '';
  return `<div class="item ${locked ? 'locked' : ''}">${prev || `<span class="it-ic">${sw || i.icon}</span>`}<b>${i.name}</b>${i.cat === 'food' ? `<small>+${i.sat}% сытости · есть: ${S.food[i.id] || 0}</small>` : ''}${i.cat === 'decor' && i.ps > 1 ? `<small>играет, когда станет ${['', '', 'подростком', 'юным героем', 'легендой'][i.ps]}</small>` : ''}${btn}</div>`;
}
function renderShop() {
  const L2 = lvl();
  const tabs = `<div class="tabs">${SHOP_TABS.map(t => `<button class="tab ${SHOP_TAB === t.id ? 'on' : ''}" data-act="shopTab" data-arg="${t.id}">${t.icon}<span>${t.name}</span></button>`).join('')}</div>`;
  let body = '';
  if (SHOP_TAB === 'games') {
    const plays = day().games, price = gamePrice(plays), free = Math.max(0, FREE_GAMES - plays);
    body = `<p class="shop-note">${free ? `🎁 Сегодня бесплатно ещё <b>${free}</b> ${U.plural(free, 'игра', 'игры', 'игр')}!` : 'Бесплатные игры на сегодня закончились. Каждая следующая игра дороже.'}</p><div class="games">${GAMES.map(g => `
      <div class="card game-card"><span class="g-ic">${g.icon}</span><div><h3>${g.name}</h3><p class="small">${g.desc}</p>
      <p class="small">Рекорд: <b>${S.records[g.id] || '—'}</b>${S.gameProg[g.id] ? ` · уровень <b>${S.gameProg[g.id]}</b>` : ''}</p></div>
      <button class="btn primary" data-act="buyGame" data-arg="${g.id}">${price ? `Играть · ${price} <i class="ci"></i>` : 'Играть бесплатно'}</button></div>`).join('')}</div>`;
  } else if (SHOP_TAB === 'prizes') {
    body = renderPiggy();
  } else if (SHOP_TAB === 'wear') {
    body = WEAR_CATS.map(([cat, nm]) => `<h3 class="sub">${nm}</h3><div class="shop-grid">${SHOP.filter(i => i.cat === cat).map(i => shopCard(i, L2)).join('')}</div>`).join('')
      + `<h3 class="sub">🎭 Костюмы</h3><p class="shop-note">Собери все вещи набора и надень их в «Гардеробе» — питомец обрадуется!</p><div class="costumes">${COSTUMES.map(c => `<div class="card cos-card ${S.costumes[c.id] ? 'got' : ''}"><span>${c.icon}</span><b>${c.name}</b><small>${c.items.map(id => `<i class="${S.owned[id] ? 'have' : ''}">${ITEMS[id].icon}</i>`).join('')}</small></div>`).join('')}</div>`;
  } else {
    const tab = SHOP_TABS.find(t => t.id === SHOP_TAB);
    const cats = tab.cats || [SHOP_TAB];
    body = `<div class="shop-grid">${SHOP.filter(i => cats.includes(i.cat) && !i.noShop).map(i => shopCard(i, L2)).join('')}</div>`;
  }
  return `<div class="shop"><div class="shop-head"><h2>Магазин</h2><span class="wallet"><i class="ci"></i> ${fmt(S.coins)}</span></div>${tabs}${body}</div>`;
}
function buy(id) {
  const i = ITEMS[id];
  if (!i || i.lvl > lvl()) return;
  if (S.coins < i.price) { Sound.play('wrong'); toast(`Не хватает ${fmt(i.price - S.coins)} <i class="ci"></i>. Пройди ещё урок или копи в 🐷 копилке!`); return; }
  confirmBox(`<div class="m-icon">${i.icon}</div><h2>${i.name}</h2><p>Купить за <b>${fmt(i.price)} <i class="ci"></i></b>?</p>${moneyEq('👛 Кошелёк', S.coins, i.price)}`, 'Купить', () => {
    if (S.coins < i.price) return;
    S.coins -= i.price;
    grant(i);
    Sound.play('buy');
    checkAch(); save(); render(); bump('#chip-coins');
    setTimeout(() => thank(i), 250);
  });
}
/* Запись «было − цена = останется» в окне покупки: арифметика на живом примере (идея из версии Codex) */
function moneyEq(label, have, price) {
  return `<span class="money-eq"><span><small>${label}</small>${fmt(have)}</span><b>−</b><span><small>Цена</small>${fmt(price)}</span><b>=</b><span><small>Останется</small>${fmt(have - price)}</span></span>`;
}
/* Выдать купленное (из кошелька или из копилки) */
function grant(i) {
  S.counters.bought++;
  if (i.cat === 'food') { S.food[i.id] = (S.food[i.id] || 0) + 1; return; }
  S.owned[i.id] = true;
  if (i.cat === 'theme') S.theme = i.theme;
  if (i.cat === 'color') S.pet.color = i.id;
  if (isWear(i)) { S.pet[i.cat] = i.id; checkCostume(); }
}
/* Питомец благодарит за подарок — голосом и в окошке */
function thank(i) {
  const stg = petStage();
  const ph = U.rnd(THANKS[i.id] || THANKS_ANY);
  if (stg > 0) Speech.sayPet(ph, stg);
  if (i.cat === 'food') { toast(`${i.icon} ${stg ? ph : 'Куплено: ' + i.name}`); return; }
  const wearIt = isWear(i) || i.cat === 'color';
  modal({
    cls: 'celebrate thank',
    html: `<div class="thank-pet">${petSVG({ uid: 'th', mood: stg ? 'love' : 'happy' })}${wearIt ? '' : `<span class="thank-item">${i.icon}</span>`}</div>
      <h2>${stg ? `«${ph}»` : 'Яйцо радостно покачивается!'}</h2><p class="small">${i.name} — ${i.cat === 'decor' ? 'уже в домике' : wearIt ? 'уже надето' : 'уже включено'}</p>`,
    buttons: i.cat === 'decor'
      ? [{ label: 'Пожалуйста!', cls: 'ghost' }, { label: '🏠 Посмотреть', cls: 'primary', onClick: () => { TAB = 'pet'; render(); setTimeout(() => Room.playWith(i.id, true), 700); } }]
      : [{ label: 'Пожалуйста! 💖', cls: 'primary' }],
  });
}
function equip(id) {
  const i = ITEMS[id];
  if (!S.owned[id]) return;
  if (i.cat === 'theme') S.theme = i.theme;
  else wear(id);
  checkCostume();
  Sound.play('tap'); save(); render();
}

/* ---------- Копилка: копим на одну цель ---------- */
function piggyGoal() {
  const g = S.piggy.goal;
  if (!g) return null;
  if (g.t === 'prize') { const p = S.parent.prizes.find(x => x.id === g.id); return p ? { t: 'prize', id: p.id, name: p.name, price: p.price, icon: '🎁' } : null; }
  const i = ITEMS[g.id];
  return i && !S.owned[i.id] ? { t: 'item', id: i.id, name: i.name, price: i.price, icon: i.icon } : null;
}
function renderPiggy() {
  const g = piggyGoal(), sv = S.piggy.saved, share = S.settings.piggyShare;
  const full = g && sv >= g.price;
  const L2 = lvl();
  const reqs = S.parent.requests.slice().reverse().slice(0, 8);
  const shopGoals = SHOP.filter(i => ['decor', 'color', 'theme', ...WEAR_CATS.map(c => c[0])].includes(i.cat) && !S.owned[i.id] && i.lvl <= L2 && i.price >= 300).sort((a, b) => a.price - b.price);
  const isGoal = (t, id) => S.piggy.goal && S.piggy.goal.t === t && S.piggy.goal.id === id;
  return `<div class="card piggy ${full ? 'full' : ''}">
      <div class="pg-top"><span class="pg-ic">🐷</span><div><b>Моя копилка: ${fmt(sv)} <i class="ci"></i></b>
      <small>${g ? `Коплю на: ${g.icon} <b>${U.esc(g.name)}</b>` : 'Выбери ниже, на что копить!'}</small></div></div>
      ${g ? `<div class="bar pg-bar"><div style="width:${Math.min(100, 100 * sv / g.price)}%"></div></div><small>${full ? '🎉 Накоплено! Можно получать!' : `${fmt(sv)} из ${fmt(g.price)} · осталось ${fmt(g.price - sv)}`}</small>` : ''}
      <p class="small">${g ? `В копилку сама падает ${share === 100 ? 'каждая заработанная монетка' : `${share}% заработанных монеток`}, остальное — в кошелёк на еду и игры.` : 'Пока цели нет, все монетки идут в кошелёк.'}</p>
      <div class="pg-btns">${full ? '<button class="btn primary big" data-act="piggyClaim">🎁 Получить!</button>'
    : g && S.coins > 0 ? '<button class="btn" data-act="piggyPut">➕ Положить из кошелька</button>' : ''}</div></div>
    <h3 class="sub">🎁 Призы от взрослых</h3>
    <div class="prizes">${S.parent.prizes.length ? S.parent.prizes.map(p => `<div class="card prize ${isGoal('prize', p.id) ? 'goal' : ''}"><span class="p-ic">🎁</span><div class="p-mid"><b>${U.esc(p.name)}</b><small>${fmt(p.price)} <i class="ci"></i></small></div>
      ${isGoal('prize', p.id) ? '<span class="eq">⭐ Цель</span>' : `<button class="btn sm" data-act="piggySet" data-arg="prize:${p.id}">🐷 Копить</button>`}</div>`).join('') : '<p class="small">Взрослые ещё не добавили призы.</p>'}</div>
    ${shopGoals.length ? `<h3 class="sub">🛍️ Или дорогой подарок из магазина</h3><div class="prizes">${shopGoals.map(i => `<div class="card prize ${isGoal('item', i.id) ? 'goal' : ''}"><span class="p-ic">${i.icon}</span><div class="p-mid"><b>${i.name}</b><small>${fmt(i.price)} <i class="ci"></i></small></div>
      ${isGoal('item', i.id) ? '<span class="eq">⭐ Цель</span>' : `<button class="btn sm" data-act="piggySet" data-arg="item:${i.id}">🐷 Копить</button>`}</div>`).join('')}</div>` : ''}
    ${reqs.length ? `<h3 class="sub">Мои заказы</h3>${reqs.map(r => `<div class="req ${r.status}"><span>${U.esc(r.name)}</span><small>${r.status === 'wait' ? '⏳ ждёт взрослого' : r.status === 'given' ? '🎉 получено' : '↩️ отменено'}</small></div>`).join('')}` : ''}`;
}
function piggySet(arg) {
  const [t, id] = arg.split(':');
  const apply = () => { S.piggy.goal = { t, id }; Sound.play('coin'); save(); render(); toast('🐷 Новая цель! Монетки будут копиться на неё'); };
  const g = piggyGoal();
  if (g && S.piggy.saved > 0) confirmBox(`<div class="m-icon">🐷</div><h2>Сменить цель?</h2><p>В копилке <b>${fmt(S.piggy.saved)} <i class="ci"></i></b>. Они перейдут на новую цель.</p>`, 'Сменить', apply);
  else apply();
}
function piggyPut() {
  const g = piggyGoal(); if (!g) return;
  const need = Math.max(0, g.price - S.piggy.saved), max = Math.min(S.coins, need);
  if (!max) return;
  const opts = [10, 50, 100, 500].filter(v => v < max);
  const m = modal({
    html: `<div class="m-icon">🐷</div><h2>Положить в копилку</h2><p class="small">В кошельке ${fmt(S.coins)} <i class="ci"></i> · до цели ${fmt(need)}</p>
      <div class="pg-put">${opts.map(v => `<button class="btn" data-put="${v}">${v}</button>`).join('')}<button class="btn primary" data-put="${max}">${max === need ? 'Сколько нужно' : 'Всё'} · ${fmt(max)}</button></div>`,
    buttons: [{ label: 'Отмена', cls: 'ghost' }],
  });
  m.addEventListener('click', ev => {
    const b = ev.target.closest('[data-put]'); if (!b) return;
    const v = Math.min(+b.dataset.put, S.coins, Math.max(0, g.price - S.piggy.saved));
    S.coins -= v; S.piggy.saved += v;
    Sound.play('coin'); save(); m.close(); render(); bump('#chip-pig');
    if (S.piggy.saved >= g.price) toast('🎉 Накоплено! Можно получать подарок!');
  });
}
function piggyClaim() {
  const g = piggyGoal();
  if (!g || S.piggy.saved < g.price) return;
  confirmBox(`<div class="m-icon">${g.icon}</div><h2>${U.esc(g.name)}</h2><p>Потратить <b>${fmt(g.price)} <i class="ci"></i></b> из копилки?${moneyEq('🐷 Копилка', S.piggy.saved, g.price)}${g.t === 'prize' ? ' Взрослый получит твою заявку.' : ''}</p>`, 'Да!', () => {
    if (S.piggy.saved < g.price || !S.piggy.goal) return;
    S.piggy.saved -= g.price; S.piggy.goal = null;
    S.counters.piggy = (S.counters.piggy || 0) + 1;
    Sound.play('buy'); confetti();
    if (g.t === 'prize') {
      S.parent.requests.push({ id: 'r' + Date.now(), prize: g.id, name: g.name, price: g.price, t: Date.now(), status: 'wait' });
      toast('🎁 Заявка отправлена взрослому!');
      if (petStage() > 0) Speech.sayPet('Ура! Мы накопили! Какие мы молодцы!', petStage());
    } else {
      const i = ITEMS[g.id];
      grant(i);
      setTimeout(() => thank(i), 300);
    }
    if (S.piggy.saved > 0) { S.coins += S.piggy.saved; S.piggy.saved = 0; }
    checkAch(); save(); render();
  });
}
function buyGame(gid) {
  const price = gamePrice(day().games);
  const g = GAMES.find(x => x.id === gid);
  const start = () => { S.coins -= price; day().games++; save(); render(); GAME_FN[gid](); };
  if (S.coins < price) { Sound.play('wrong'); toast(`Нужно ${price} <i class="ci"></i> для игры`); return; }
  if (!price) { Sound.play('tap'); start(); return; }
  confirmBox(`<div class="m-icon">${g.icon}</div><h2>Сыграть?</h2><p>Бесплатные игры на сегодня закончились. Эта игра стоит <b>${price} <i class="ci"></i></b>.</p>`, 'Играть!', start);
}

/* ---------- Загадка от питомца: 3 в день, по пройденному ---------- */
const RIDDLES_DAY = 3;
const riddlesLeft = () => S.riddle.day !== U.dayKey() ? RIDDLES_DAY : Math.max(0, RIDDLES_DAY - S.riddle.n);
function makeRiddle() {
  const kinds = ['ru', 'math'];
  if (Object.keys(S.stars).some(k => LESSONS[k] && LESSONS[k].subject.id === 'en')) kinds.push('en', 'en');
  const k = U.rnd(kinds);
  const near = (ans, n = 3, lo = 0) => { const s = new Set([ans]); let d = 1; while (s.size < n + 1) { const v = ans + U.rnd([-d, d, d * 10, -d * 10]); if (v >= lo && v !== ans) s.add(v); d = d % 4 + 1; } return U.shuffle([...s]); };
  if (k === 'math') {
    if (Math.random() < 0.5) {
      const a = 2 + Math.floor(Math.random() * Math.max(1, S.mul.unlocked - 1)), b = 2 + Math.floor(Math.random() * 8);
      return { q: `Сколько будет <b>${a} × ${b}</b>?`, opts: near(a * b, 3, 1).map(String), ans: String(a * b), full: `${a} × ${b} = ${a * b}` };
    }
    const a = 10 + Math.floor(Math.random() * 80), b = 2 + Math.floor(Math.random() * Math.min(40, 99 - a));
    const plus = Math.random() < 0.5 || a < b;
    const r = plus ? a + b : a - b;
    return { q: `Сколько будет <b>${a} ${plus ? '+' : '−'} ${b}</b>?`, opts: near(r).map(String), ans: String(r), full: `${a} ${plus ? '+' : '−'} ${b} = ${r}` };
  }
  if (k === 'en') {
    const all = Object.values(V).flat().filter(w => /^\p{Extended_Pictographic}/u.test(w[2] || ''));
    const w = U.rnd(all);
    const opts = U.shuffle([w[0], ...U.sample(all.filter(x => x[0] !== w[0]), 3).map(x => x[0])]);
    return { q: `<span class="rd-big">${w[2]}</span>Как это по-английски?`, opts, ans: w[0], full: `${w[2]} — ${w[0]} (${w[1]})`, en: w[0] };
  }
  const w = U.rnd(DICT_WORDS), idx = [...w].findIndex(ch => ch !== ch.toLowerCase());
  const letter = w[idx].toLowerCase(), alt = DICT_ALT[letter] || 'а';
  const word = w.toLowerCase();
  return { q: `Какая буква пропущена в словарном слове?<span class="rd-word">${word.slice(0, idx)}<u>_</u>${word.slice(idx + 1)}</span>`, opts: U.shuffle([letter, alt]), ans: letter, full: word };
}
function openRiddle() {
  if (!riddlesLeft() || petStage() === 0) return;
  const r = makeRiddle();
  const nm = U.esc(S.pet.name || PET_SPECIES[S.pet.species].name);
  let done = false;
  const m = modal({
    cls: 'riddle',
    html: `<div class="rd-pet">${petSVG({ uid: 'rd', mood: 'wow' })}</div><p class="small">Загадка от ${nm}:</p><h2 class="rd-q">${r.q}</h2>
      <div class="rd-opts">${r.opts.map(o => `<button class="btn big" data-rd="${U.esc(o)}">${U.esc(o)}</button>`).join('')}</div><p class="rd-res"></p>`,
    buttons: [{ label: 'Потом', cls: 'ghost' }],
  });
  Speech.sayPet(r.en ? 'Как это по-английски?' : r.q.replace(/<[^>]+>/g, ' ').replace('×', 'умножить на').replace('−', 'минус').replace(/_/g, ''), petStage());
  m.addEventListener('click', ev => {
    const b = ev.target.closest('[data-rd]');
    if (!b || done) return;
    done = true;
    if (S.riddle.day !== U.dayKey()) S.riddle = { day: U.dayKey(), n: 0 };
    S.riddle.n++;
    const ok = b.dataset.rd === r.ans;
    $$('[data-rd]', m).forEach(x => { x.disabled = true; if (x.dataset.rd === r.ans) x.classList.add('right'); });
    let msg;
    if (ok) {
      b.classList.add('right');
      const got = earnCoins(15);
      S.counters.riddles = (S.counters.riddles || 0) + 1;
      Sound.play('right');
      msg = U.rnd(['Правильно! Умница!', 'Верно! Вот это знания!', 'Точно! Здорово!']);
      m.querySelector('.rd-res').innerHTML = `✅ ${msg} <b>+${got} <i class="ci"></i></b>`;
      m.querySelector('.rd-pet').innerHTML = petSVG({ uid: 'rd', mood: 'love' });
    } else {
      b.classList.add('wrong');
      Sound.play('wrong');
      msg = `Не совсем… Правильно: ${r.full}`;
      m.querySelector('.rd-res').innerHTML = `💡 Правильно: <b>${U.esc(r.full)}</b>`;
    }
    Speech.sayPet(ok ? msg : 'Не совсем… Посмотри, как правильно!', petStage());
    if (r.en && Speech.enOk()) setTimeout(() => Speech.sayEn(r.en), 1800);
    m.querySelector('.modal-btns .btn').textContent = 'Хорошо';
    checkAch(); save(); render();
  });
}

/* ============================================================
   НАГРАДЫ
   ============================================================ */
function renderAwards() {
  const L2 = lvl(), x0 = LEVEL.start(L2), need = LEVEL.need(L2);
  const wk = S.weekly;
  const nextEx = EXCLUSIVE.find(x => !S.owned[x.id]);
  return `<div class="awards">
    <div class="card lvl-card"><div class="lvl-num">${L2}</div><div class="lvl-info"><b>${LEVEL.title(L2)}</b><small>Опыт: ${fmt(S.xp - x0)} / ${fmt(need)} до уровня ${L2 + 1}</small>
      <div class="bar"><div style="width:${100 * (S.xp - x0) / need}%"></div></div></div></div>
    <div class="row2">
      <div class="card stat"><span>🔥</span><b>${streakNow()}</b><small>дней подряд<br>рекорд: ${S.streak.best}</small></div>
      <div class="card stat"><span>⭐</span><b>${totalStars()}</b><small>звёзд из ${TOTAL_STARS}</small></div>
    </div>
    <h3 class="sub">📅 Испытания недели</h3>
    <div class="weekly">${wk.ids.map(id => {
      const c = WEEKLY_POOL.find(x => x.id === id); const p = Math.min(c.goal, wk.prog[id] || 0);
      return `<div class="card wk ${wk.done[id] ? 'done' : ''}"><div class="wk-t">${wk.done[id] ? '✅' : '🎯'} ${c.text}<span>+${WEEKLY_REWARD} <i class="ci"></i></span></div><div class="bar"><div style="width:${100 * p / c.goal}%"></div></div><small>${p} / ${c.goal}</small></div>`;
    }).join('')}
      <div class="card wk bonus ${wk.bonus ? 'done' : ''}">🎁 Выполни все три — получишь редкий подарок ${wk.bonus ? '(получен!)' : nextEx ? '<b>' + '❓' + '</b>, которого нет в магазине' : ''}</div></div>
    <h3 class="sub">🏅 Медали <small>${Object.keys(S.ach).length} / ${ACH.length}</small></h3>
    <div class="medals">${ACH.map(a => `<button class="medal ${S.ach[a.id] ? 'got' : ''}" data-act="medal" data-arg="${a.id}"><span>${S.ach[a.id] ? a.icon : '❔'}</span><small>${a.name}</small></button>`).join('')}</div>
  </div>`;
}

/* ============================================================
   МИНИ-ИГРЫ
   ============================================================ */
function openGameOverlay(html) {
  const ov = document.createElement('div');
  ov.className = 'overlay game-ov';
  ov.id = 'game';
  ov.innerHTML = html;
  document.body.appendChild(ov);
  document.body.classList.add('no-scroll');
  Back.push(() => { closeGame(); });
  return ov;
}
function closeGame() {
  const ov = $('#game');
  if (ov) { clearInterval(ov._t1); clearInterval(ov._t2); ov.remove(); }
  document.body.classList.remove('no-scroll');
  render();
  setTimeout(flushQueue, 300);
}
function gameEnd(ov, html) {
  ov.querySelector('.g-area').innerHTML = `<div class="g-end">${html}<button class="btn primary big" data-act="gameClose">Готово</button></div>`;
  checkAch(); save();
}
function gameBalloons() {
  const set = U.rnd(BALLOON_SETS);
  let score = 0, left = 40;
  const ov = openGameOverlay(`<div class="g-top"><button class="x" data-act="gameClose">✕</button><div class="g-task">Лопай: <b>${set.name}</b></div><div class="g-score">🎈 <b id="gScore">0</b> · ⏱ <b id="gTime">40</b></div></div><div class="g-area balloons-area" id="gArea"></div>`);
  const area = ov.querySelector('#gArea');
  const colors = ['#FF6B9A', '#FFD34E', '#5ED6A0', '#6EC6FF', '#B39DFF', '#FF9F43'];
  const spawn = () => {
    const yes = Math.random() < 0.5;
    const ch = U.rnd([...(yes ? set.yes : set.no)]);
    const b = document.createElement('button');
    b.className = 'balloon';
    b.dataset.yes = set.yes.includes(ch) ? '1' : '';
    b.textContent = ch.toUpperCase();
    b.style.left = (4 + Math.random() * 78) + '%';
    b.style.setProperty('--bc', U.rnd(colors));
    b.style.animationDuration = (5 + Math.random() * 2.5) + 's';
    b.addEventListener('animationend', () => b.remove());
    b.addEventListener('pointerdown', () => {
      if (b.classList.contains('pop')) return;
      if (b.dataset.yes) { score++; Sound.play('pop'); b.classList.add('pop'); setTimeout(() => b.remove(), 250); }
      else { score = Math.max(0, score - 1); Sound.play('wrong'); b.classList.add('nope'); }
      ov.querySelector('#gScore').textContent = score;
    });
    area.appendChild(b);
  };
  ov._t1 = setInterval(spawn, 620);
  ov._t2 = setInterval(() => {
    left--;
    const el = ov.querySelector('#gTime'); if (el) el.textContent = left;
    if (left <= 0) {
      clearInterval(ov._t1); clearInterval(ov._t2);
      const rec = score > (S.records.balloons || 0);
      if (rec) S.records.balloons = score;
      addXP(Math.min(30, score));
      gameEnd(ov, `<div class="m-icon">🎈</div><h2>Лопнуто ${score} ${U.plural(score, 'шарик', 'шарика', 'шариков')}!</h2>${rec ? '<p class="reward">🏆 Новый рекорд!</p>' : `<p>Рекорд: ${S.records.balloons}</p>`}<p class="small">+${Math.min(30, score)} опыта</p>`);
    }
  }, 1000);
  spawn();
}
function gameMemory() {
  const pool = ['🐶', '🐱', '🦊', '🐼', '🐸', '🦁', '🐵', '🐰', '🐯', '🐨', '🐷', '🐙'];
  const set = U.sample(pool, 6);
  const cards = U.shuffle([...set, ...set]);
  let open = [], moves = 0, found = 0, lock = false;
  const ov = openGameOverlay(`<div class="g-top"><button class="x" data-act="gameClose">✕</button><div class="g-task">Найди все пары</div><div class="g-score">Ходы: <b id="gMoves">0</b></div></div>
    <div class="g-area"><div class="mem">${cards.map((c, i) => `<button class="mc" data-i="${i}"><span class="f">❓</span><span class="b">${c}</span></button>`).join('')}</div></div>`);
  ov.querySelector('.mem').addEventListener('click', ev => {
    const b = ev.target.closest('.mc');
    if (!b || lock || b.classList.contains('open')) return;
    b.classList.add('open'); Sound.play('tap');
    open.push(b);
    if (open.length < 2) return;
    moves++; ov.querySelector('#gMoves').textContent = moves;
    const [a, c] = open;
    if (cards[+a.dataset.i] === cards[+c.dataset.i]) {
      a.classList.add('ok'); c.classList.add('ok'); open = []; found++; Sound.play('right');
      if (found === 6) {
        const rec = !S.records.memory || moves < S.records.memory;
        if (rec) S.records.memory = moves;
        addXP(20);
        setTimeout(() => gameEnd(ov, `<div class="m-icon">🃏</div><h2>Все пары найдены!</h2><p>Ходов: <b>${moves}</b></p>${rec ? '<p class="reward">🏆 Новый рекорд!</p>' : `<p>Рекорд: ${S.records.memory} ходов</p>`}<p class="small">+20 опыта</p>`), 600);
      }
    } else {
      lock = true;
      setTimeout(() => { a.classList.remove('open'); c.classList.remove('open'); open = []; lock = false; }, 800);
    }
  });
}

/* ============================================================
   ПЕРЕРЫВ
   ============================================================ */
setInterval(() => {
  const now = Date.now();
  if (document.visibilityState === 'visible') ACTIVE.ms += Math.min(20000, now - ACTIVE.last);
  ACTIVE.last = now;
  if (S && S.settings.breakMin > 0 && ACTIVE.ms >= S.settings.breakMin * 60000) {
    ACTIVE.ms = 0;
    ACTIVE.due = true;
    flushQueue();
  }
}, 10000);
function showBreak() {
  modal({
    cls: 'celebrate',
    html: `<div class="m-icon">🧘</div><h2>Время отдохнуть!</h2><p>Ты занимаешься уже ${S.settings.breakMin} минут. Сделай зарядку для глаз:</p>
      <ul class="res-lines"><li>👀 Посмотри вдаль 10 секунд</li><li>🔄 Поводи глазами по кругу</li><li>🙆 Потянись и встань со стула</li></ul>`,
    buttons: [{ label: 'Отдых закончен!', cls: 'primary' }],
  });
}

/* ============================================================
   ДЛЯ ВЗРОСЛЫХ
   ============================================================ */
function openParent(section) {
  if (!S.parent.pin) return pinSetup(section);
  pinPad('Введите PIN-код', pin => {
    if (pin === S.parent.pin) { parentPanel(section || 'stats'); return true; }
    Sound.play('wrong'); return false;
  }, true);
}
function pinPad(title, onDone, withForgot) {
  let val = '';
  const m = modal({
    cls: 'pin-modal',
    html: `<h2>${title}</h2><p class="small">Раздел для родителей</p><div class="pin-dots">${'<i></i>'.repeat(4)}</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button data-k="${k}">${k}</button>`).join('')}</div>
      ${withForgot ? '<button class="link" data-forgot="1">Забыли PIN?</button>' : ''}`,
    buttons: [{ label: 'Отмена', cls: 'ghost' }],
  });
  const dots = () => $$('.pin-dots i', m).forEach((d, i) => d.classList.toggle('on', i < val.length));
  m.addEventListener('click', ev => {
    if (ev.target.closest('[data-forgot]')) { m.close(); forgotPin(); return; }
    const b = ev.target.closest('[data-k]'); if (!b) return;
    const k = b.dataset.k;
    if (k === '⌫') val = val.slice(0, -1); else if (val.length < 4) val += k;
    dots();
    if (val.length === 4) {
      const ok = onDone(val);
      if (ok) m.close();
      else { const box = $('.pin-dots', m); box.classList.add('shake'); setTimeout(() => { box.classList.remove('shake'); val = ''; dots(); }, 450); }
    }
  });
}
function pinSetup(section) {
  pinPad('Придумайте PIN-код', p1 => {
    setTimeout(() => pinPad('Повторите PIN-код', p2 => {
      if (p1 !== p2) { toast('PIN-коды не совпали. Попробуйте ещё раз.'); setTimeout(() => pinSetup(section), 300); return true; }
      S.parent.pin = p1; save(); toast('🔐 PIN-код сохранён');
      setTimeout(() => parentPanel(section || 'stats'), 250);
      return true;
    }), 250);
    return true;
  });
}
function forgotPin() {
  modal({
    html: '<h2>Сброс PIN-кода</h2><p>Решите пример, чтобы подтвердить, что вы взрослый:</p><p class="big-q">48 × 25 = ?</p><input class="inp" id="fpInp" inputmode="numeric" maxlength="5">',
    buttons: [{ label: 'Отмена', cls: 'ghost' }, {
      label: 'Сбросить', cls: 'primary', onClick: w => {
        if (w.querySelector('#fpInp').value.trim() === '1200') { S.parent.pin = null; save(); toast('PIN сброшен. Придумайте новый.'); setTimeout(() => pinSetup(), 300); return true; }
        toast('Неверно'); return false;
      },
    }],
  });
}
let P_TAB = 'stats';
function parentPanel(tab) {
  P_TAB = tab || 'stats';
  let ov = $('#parent');
  if (!ov) {
    ov = document.createElement('div');
    ov.className = 'overlay parent-ov';
    ov.id = 'parent';
    document.body.appendChild(ov);
    document.body.classList.add('no-scroll');
    Back.push(() => { closeParent(); });
  }
  const tabs = [['stats', '📊 Успехи'], ['topics', '📚 Темы'], ['prizes', '🎁 Призы'], ['settings', '⚙️ Настройки'], ['backup', '💾 Сохранение']];
  const keepY = P_TAB === tab && $('.p-body', ov) ? $('.p-body', ov).scrollTop : 0;
  ov.innerHTML = `<div class="p-top"><button class="x" data-act="parentClose">✕</button><h2>Для взрослых</h2></div>
    <div class="tabs p-tabs">${tabs.map(([id, nm]) => `<button class="tab ${P_TAB === id ? 'on' : ''}" data-act="pTab" data-arg="${id}"><span>${nm}</span></button>`).join('')}</div>
    <div class="p-body">${P_TAB === 'stats' ? pStats() : P_TAB === 'topics' ? pTopics() : P_TAB === 'prizes' ? pPrizes() : P_TAB === 'settings' ? pSettings() : pBackup()}</div>`;
  if (keepY) $('.p-body', ov).scrollTop = keepY;
}
function closeParent() {
  const ov = $('#parent'); if (ov) ov.remove();
  document.body.classList.remove('no-scroll');
  render(); setTimeout(flushQueue, 300);
}
function pStats() {
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(Date.now() - i * 86400000); const k = U.dayKey(d); days.push([d, S.history[k] || { time: 0, correct: 0, wrong: 0 }]); }
  const maxMin = Math.max(10, ...days.map(([, h]) => h.time / 60000));
  const wd = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const c = S.counters, acc = c.correct + c.wrong ? Math.round(100 * c.correct / (c.correct + c.wrong)) : 0;
  const week = days.reduce((a, [, h]) => a + h.time, 0) / 60000;
  const mist = S.mistakes.slice().sort((a, b) => b.n - a.n).slice(0, 12);
  const weak = Object.keys(S.stats).filter(id => LESSONS[id] && S.stats[id].best < 70);
  const pend = S.parent.requests.filter(r => r.status === 'wait').length;
  return `${pend ? `<button class="banner" data-act="pTab" data-arg="prizes">🎁 Ребёнок ждёт призов: ${pend}</button>` : ''}
    <div class="p-cards"><div class="card stat"><b>${totalStars()}</b><small>звёзд из ${TOTAL_STARS}</small></div><div class="card stat"><b>${acc}%</b><small>точность ответов</small></div>
    <div class="card stat"><b>${Math.round(week)}</b><small>минут за 7 дней</small></div><div class="card stat"><b>${c.lessons}</b><small>уроков пройдено</small></div></div>
    <h3 class="sub">Время занятий (минуты)</h3>
    <div class="chart">${days.map(([d, h]) => { const m = Math.round(h.time / 60000); return `<div class="col"><span class="v">${m || ''}</span><div class="b" style="height:${(m / maxMin) * 100}%"></div><small>${wd[d.getDay()]}</small></div>`; }).join('')}</div>
    <div class="p-subj">${SUBJECTS.map(s => `<div class="card"><b>${s.icon} ${s.name}</b><div class="bar"><div style="width:${100 * subjStars(s) / s.total}%"></div></div><small>⭐ ${subjStars(s)} из ${s.total}</small></div>`).join('')}</div>
    ${weak.length ? `<h3 class="sub">⚠️ Темы, требующие внимания</h3><div class="weak">${weak.map(id => `<span>${LESSONS[id].subject.icon} ${LESSONS[id].title} — ${S.stats[id].best}%</span>`).join('')}</div><button class="btn sm" data-act="pTab" data-arg="topics">📚 Изменить уровень сложности тем</button>` : ''}
    <h3 class="sub">Частые ошибки</h3>
    ${mist.length ? `<div class="mist">${mist.map(m => `<div><b>${U.esc(m.label || '')}</b><small>${LESSONS[m.l] ? LESSONS[m.l].subject.icon + ' ' + LESSONS[m.l].title : ''} · ошибок: ${m.n}</small></div>`).join('')}</div>` : '<p class="small">Ошибок пока нет 👍</p>'}
    ${pMul()}
    ${SUBJECTS.map(subj => `<h3 class="sub">${subj.icon} ${subj.name}: все темы</h3>
    ${subj.worlds.map(w => `<div class="p-world"><b>${w.emoji} ${w.name}</b>${S.bosses[w.id] ? ' <span class="tag">босс побеждён</span>' : ''}
      ${w.lessons.map(l => { const s = S.stats[l.id]; return `<div class="p-les"><span>${l.title} <small>${l.grade} кл</small></span><span class="st">${'★'.repeat(S.stars[l.id] || 0)}${'☆'.repeat(3 - (S.stars[l.id] || 0))}</span><small>${s && s.plays ? `${s.best}% · ${s.plays} ${U.plural(s.plays, 'раз', 'раза', 'раз')}` : '—'}</small></div>`; }).join('')}</div>`).join('')}`).join('')}`;
}
/* ---------- Уровни сложности тем (level.js) ---------- */
let P_SUBJ = 'ru';
function pTopics() {
  const subj = SUBJ[P_SUBJ] || SUBJECTS[0];
  const hard = Object.keys(LESSONS).filter(id => Level.hard(id) && Level.of(id) > 1);
  return `<p class="small">Если тема даётся ребёнку трудно — понизьте её уровень; освоится — верните. Звёзды и монеты одинаковы на любом уровне.</p>
    <div class="lv-legend">${[1, 2, 3, 4, 0].map(v => `<div><b class="lvb on lv${v}">${Level.SHORT[v]}</b> <b>${Level.NAMES[v]}</b> — ${Level.ABOUT[v]}</div>`).join('')}</div>
    ${hard.length ? `<div class="card lv-hard"><b>⚠️ Похоже, трудно</b><small>Два последних урока — меньше 50 % верно с первой попытки:</small>${hard.map(id => `<div>${LESSONS[id].subject.icon} ${LESSONS[id].title} — уровень «${Level.NAMES[Level.of(id)]}» <button class="btn sm" data-act="lvSet" data-arg="${id}:${Level.of(id) - 1}">Понизить</button></div>`).join('')}</div>` : ''}
    <div class="tabs p-subtabs">${SUBJECTS.map(s => `<button class="tab ${s === subj ? 'on' : ''}" data-act="pSubj" data-arg="${s.id}"><span>${s.icon} ${s.name}</span></button>`).join('')}</div>
    ${subj.worlds.map(w => `<div class="p-world"><b>${w.emoji} ${w.name}</b>
      ${w.lessons.map(l => { const v = Level.of(l), s = S.stats[l.id], stz = S.stars[l.id] || 0;
        return `<div class="p-lv ${v === 0 ? 'off' : ''}"><span class="nm">${l.icon} ${l.title}${Level.hard(l.id) ? ' ⚠️' : ''}<small>${l.grade} кл · ${'★'.repeat(stz)}${'☆'.repeat(3 - stz)}${s && s.plays ? ` · лучший ${s.best}%, последний ${s.last}%` : ''}</small></span>
        <span class="lvbs">${[0, 1, 2, 3, 4].map(k => `<button class="lvb lv${k} ${k === v ? 'on' : ''}" data-act="lvSet" data-arg="${l.id}:${k}" title="${Level.NAMES[k]}">${Level.SHORT[k]}</button>`).join('')}</span></div>`; }).join('')}</div>`).join('')}`;
}
function pMul() {
  const tried = MUL_FACTS.filter(([a, b]) => S.mul.facts[mulKey(a, b)]);
  if (!tried.length) return '';
  const hard = tried.map(([a, b]) => ({ a, b, f: S.mul.facts[mulKey(a, b)] })).filter(x => x.f.w > 0).sort((x, y) => x.f.b - y.f.b || y.f.w - x.f.w).slice(0, 10);
  return `<h3 class="sub">✖️ Таблица умножения</h3>
    <div class="card"><b>Выучено ${mulLearned()} из ${MUL_FACTS.length}</b> · сейчас учит ×2…×${S.mul.unlocked}
    <div class="mul-grid">${MUL_FACTS.map(([a, b]) => `<span class="mb${mulBox(a, b)}" title="${a}·${b}">${a}·${b}</span>`).join('')}</div>
    ${hard.length ? `<p class="small">Трудные примеры: ${hard.map(x => `<b>${x.a}·${x.b}</b>`).join(', ')}</p>` : ''}</div>`;
}
function pPrizes() {
  const reqs = S.parent.requests.slice().reverse();
  const pg = piggyGoal();
  const log = (S.parent.coinLog || []).slice(-6).reverse();
  return `<div class="card"><b>💰 Монеты ребёнка: ${fmt(S.coins)} <i class="ci"></i></b>
    <p class="small">Можно подарить монеты (за помощь по дому, хорошую неделю) или снять (по договорённости). О подарке ребёнок увидит сообщение, о снятии — скажите сами.</p>
    <div class="coin-give"><input class="inp num" id="pcAmount" type="number" min="1" step="10" value="50" aria-label="Сколько монет"><input class="inp" id="pcWhy" maxlength="60" placeholder="За что? (увидит ребёнок)">
    <div class="rq-b"><button class="btn ghost sm" data-act="coinTake">− Снять</button><button class="btn primary sm" data-act="coinGive">🎁 Подарить</button></div></div>
    ${log.length ? `<div class="coin-log">${log.map(x => `<small>${new Date(x.t).toLocaleDateString('ru-RU')} · ${x.n > 0 ? '+' : ''}${fmt(x.n)}${x.why ? ' — ' + U.esc(x.why) : ''}</small>`).join('')}</div>` : ''}</div>
  <div class="card"><b>🐷 Копилка: ${fmt(S.piggy.saved)} <i class="ci"></i></b><p class="small">${pg ? `Цель: ${pg.icon} ${U.esc(pg.name)} (${fmt(pg.price)})` : 'Цель не выбрана.'} Доля в копилку — в «Настройках».</p>${S.piggy.saved ? '<button class="btn ghost sm" data-act="piggyBack">Вернуть монеты из копилки в кошелёк</button>' : ''}</div>
    <p class="small">Добавьте реальные награды. Ребёнок выбирает цель в магазине (🐷 Копилка), копит монеты и получает приз, а вы подтверждаете выдачу. Ориентир: за хороший день занятий ребёнок получает около ${S.settings.dailyLimit || 500} монет.</p>
    ${reqs.filter(r => r.status === 'wait').map(r => `<div class="card req-p"><div><b>🎁 ${U.esc(r.name)}</b><small>${new Date(r.t).toLocaleDateString('ru-RU')} · ${fmt(r.price)} <i class="ci"></i></small></div>
      <div class="rq-b"><button class="btn ghost sm" data-act="reqCancel" data-arg="${r.id}">Вернуть монеты</button><button class="btn primary sm" data-act="reqGive" data-arg="${r.id}">Выдано ✓</button></div></div>`).join('')}
    <h3 class="sub">Список призов</h3>
    <div class="p-prizes">${S.parent.prizes.map(p => `<div class="pp"><input class="inp" data-pn="${p.id}" value="${U.esc(p.name)}" maxlength="40"><input class="inp num" data-pp="${p.id}" type="number" min="10" step="10" value="${p.price}"><button class="btn ghost sm" data-act="prizeDel" data-arg="${p.id}">🗑</button></div>`).join('')}</div>
    <button class="btn" data-act="prizeAdd">＋ Добавить приз</button>
    ${reqs.filter(r => r.status !== 'wait').length ? `<h3 class="sub">История</h3>${reqs.filter(r => r.status !== 'wait').slice(0, 15).map(r => `<div class="req ${r.status}"><span>${U.esc(r.name)}</span><small>${r.status === 'given' ? '✓ выдано' : '↩ отменено'} · ${new Date(r.t).toLocaleDateString('ru-RU')}</small></div>`).join('')}` : ''}`;
}
function pSettings() {
  const s = S.settings;
  const sel = (id, opts, v) => `<select class="inp" data-set="${id}">${opts.map(([val, nm]) => `<option value="${val}" ${String(v) === String(val) ? 'selected' : ''}>${nm}</option>`).join('')}</select>`;
  const tg = (id, v, nm, hint) => `<label class="tg"><span><b>${nm}</b>${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" data-set="${id}" ${v ? 'checked' : ''}><i></i></label>`;
  return `<div class="set">
    <label class="fld"><b>Имя ребёнка</b><input class="inp" data-set="name" value="${U.esc(S.name)}" maxlength="16"></label>
    <label class="fld"><b>Дневной лимит монет</b><small>После лимита звёзды и опыт копятся, а монеты — нет. Защищает от «залипания».</small>${sel('dailyLimit', [[300, '300'], [500, '500'], [700, '700 (рекомендуется)'], [1000, '1000'], [1500, '1500'], [0, 'Без лимита']], s.dailyLimit)}</label>
    <label class="fld"><b>Напоминание о перерыве</b>${sel('breakMin', [[10, 'каждые 10 минут'], [15, 'каждые 15 минут'], [20, 'каждые 20 минут'], [30, 'каждые 30 минут'], [0, 'выключено']], s.breakMin)}</label>
    ${tg('sound', s.sound, 'Звуки', '')}
    ${tg('tts', s.tts, 'Озвучка заданий (кнопка 🔊)', Speech.available() ? '' : 'На этом устройстве синтез речи недоступен')}
    ${tg('petVoice', s.petVoice, 'Голос питомца', 'Питомец говорит: благодарит за подарки, отвечает на касания, задаёт загадки')}
    <label class="fld"><b>Питомец засыпает</b><small>Вечером питомец спит и просит закончить игру. Уроки остаются доступны.</small>${sel('sleepFrom', [[0, 'не засыпает'], [20, 'в 20:00'], [20.5, 'в 20:30'], [21, 'в 21:00'], [21.5, 'в 21:30'], [22, 'в 22:00']], s.sleepFrom)}</label>
    <label class="fld"><b>🐷 Копилка</b><small>Какая часть заработанных монет сама падает в копилку, когда у ребёнка есть цель.</small>${sel('piggyShare', [[25, '25%'], [50, '50% (рекомендуется)'], [75, '75%'], [100, '100% — всё в копилку']], s.piggyShare)}</label>
    ${tg('openAll', s.openAll, 'Открыть все темы', 'Можно сразу выбрать любую тему (например, для 3 класса). Боссы всё равно требуют 2 звезды в темах мира.')}
    <div class="card"><b>🔤 Английский голос</b><p class="small">${Speech.enOk() ? `Найден: ${U.esc(Speech.enVoice.name)} (${U.esc(Speech.enVoice.lang)}). Нажмите, чтобы послушать.` : 'Английский голос не найден — задания на слух заменяются чтением. На Android: Настройки → Специальные возможности → Синтез речи → «Синтезатор речи Google» → установите английский (Великобритания).'}</p>
      <button class="btn" data-act="voiceTest">🔊 Проверить голос</button></div>
    <button class="btn" data-act="pinChange">🔐 Сменить PIN-код</button>
  </div>`;
}
function pBackup() {
  const last = S.lastBackup ? new Date(S.lastBackup).toLocaleString('ru-RU') : 'ещё ни разу';
  return `<div class="set">
    <div class="card"><b>Последнее сохранение:</b> ${last}<p class="small">Прогресс хранится в браузере на этом устройстве. Если очистить данные браузера или сменить устройство, прогресс пропадёт. Раз в неделю сохраняйте файл резервной копии.</p></div>
    <label class="tg"><span><b>Автоматическая копия</b><small>После победы над боссом, роста питомца, испытаний недели (и если копии не было неделю) файл сам сохраняется в «Загрузки». Не чаще раза в день.</small></span><input type="checkbox" data-set="autoBackup" ${S.settings.autoBackup ? 'checked' : ''}><i></i></label>
    <button class="btn primary big" data-act="exportSave">💾 Сохранить прогресс в файл</button>
    <label class="btn big file-btn">📂 Загрузить прогресс из файла<input type="file" accept=".json,application/json" id="importFile" hidden></label>
    ${hasPreUpgrade() ? '<button class="btn" data-act="preUpgradeSave">📦 Скачать копию до обновления 16</button>' : ''}
    <h3 class="sub">Опасная зона</h3>
    <button class="btn danger" data-act="resetAll">🗑 Сбросить весь прогресс</button>
  </div>`;
}
/* Копия сохранения, сделанная перед первым запуском версии 16 */
function hasPreUpgrade() { try { return !!localStorage.getItem(KEY + '_before_v16'); } catch (e) { return false; } }
function downloadPreUpgrade() {
  let raw; try { raw = localStorage.getItem(KEY + '_before_v16'); } catch (e) { return; }
  if (!raw) { toast('Копии до обновления на этом устройстве нет'); return; }
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
  a.href = url; a.download = 'bukvalandia-до-версии-16.json'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/* Автокопия в «Загрузки» после важного события (победа над боссом, рост питомца, неделя) — не чаще раза в день */
function autoBackup() {
  if (!S.settings.autoBackup || S.lastAutoDay === U.dayKey()) return;
  S.lastAutoDay = U.dayKey();
  setTimeout(() => { exportSave(true); toast('💾 Копия прогресса сохранена в «Загрузки»'); }, 1500);
}
function exportSave(quiet) {
  const data = JSON.stringify(S, null, 1);
  const blob = new Blob([data], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `bukvalandia-${(S.name || 'progress').replace(/[^\wа-яё-]/gi, '')}-${U.dayKey()}.json`;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  S.lastBackup = Date.now(); save();
  if (quiet) return;
  toast('💾 Файл сохранён в «Загрузки»');
  parentPanel('backup');
}
function importSave(file) {
  const r = new FileReader();
  r.onload = () => {
    let data;
    try { data = JSON.parse(r.result); } catch (e) { toast('Это не файл сохранения'); return; }
    if (!data || typeof data !== 'object' || typeof data.coins !== 'number' || !data.stars) { toast('Файл не подходит'); return; }
    confirmBox(`<h2>Загрузить прогресс?</h2><p>Ученик: <b>${U.esc(data.name || '—')}</b>, звёзд: ${Object.values(data.stars).reduce((a, b) => a + b, 0)}, монет: ${data.coins}.<br>Текущий прогресс будет заменён.</p>`, 'Загрузить', () => {
      S = merge(defaults(), data); migrate(); tick(); save(); toast('✅ Прогресс загружен'); parentPanel('backup'); render();
    });
  };
  r.readAsText(file);
}

/* ---------- Монеты от взрослых: подарить или снять из родительского раздела ---------- */
function parentCoins(sign) {
  const n = Math.round(+($('#pcAmount') || {}).value || 0);
  const why = (($('#pcWhy') || {}).value || '').trim().slice(0, 60);
  if (n <= 0) { toast('Введите, сколько монет'); return; }
  const d = sign > 0 ? n : -Math.min(n, S.coins);
  if (!d) { toast('У ребёнка нет столько монет'); return; }
  S.coins += d;
  S.parent.coinLog = (S.parent.coinLog || []).slice(-19);
  S.parent.coinLog.push({ t: Date.now(), n: d, why });
  if (d > 0) { S.giftNews.push({ n: d, why, t: Date.now() }); queueGiftNews(); }
  save(); parentPanel('prizes');
  toast(d > 0 ? `🎁 Подарено ${fmt(d)} монет` : `Снято ${fmt(-d)} монет`);
}
/* Сообщение ребёнку о подарке — покажется, когда родительский раздел закроют (или при следующем запуске) */
function queueGiftNews() {
  (S.giftNews || []).forEach(g => {
    if (g.q) return;
    g.q = true;
    celebrate(() => {
      S.giftNews = (S.giftNews || []).filter(x => x !== g);
      save();
      Sound.play('buy'); confetti(40);
      modal({
        cls: 'celebrate',
        html: `<div class="m-icon">🎁</div><h2>Подарок от взрослых!</h2><p class="reward">+${fmt(g.n)} <i class="ci"></i></p>${g.why ? `<p>${U.esc(g.why)}</p>` : ''}`,
        buttons: [{ label: 'Спасибо!', cls: 'primary' }],
      });
    });
  });
}

/* ============================================================
   ЗНАКОМСТВО (первый запуск)
   ============================================================ */
function onboarding() {
  const ov = document.createElement('div');
  ov.className = 'overlay onb';
  ov.id = 'onb';
  document.body.appendChild(ov);
  let step = 0;
  const data = { name: '', species: 'dragon', grade: 2 };
  const show = () => {
    if (step === 0) {
      ov.innerHTML = `<div class="onb-card"><div class="onb-logo">📖✨</div><h1>Букваландия</h1>
        <p>В волшебной стране Букваландии жили-были буквы. Но злой <b>Кляксус</b> всё перепутал: буквы потерялись, слова сломались, а в соседнем Числограде разбежались все числа!</p>
        <p>Только ты и твой питомец можете спасти Букваландию. Вперёд?</p>
        <button class="btn primary big" data-o="next">Начать приключение!</button></div>`;
    } else if (step === 1) {
      ov.innerHTML = `<div class="onb-card"><div class="onb-logo">👋</div><h2>Как тебя зовут?</h2>
        <input class="inp big" id="onbName" maxlength="16" placeholder="Твоё имя" value="${U.esc(data.name)}">
        <button class="btn primary big" data-o="next">Дальше</button></div>`;
      setTimeout(() => $('#onbName').focus(), 100);
    } else if (step === 2) {
      ov.innerHTML = `<div class="onb-card"><h2>Выбери яйцо</h2><p class="small">Из него вылупится твой питомец, когда ты получишь первую звезду!</p>
        <div class="eggs">${Object.entries(PET_SPECIES).map(([id, sp]) => `<button class="egg-pick ${data.species === id ? 'on' : ''}" data-sp="${id}">
          ${Pet.svg({ species: id, color: sp.color, stage: 0, uid: 'e' + id })}<b>${sp.name}</b></button>`).join('')}</div>
        <div class="egg-preview">Кто внутри? <span>${Pet.svg({ species: data.species, color: PET_SPECIES[data.species].color, stage: 2, mood: 'happy', uid: 'prev' })}</span></div>
        <button class="btn primary big" data-o="next">Это мой!</button></div>`;
    } else if (step === 3) {
      ov.innerHTML = `<div class="onb-card"><div class="onb-logo">👨‍👩‍👧</div><h2>Вопрос для взрослых</h2><p>В каком классе учится ребёнок?</p>
        <div class="grade-pick"><button class="btn big ${data.grade === 2 ? 'primary' : ''}" data-gr="2">2 класс<small>темы открываются по порядку</small></button>
        <button class="btn big ${data.grade === 3 ? 'primary' : ''}" data-gr="3">3 класс<small>все темы открыты сразу</small></button></div>
        <p class="small">Это можно изменить позже в разделе ⚙️ «Для взрослых».</p>
        <button class="btn primary big" data-o="next">Готово</button></div>`;
    } else {
      S.name = data.name || 'Герой';
      S.pet.species = data.species;
      PetVoice.load(S.pet.species);
      S.settings.openAll = data.grade === 3;
      S.onboarded = true;
      S.seenSubjects = Object.fromEntries(SUBJECTS.map(s => [s.id, true]));
      save();
      ov.remove();
      render();
      celebrate(() => modal({
        cls: 'celebrate',
        html: `<div class="evo">${petSVG({ uid: 'ob' })}</div><h2>Привет, ${U.esc(S.name)}!</h2><p>Это твоё яйцо. Проходи уроки на карте, собирай <b>звёзды</b> ⭐ и <b>монетки</b> <i class="ci"></i>.</p>
          <p>За звёзды питомец растёт, а за монетки можно купить ему еду, одежду и игрушки!</p>`,
        buttons: [{ label: 'Поехали!', cls: 'primary big' }],
      }));
      flushQueue();
      return;
    }
  };
  ov.addEventListener('click', ev => {
    const t = ev.target;
    const sp = t.closest('[data-sp]'); if (sp) { data.species = sp.dataset.sp; Sound.play('tap'); show(); return; }
    const gr = t.closest('[data-gr]'); if (gr) { data.grade = +gr.dataset.gr; Sound.play('tap'); show(); return; }
    if (t.closest('[data-o="next"]')) {
      Sound.init(); Sound.play('tap');
      if (step === 1) { data.name = $('#onbName').value.trim(); if (!data.name) { $('#onbName').classList.add('shake'); setTimeout(() => $('#onbName').classList.remove('shake'), 400); return; } }
      step++; show();
    }
  });
  ov.addEventListener('keydown', ev => { if (ev.key === 'Enter' && step === 1) ov.querySelector('[data-o="next"]').click(); });
  show();
}

/* ============================================================
   СОБЫТИЯ
   ============================================================ */
const ACTIONS = {
  tab: a => { TAB = a; Sound.play('tap'); $('#screen').scrollTop = 0; render(); },
  lesson: a => { Sound.play('tap'); openLessonSheet(a); },
  boss: a => { Sound.play('tap'); openBossSheet(a); },
  fix: () => { Sound.play('tap'); startSession('fix', S.subject); },
  mul: () => { Sound.play('tap'); startSession('mul'); },
  sayEn: () => { if (L) Speech.sayEn(curTask().t.say); },
  sayEnSlow: () => { if (L) Speech.sayEn(curTask().t.say, true); },
  voiceTest: () => {
    if (!Speech.enOk()) { toast('Английский голос не найден. Установите «Синтезатор речи Google» и английский язык в нём.'); return; }
    Speech.sayEn('Hello! Let\'s learn English together!');
    toast(`🔊 Голос: ${U.esc(Speech.enVoice.name)} (${Speech.enVoice.lang})`);
  },
  mulAgain: () => { Back.done(); closeLesson(); setTimeout(() => startSession('mul'), 50); },
  subject: a => { if (!SUBJ[a] || S.subject === a) return; S.subject = a; Sound.play('tap'); save(); $('#screen').scrollTop = 0; render(); },
  key: a => {
    if (!L || L.answered || curTask().t.kind !== 'input') return;
    if (a === 'ok') { if (L.typed) answer(L.typed); return; }
    if (a === 'del') L.typed = L.typed.slice(0, -1);
    else if (L.typed.length < 5) L.typed = (L.typed === '0' ? '' : L.typed) + a;
    Sound.play('tap');
    const box = $('#inbox'); box.textContent = L.typed; box.classList.toggle('filled', !!L.typed);
    $('#kok').disabled = !L.typed;
  },
  quit: () => askQuit(),
  /* двойное касание «Дальше» не должно попасть в вариант следующего задания */
  ans: a => { if (L && Date.now() - L.shown < 300) return; answer(a); },
  next: () => next(),
  hint: () => useHint(),
  say: () => sayTask(),
  ordAdd: a => { if (L.answered) return; const i = +a; if (!L.ord.includes(i)) { L.ord.push(i); Sound.play('tap'); renderOrder(); } },
  ordDel: a => { if (L.answered) return; L.ord.splice(+a, 1); Sound.play('tap'); renderOrder(); },
  ordCheck: () => answer(),
  resClose: () => { Back.done(); closeLesson(); },
  chestOpen: () => Boss.openChest(),
  again: a => { Back.done(); closeLesson(); setTimeout(() => startSession('lesson', a), 50); },
  bossAgain: a => { Back.done(); closeLesson(); setTimeout(() => startSession('boss', a), 50); },
  riddle: () => openRiddle(),
  hideSeek: () => { if (Room.scene === 'yard') { Room.scene = 'room'; render(); setTimeout(() => Room.hideSeek(), 700); } else Room.hideSeek(); },
  scene: a => { if (Room.scene === a) return; Room.scene = a; Sound.play('tap'); render(); },
  album: () => Life.openAlbum(),
  memories: () => Life.openMemories(),
  piggySet: a => piggySet(a),
  piggyPut: () => piggyPut(),
  piggyClaim: () => piggyClaim(),
  piggyOpen: () => { TAB = 'shop'; SHOP_TAB = 'prizes'; Sound.play('tap'); render(); },
  piggyBack: () => { S.coins += S.piggy.saved; S.piggy.saved = 0; save(); parentPanel('prizes'); toast('Монеты возвращены в кошелёк'); },
  feed: () => openFeed(),
  wardrobe: () => openWardrobe(),
  shopTab: a => { SHOP_TAB = a; Sound.play('tap'); render(); },
  buy: a => buy(a),
  equip: a => equip(a),
  buyGame: a => buyGame(a),
  gameClose: () => { Back.done(); closeGame(); },
  medal: a => { const m = ACH.find(x => x.id === a); modal({ html: `<div class="medal-big ${S.ach[a] ? '' : 'gray'}">${S.ach[a] ? m.icon : '❔'}</div><h2>${m.name}</h2><p>${m.desc}</p><p class="reward">${S.ach[a] ? 'Получена ' + new Date(S.ach[a]).toLocaleDateString('ru-RU') : 'Награда: ' + m.reward + ' <i class="ci"></i>'}</p>` }); },
  parent: a => openParent(a),
  parentClose: () => { Back.done(); closeParent(); },
  pTab: a => parentPanel(a),
  pSubj: a => { P_SUBJ = a; parentPanel('topics'); },
  lvSet: a => { const k = a.lastIndexOf(':'); Level.set(a.slice(0, k), Math.max(0, +a.slice(k + 1))); save(); Sound.play('tap'); parentPanel('topics'); render(); },
  coinGive: () => parentCoins(1),
  coinTake: () => parentCoins(-1),
  preUpgradeSave: () => downloadPreUpgrade(),
  prizeAdd: () => { S.parent.prizes.push({ id: 'p' + Date.now(), name: 'Новый приз', price: 1000 }); save(); parentPanel('prizes'); },
  prizeDel: a => { S.parent.prizes = S.parent.prizes.filter(p => p.id !== a); save(); parentPanel('prizes'); },
  reqGive: a => { const r = S.parent.requests.find(x => x.id === a); if (r && r.status === 'wait') { r.status = 'given'; save(); parentPanel('prizes'); } },
  reqCancel: a => { const r = S.parent.requests.find(x => x.id === a); if (r && r.status === 'wait') { r.status = 'cancel'; S.coins += r.price; save(); parentPanel('prizes'); } },
  pinChange: () => pinSetup('settings'),
  exportSave: () => exportSave(),
  resetAll: () => confirmBox('<div class="m-icon">⚠️</div><h2>Сбросить всё?</h2><p>Звёзды, монеты, питомец и покупки будут удалены. Сначала сохраните файл резервной копии!</p>', 'Сбросить', () => {
    setTimeout(() => confirmBox('<h2>Точно сбросить?</h2><p>Отменить будет нельзя.</p>', 'Да, сбросить', () => {
      RESETTING = true;
      try { localStorage.removeItem(KEY); } catch (e) { /* */ }
      location.reload();
    }), 250);
  }),
};
Object.assign(ACTIONS, BigRew.actions);   // награды за главных боссов (js/bigrew.js)
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) fn(el.dataset.arg, el);
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'importFile' && t.files[0]) { importSave(t.files[0]); t.value = ''; return; }
  if (t.dataset.set) {
    const k = t.dataset.set;
    if (k === 'name') S.name = t.value.trim().slice(0, 16) || S.name;
    else if (t.type === 'checkbox') S.settings[k] = t.checked;
    else S.settings[k] = +t.value;
    save(); applyTheme(); renderTop();
    return;
  }
  if (t.dataset.pn) { const p = S.parent.prizes.find(x => x.id === t.dataset.pn); if (p) { p.name = t.value.trim().slice(0, 40) || p.name; save(); } }
  if (t.dataset.pp) { const p = S.parent.prizes.find(x => x.id === t.dataset.pp); if (p) { p.price = Math.max(10, Math.round(+t.value || p.price)); save(); } }
});
document.addEventListener('keydown', ev => {
  if (!L || modalOpen) return;
  if (!L.answered && L.queue[L.pos] && curTask().t.kind === 'input') {
    if (/^[0-9]$/.test(ev.key)) { ACTIONS.key(ev.key); return; }
    if (ev.key === 'Backspace') { ACTIONS.key('del'); return; }
    if (ev.key === 'Enter') { ACTIONS.key('ok'); return; }
  }
  if (ev.key === 'Enter' && L.answered) { const b = $('[data-act="next"]'); if (b) b.click(); }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tick(); save(); if (!L) render(); } else save(); });

/* ============================================================
   ЗАПУСК
   ============================================================ */
/* Новость о появлении нового предмета (один раз) */
function announceSubjects() {
  const fresh = SUBJECTS.filter(s => !S.seenSubjects[s.id]);
  if (!fresh.length) return;
  fresh.forEach(s => { S.seenSubjects[s.id] = true; });
  save();
  const s = fresh[0];
  celebrate(() => {
    Sound.play('level'); confetti();
    modal({
      cls: 'celebrate',
      html: `<div class="m-icon">${s.icon}</div><h2>Новая страна: ${s.land}!</h2>
        <p>Кляксус добрался и сюда! <b>${s.land}</b> (${s.name.toLowerCase()}) ждёт тебя: новые миры, боссы и звёзды.</p>
        <p>Все монеты, питомец и покупки — общие. Переключай предметы вверху карты.</p>
        <p class="small">🎓 Позанимайся всеми предметами в один день — получишь бонус «Учёный день»!</p>`,
      buttons: [{ label: 'Не сейчас', cls: 'ghost' }, { label: 'Посмотреть!', cls: 'primary', onClick: () => { S.subject = s.id; TAB = 'map'; save(); render(); } }],
    });
  });
  setTimeout(flushQueue, 400);
}
function boot() {
  load();
  tick();
  Speech.init();
  PetVoice.load(S.pet.species);
  (S.giftNews || []).forEach(g => { delete g.q; });   // подарки монет, не показанные до перезапуска
  queueGiftNews();
  EnVoice.load();
  applyTheme();
  save();
  render();
  if (!S.onboarded) onboarding();
  else { announceSubjects(); BigRew.announce(); setTimeout(flushQueue, 600); }   // показать отложенные окна (подарок монет и др.)
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* офлайн-режим недоступен */ });
  }
}
boot();
