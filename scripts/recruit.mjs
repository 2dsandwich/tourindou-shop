// 求人案内: every text of content/jobs.json, laid out to be found at a glance. What an applicant looks for first (pay, hours, days)
// stands in figures; the conditions fold open under one line each; the roles stand side by side (鶴屋吉信, 虎屋).
const AIRWORK = 'https://arwrk.net/recruit/fuudoka-tourindou1925';

export function recruit({ jobs, L, say, dl, img }) {
  const w = (ja, en) => say([ja, en]);
  const part = Object.fromEntries(jobs.sections.map((s) => [s.id, s]));
  const groups = (blocks) => blocks.reduce((g, b) => { if (b.h3) g.push({ h: say(b.h3), b: [] }); else { if (!g.length) g.push({ b: [] }); g.at(-1).b.push(b); } return g; }, []);
  const tags = (p) => { const x = p[L].split(L ? ' / ' : '／'); return `<ul class="tags">${x.map((t) => `<li>${t.replace(/\.$/, '')}</li>`).join('')}</ul>`; };
  const block = (b) => (b.p ? (b.p[0].split('／').length > 4 && !b.p[0].startsWith('【') ? tags(b.p) : `<p>${say(b.p)}</p>`) : b.list ? `<ul class="dots">${b.list.map((x) => `<li>${say(x)}</li>`).join('')}</ul>` : dl(b.table.map((r) => r.map(say)), 'facts'));
  const all = (g) => g.b.map(block).join('\n'), titled = (g) => `<div><h3>${g.h}</h3>${all(g)}</div>`;
  const section = (id, html, cls = '') => `<section class="wrap job${cls}" id="${id}"><h2>${say(part[id].h)}</h2>${html}</section>`;
  const row = (title, key, html, open) => `<details${open ? ' open' : ''}><summary><h3>${title}</h3><span>${key}</span></summary><div class="in-fold">${html}</div></details>`;

  const about = groups(part.about.blocks)[0], list = about.b.at(-1), lead = about.b.at(-2);
  const [made, making, selling] = groups(part.business.blocks), roles = groups(part.work.blocks);
  const [top, pay, hours, first, later, person, welcome, suits, off, place, dress, setting, cover, trial] = groups(part.openings.blocks);
  const table = top.b.find((b) => b.table).table, points = top.b.find((b) => b.list), [headline, ...intro] = top.b.filter((b) => b.p);
  const figure = ([a, b]) => `<div><dt>${a}</dt><dd>${b.replace('・パ', '・<wbr>パ')}</dd></div>`;

  // Two or three days of a week, and the hours of a day: the same figures as in the text beside them
  const wage = pay.b.find((b) => b.table).table;
  const weeks = `<div class="weeks">${wage.map((r, i) => `<div><p class="week" aria-hidden="true">${'<i></i>'.repeat(i + 2)}${'<b></b>'.repeat(5 - i)}</p><dl>${figure(r.map(say))}</dl></div>`).join('')}</div>`;
  const clock = `<div class="clock" aria-hidden="true"><p><span>${w('入社当初', 'At first')}</span></p><ul><li>8:00</li><li>9:00</li><li>13:00</li><li>18:00</li></ul></div>`;
  const half = (g, a) => `<div class="two"><div>${g.b.slice(0, a).map(block).join('')}</div><div>${g.b.slice(a).map(block).join('')}</div></div>`;

  // A list in the questions belongs to the answer before it; a heading with a table is a question of its own
  const questions = [];
  for (const b of part.faq.blocks) {
    if (b.qa) questions.push(...b.qa.map(([q, a]) => [say(q), `<p>${say(a)}</p>`]));
    else if (b.h3) questions.push([say(b.h3), '']);
    else questions.at(-1)[1] += block(b);
  }
  const apply = part.apply.blocks, steps = apply.find((b) => b.list).list, [plan, where] = apply.filter((b) => b.table).map((b) => b.table);
  const rest = jobs.sections.slice(jobs.sections.indexOf(part.apply) + 1);
  const who = part.interview.blocks.find((b) => b.p), talks = part.interview.blocks.filter((b) => b.qa).flatMap((b) => b.qa);

  return `${section('openings', `<h3>${top.h}</h3><p>${say(headline.p)}</p>
<dl class="figures">${[[w('時給', 'Pay'), w('1,231円から', 'From ¥1,231 an hour')], [w('入社当初の勤務時間', 'Hours at first'), w('9:00～13:00', '9:00 to 13:00')], [w('入社当初の勤務日数', 'Days at first'), w('週2～3日', '2 to 3 a week')], ...table.map((r) => r.map(say))].map(figure).join('')}</dl>
<div class="two"><div>${intro.map(block).join('')}</div><div>${block(points)}</div></div>
<p class="end"><a class="btn primary" href="#apply">${say(part.apply.h)}</a></p>
<div class="terms">${[
    [pay.h, w('時給1,231円から、交通費支給', 'From ¥1,231 an hour, travel paid'), `<div class="two"><div>${pay.b.slice(0, 3).map(block).join('')}</div><div>${block(pay.b[3])}${weeks}${pay.b.slice(5).map(block).join('')}</div></div>`],
    [hours.h, w('シフト制、週4日以内', 'Shift work, up to 4 days a week'), `${block(hours.b[0])}${clock}${hours.b.slice(1).map(block).join('')}`],
    [first.h.replace(/[:：].*/, ''), w('接客、商品販売、箱詰めなど', 'Serving, selling, boxing and more'), `<div class="two then">${[first, later].map((g) => `<div><h4>${g.h.replace(/^.*[:：]\s*/, '')}</h4>${block(g.b[0])}</div>`).join('')}</div>${later.b.slice(1).map(block).join('')}`],
    [person.h, w('未経験の方、復帰される方も歓迎', 'No experience needed'), `${all(person)}<div class="two">${titled(welcome)}${titled(suits)}</div>`],
    [off.h, w('土日祝を含むシフト制', 'By shift, weekends included'), all(off)],
    [place.h, w('八尾市山本町南', 'Yamamotocho-minami, Yao'), all(place)],
    [dress.h, w('白衣（上衣）は貸与', 'White jacket lent'), all(dress)],
    [setting.h, w('主婦・主夫、ブランクのある方も歓迎', 'Good for people returning to work'), all(setting)],
    [cover.h, w('労災保険、昇給、有給休暇など', 'Accident insurance, raises, paid leave'), half(cover, 2)],
    [trial.h, w('3か月', '3 months'), all(trial)],
  ].map((r, i) => row(...r, !i)).join('\n')}</div>`)}
${section('business', `<p>${say(made.b[0].p)}</p><div class="two pair">${[[making, '2023_09_★こだわり③.jpg'], [selling, '2023_09_★こだわり④.jpg']].map(([g, f]) => `<div>${img(f, '', '(min-width:700px) 500px, 90vw')}<h3>${g.h}</h3>${all(g)}</div>`).join('')}</div>`)}
${section('work', `<div class="two pair">${[[0, 2], [1, 3]].map((c) => `<div class="terms">${c.map((i) => row(roles[i].h, '', all(roles[i]))).join('')}</div>`).join('')}</div>`)}
${section('about', `<div class="two"><div><h3>${about.h}</h3>${about.b.slice(0, -2).map(block).join('')}</div><div>${block(lead)}<ol class="vows">${list.list.map((x) => `<li>${say(x)}</li>`).join('')}</ol></div></div>`)}
${section('interview', `<p>${say(who.p)}</p><dl class="talks">${talks.map((r) => figure(r.map(say))).join('')}</dl>`)}
${section('benefits', `<div class="three">${groups(part.benefits.blocks).map(titled).join('')}</div>`)}
${section('faq', `<div class="terms">${questions.map(([q, a]) => row(q, '', a)).join('')}</div>`)}
${section('apply', `<ol class="flow">${steps.map((x, i) => `<li>${i ? `<p>${say(x)}</p>` : `<a class="btn primary" href="${AIRWORK}">${say(x)}</a>`}</li>`).join('')}</ol><div class="two"><div>${apply.filter((b) => b.p).map(block).join('')}</div>${dl([...plan, ...(where || [])].map((r) => r.map(say)), 'facts')}</div>`)}
<div class="wrap two ends">${rest.map((s) => `<section class="job" id="${s.id}"><h2>${say(s.h)}</h2>${s.blocks.map(block).join('')}</section>`).join('')}</div>`;
}
