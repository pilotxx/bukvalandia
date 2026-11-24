'use strict';
/* ============================================================
   Букваландия — уровни сложности тем (версия 17)
   Уровень темы ставит взрослый: «Для взрослых» → «📚 Темы».
   0 — тема выключена, 1 — первые шаги, 2 — легко, 3 — обычно (по умолчанию), 4 — трудно.
   Хранится в S.settings.lv[id лекции]; нет записи — уровень 3.
   Русский и английский: уровень меняет форму задания (меньше вариантов, правило на экране, без подсказки).
   Математика: ещё и ступени банка RAMP (1 — только лёгкие примеры, 2 — лёгкие и средние, 4 — только трудные).
   ============================================================ */
const Level = {
  NAMES: { 0: 'Выключена', 1: 'Первые шаги', 2: 'Легко', 3: 'Обычно', 4: 'Трудно' },
  SHORT: { 0: 'выкл', 1: '1', 2: '2', 3: '3', 4: '4' },
  ABOUT: {
    0: 'тема не показывается ребёнку, нет её и в боях, и в работе над ошибками; для босса не нужна',
    1: '2 варианта ответа (в математике — выбор из 3 чисел и только лёгкие примеры); в уроке правило и подсказка на экране, кнопка подсказки не нужна',
    2: '3 варианта ответа, в уроке правило на экране; в математике — лёгкие и средние примеры',
    3: 'как задумано (по умолчанию)',
    4: 'без подсказок; в математике — только трудные примеры',
  },
  of(les) {
    const id = typeof les === 'string' ? les : les && les.id;
    const v = S && S.settings && S.settings.lv ? S.settings.lv[id] : undefined;
    return v === undefined || v === null ? 3 : +v;
  },
  set(id, v) {
    if (!S.settings.lv) S.settings.lv = {};
    if (+v === 3) delete S.settings.lv[id]; else S.settings.lv[id] = +v;
  },
  on: les => Level.of(les) !== 0,
  /* все темы мира выключены взрослым — мир считается пройденным, следующий открыт */
  worldOff: w => w.lessons.every(l => !Level.on(l)),
  lessons: w => w.lessons.filter(Level.on),

  /* номера заданий банка, подходящие уровню (математика: ступени RAMP) */
  bankIdx(les) {
    const all = les.bank.map((_, i) => i);
    if (!les.ramp) return all;
    const lv = Level.of(les);
    const f = lv === 1 ? d => d <= 1 : lv === 2 ? d => d <= 2 : lv === 4 ? d => d >= 2 : null;
    const r = f ? all.filter(i => f(+les.bank[i] || 1)) : all;
    return r.length ? r : all;
  },
  /* +1 к сложности генератора математики: 1–2 — никогда, 4 — всегда, 3 — как раньше (после 2 звёзд) */
  boost(les, old) { const lv = Level.of(les); return lv <= 2 ? 0 : lv === 4 ? 1 : old; },

  /* Задание до превращений в игры: у трудных тем может быть свой «лёгкий» вид (les.easy) */
  base(les, i) {
    const lv = Level.of(les);
    return lv <= 2 && les.easy ? les.easy(les.bank[i], lv) : les.make(les.bank[i]);
  },

  /* Задание после превращений: убрать лишние варианты, лёгкий ввод — выбором */
  apply(t, les) {
    if (!t) return t;
    const lv = Level.of(les);
    t.lv = lv;
    if (lv === 1 && t.kind === 'input' && !t.ui && /^\d+$/.test(String(t.answer)) && t.show) {
      const n = +t.answer, pool = [];
      [1, -1, 10, -10, 2, -2, 5].forEach(d => { const x = n + d; if (x >= 0 && x !== n && !pool.includes(x)) pool.push(x); });
      const wrong = U.sample(pool.slice(0, 4), 2);
      Object.assign(t, {
        kind: 'choice', show: t.show.replace('[?]', '<span class="inbox lv-q">?</span>'),
        options: U.shuffle([n, ...wrong]).map(x => opt(String(x))), answer: String(n), fromInput: true,
      });
    }
    const keep = lv === 1 ? 2 : lv === 2 ? 3 : 0;
    if (keep && !t.fromInput && t.kind === 'choice' && (!t.ui || t.ui === 'drag') && t.options && t.options.length > keep) {
      const right = t.options.filter(o => String(o.v) === String(t.answer));
      if (right.length === 1) {
        const wrong = U.sample(t.options.filter(o => String(o.v) !== String(t.answer)), keep - 1);
        t.options = t.options.filter(o => o === right[0] || wrong.includes(o));
      }
    }
    if (lv === 4 || lv === 1) t.noHint = true;      // 1: подсказка и так на экране (кнопка ничего бы не убрала, а награду снизила)
    return t;
  },

  /* После показа задания: правило на экране (1–2), лишние кнопки ударения/слов спрятать */
  afterShow(t, body) {
    const lv = t.lv || 3;
    if (lv > 2) return;
    const keep = lv === 1 ? 2 : 3;
    if (t.kind === 'stress' || t.kind === 'tap') {
      const sel = t.kind === 'stress' ? '.sv' : '.tw';
      const wrong = U.shuffle($$(sel, body).filter(b => +b.dataset.arg !== t.answer));
      wrong.slice(keep - 1).forEach(b => { b.disabled = true; b.classList.add('gone'); });
    }
    if (L.mode !== 'lesson' && L.mode !== 'fix') return;      // в бою — только меньше вариантов, правила нет
    const les = LESSONS[t.lid];
    const rule = les && les.rule && !t.step ? les.rule : '';      // шаг-подготовка (падежи: «какой вопрос») — только своя подсказка
    const hint = (lv === 1 || t.step) && t.hint ? `<div><b>💡</b> ${t.hint}</div>` : '';
    if (!rule && !hint) return;
    const box = $('#hintbox', body);
    if (box) box.innerHTML = `<div class="hint-card lv-rule">${hint}${rule ? `<div class="lv-r"><b>📘 Правило:</b> ${rule}</div>` : ''}</div>`;
  },

  /* Трудная тема: два урока подряд меньше 50 % с первой попытки */
  hard: id => { const st = S.stats[id]; return !!(st && (st.low || 0) >= 2); },
};
