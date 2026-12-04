/* ===== Üretim planı: zaman çizelgesi (Gantt), kalıp iş adımları, üretim işleri ve çalışma takvimi ===== */

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const isColor = is => is?.renk || '#0f6e4a';
const personName = id => id ? nameOf(S.params.personel, id) : 'Atanmamış';
const PERS_RENK = ['#3f6fd8', '#d9822b', '#2e9e6b', '#9b59b6', '#c0392b', '#16a2b8', '#7f8c3d', '#d6458f'];
const personColor = id => PERS_RENK[Math.max(0, S.params.personel.findIndex(p => p.id === id)) % PERS_RENK.length];
const initials = s => String(s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toLocaleUpperCase('tr');

/**
 * Zaman çizelgesi.
 * rows: [{ label (html), cls, minH, pid, grp, head, load, bars: [{ s:{bas,bit,durum,tur,…}, h:{d,a,b}?, m, link, label, tip, color, icon }] }]
 * mode 'gun': her sütun bir gün · 'saat': her gün mesai saatlerine bölünür, h (gün + saat aralığı) olan çubuklar saatine yerleşir.
 * fit: kullanılabilir genişlik (px) verilirse çizelge ekranı dolduracak şekilde ölçeklenir.
 * pid verilen satırlarda o kişinin izinli günleri / ek mesaileri ayrıca işaretlenir; load: { tarih: saat } doluluk şeridi.
 */
function ganttHtml(rows, start, days, { legend, mode = 'gun', fit = 0, collapsed = {} } = {}) {
  const LAB = fit > 1400 ? 290 : 250, LH = 28, BH = 22;
  const WS = mesaiBas(), H = gunlukSaat();
  const hourly = mode === 'saat';
  const avail = Math.max(0, fit - LAB - 2);
  let cw, hw = 0;
  if (hourly) { hw = Math.max(days <= 1 ? 60 : days <= 3 ? 30 : 14, avail ? avail / (days * H) : 0); cw = hw * H; }
  else cw = Math.max(days <= 16 ? 48 : days <= 35 ? 30 : days <= 70 ? 18 : 13, avail ? avail / days : 0);
  const W = Math.round(days * cw);
  const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
  const idx = d => dayDiff(start, d);
  const X = (d, h) => idx(d) * cw + (hourly ? (Math.min(Math.max(h, WS), WS + H) - WS) * hw : 0);
  // başlık
  let top = '', i0 = 0;
  if (hourly) top = dates.map((d, i) => `<div class="g-mon ${shopWorks(d) ? '' : 'we'} ${d === today() ? 'tdm' : ''}" style="left:${i * cw}px;width:${cw}px">${GUNLER.find(g => g.v === weekDay(d)).t} ${trDate(d).slice(0, 5)}${cw > 160 ? ' ' + d.slice(0, 4) : ''}</div>`).join('');
  else for (let i = 1; i <= days; i++) {
    if (i === days || dates[i].slice(0, 7) !== dates[i0].slice(0, 7)) {
      const [y, mo] = dates[i0].split('-');
      top += `<div class="g-mon" style="left:${i0 * cw}px;width:${(i - i0) * cw}px">${(i - i0) * cw > 60 ? AYLAR[+mo - 1] + ' ' + y : ''}</div>`;
      i0 = i;
    }
  }
  const sub = hourly
    ? dates.flatMap((d, i) => Array.from({ length: H }, (_, k) => { const step = hw >= 26 ? 1 : hw >= 13 ? 2 : 3; return k % step ? '' : `<div class="g-day h ${k === 0 ? 'd0' : ''}" style="left:${i * cw + k * hw}px;width:${hw * step}px">${hm(WS + k).replace(':00', '')}</div>`; })).join('')
    : dates.map((d, i) => { const w = weekDay(d), show = cw >= 17 || w === 1 || d.endsWith('-01'); return `<div class="g-day ${shopWorks(d) ? '' : 'we'} ${d === today() ? 'td' : ''}" style="left:${i * cw}px;width:${cw}px" title="${trDate(d)} ${GUNLER.find(g => g.v === w).t}${shopWorks(d) ? '' : ' · tatil'}">${show ? (cw >= 34 ? `<small>${GUNLER.find(g => g.v === w).t}</small>` : '') + (+d.slice(8)) : ''}</div>`; }).join('');
  const offBg = dates.map((d, i) => shopWorks(d) ? '' : `<i style="left:${i * cw}px;width:${cw}px"></i>`).join('');
  const now = new Date(), nowH = now.getHours() + now.getMinutes() / 60;
  const ti = idx(today());
  const todayX = hourly ? (ti >= 0 && ti < days ? X(today(), nowH) : -1) : (ti >= 0 && ti < days ? ti * cw + cw / 2 : -1);
  const todayLine = todayX >= 0 ? `<b class="g-today" style="left:${todayX}px"></b>` : '';
  const gridBg = hourly
    ? `background-image:linear-gradient(to right,var(--g-line-d) 1px,transparent 1px),linear-gradient(to right,var(--g-line) 1px,transparent 1px);background-size:${cw}px 100%,${hw}px 100%`
    : `background-image:linear-gradient(to right,var(--g-line) 1px,transparent 1px);background-size:${cw}px 100%`;

  let hideGrp = null;
  const body = rows.map(r => {
    if (r.grp && !r.head && collapsed[r.grp]) return '';
    const lanes = [];
    const items = r.bars.map(b => {
      const useH = hourly && b.h;
      const x0 = useH ? X(b.h.d, b.h.a) : idx(b.s.bas) * cw, x1 = useH ? X(b.h.d, b.h.b) : (idx(stepEnd(b.s)) + 1) * cw;
      return { b, x0, x1 };
    }).filter(o => o.x1 > 0 && o.x0 < W).sort((p, q) => p.x0 - q.x0 || q.x1 - p.x1);
    const bars = items.map(({ b, x0, x1 }) => {
      let lane = lanes.findIndex(x => x <= x0 + 0.5);
      if (lane < 0) { lane = lanes.length; lanes.push(x1); } else lanes[lane] = x1;
      const a = Math.max(0, x0), e = Math.min(W, x1);
      const t = planTur(b.s.tur), name = b.label ?? stepName(b.m, b.s, !r.noSeg);
      const icon = b.icon ?? (b.s.tur === 'kk' ? (b.s.sonuc === 'Uygun' ? '✓ ' : b.s.sonuc ? '✗ ' : '◆ ') : b.s.tur === 'numune' ? '★ ' : stepDone(b.s) ? '✓ ' : '');
      const tip = b.tip ?? `${moldLabel(b.m)}\n${name}\n${trDate(b.s.bas)}${stepEnd(b.s) !== b.s.bas ? ' – ' + trDate(stepEnd(b.s)) : ''} (${stepDays(b.s)} iş günü)\nDurum: ${b.s.durum || 'Planlandı'}${b.s.sonuc ? '\nKK sonucu: ' + b.s.sonuc : ''}${b.s.personelId ? '\nSorumlu: ' + personName(b.s.personelId) : ''}${b.s.tezgahId ? '\nTezgah: ' + nameOf(S.params.tezgahlar, b.s.tezgahId) : ''}${b.s.not ? '\n' + b.s.not : ''}`;
      const cls = `g-bar ${stepDone(b.s) ? 'done' : ''} ${stepLate(b.s) ? 'late' : ''} ${b.s.durum === 'Ertelendi' ? 'post' : ''} ${x0 < 0 ? 'cut-l' : ''} ${x1 > W ? 'cut-r' : ''} ${e - a < 26 ? 'tiny' : ''}`;
      const tag = b.link ? 'a' : 'span';
      const txt = b.short && e - a < 72 ? b.short : icon + name + (b.h && hourly && e - a > 120 ? ` · ${hm(b.h.a)}–${hm(b.h.b)}` : '');
      return `<${tag} class="${cls}" ${b.link ? `href="${b.link}"` : ''} style="left:${a + 1.5}px;width:${Math.max(3, e - a - 3)}px;top:${lane * LH + 5}px;--c:${b.color || t.c}" title="${esc(tip)}">${esc(txt)}</${tag}>`;
    }).join('');
    // kişiye özel izin / ek mesai günleri
    const own = r.pid ? dates.map((d, i) => { const p = isWorkday(d, r.pid), sh = shopWorks(d); return p === sh ? '' : `<i class="${p ? 'g-extra' : 'g-off'}" style="left:${i * cw}px;width:${cw}px" title="${p ? 'Ek mesai' : 'İzinli / çalışmıyor'}"></i>`; }).join('') : '';
    // günlük doluluk şeridi
    const load = r.load ? dates.map((d, i) => { const h = r.load[d] || 0; if (!h) return ''; const k = h / H; return `<em class="g-load ${k > 1.001 ? 'over' : k >= 0.85 ? 'full' : ''}" style="left:${i * cw + 2}px;width:${cw - 4}px" title="${trDate(d)}: ${fmt(h, 1)} / ${fmt(H, 1)} saat dolu (%${fmt(k * 100, 0)})"><u style="width:${Math.min(100, k * 100)}%"></u>${cw >= 44 ? `<span>${fmt(h, 1)} sa</span>` : ''}</em>`; }).join('') : '';
    const h = Math.max(Math.max(1, lanes.length) * LH + 10 + (r.load ? 12 : 0), r.minH || 0);
    const caret = r.head && r.grp ? `<button class="g-caret" data-grp="${esc(r.grp)}" title="${collapsed[r.grp] ? 'Aç' : 'Kapat'}">${collapsed[r.grp] ? '▸' : '▾'}</button>` : '';
    return `<div class="g-row ${r.cls || ''} ${r.head ? 'g-headrow' : ''}" style="height:${h}px"><div class="g-lab" style="width:${LAB}px">${caret}<div class="g-labin">${r.label}</div></div><div class="g-tl" style="width:${W}px;${gridBg}">${own}${load}${bars}</div></div>`;
  }).join('');

  const lg = legend || [...PLAN_TURLERI.map(t => ({ c: t.c, t: t.t })), ...(S.params.uretimIsleri || []).map(is => ({ c: isColor(is), t: is.ad })), { c: EK_RENK, t: 'Parçaya özel ek adım' }, { c: BIRLESIM_RENK, t: 'Montaj / birleştirme' }];
  return `<div class="gantt-wrap"><div class="gantt ${hourly ? 'hourly' : ''}" style="width:${LAB + W}px">
    <div class="g-head"><div class="g-lab" style="width:${LAB}px">${hourly ? `<span class="muted small">Mesai ${hm(WS)}–${hm(WS + H)}</span>` : ''}</div><div class="g-tl" style="width:${W}px"><div class="g-mons">${top}</div><div class="g-days">${sub}</div></div></div>
    <div class="g-body"><div class="g-bg" style="left:${LAB}px;width:${W}px">${offBg}${todayLine}</div>${body || `<div class="empty">Bu aralıkta planlanmış iş yok</div>`}</div>
  </div></div>
  <div class="legend g-legend">${lg.map(x => `<span><i style="background:${x.c}"></i>${esc(x.t)}</span>`).join('')}<span><i class="lg-late"></i>Geciken</span><span><i class="lg-done"></i>Tamamlandı</span><span><i class="lg-off"></i>Tatil / izin</span><span><i class="lg-extra"></i>Ek mesai</span></div>`;
}

/** Üretim kaydı işlerinin çubukları. Gün görünümünde ardışık günler tek çubuk, saat görünümünde her çalışma aralığı ayrı çubuk. */
function prodTaskBars(p, sch, { withPart = false, mode = 'gun' } = {}) {
  const out = [];
  const T = today();
  sch.forEach(x => x.tasks.forEach(t => {
    const multi = x.slots && x.slots.length > 1;
    const pids = [...new Set(t.segs.map(g => g.pid ?? t.personelId))];
    (pids.length ? pids : [t.personelId]).forEach(pid => {
      const segs = t.segs.filter(g => (g.pid ?? t.personelId) === pid);
      const lines = [...new Set(segs.map(g => g.k || 0))].sort((a, b) => a - b);
      const lineTxt = multi ? ` · ${lines.map(k => x.slots[k]?.ad || 'K' + (k + 1)).join(', ')}` : '';
      const base = `${partLabel(p)} · ${t.is.ad || 'Ek adım'}${t.is.detay ? `\n${t.is.detay}` : ''}\nPersonel: ${personName(pid)}${multi ? `\nKalıp: ${lines.map(k => x.slots[k]?.ad || 'K' + (k + 1)).join(', ')}` : ''}\nKayıt: ${trDate(x.r.tarih)} · ${fmt(x.qty, 0)} adet${x.r.lot ? ' · Lot ' + x.r.lot : ''}\nSüre: ${fmt(taskHours(t.is, p), 2)} sa/adet · bu kişi toplam ${fmtH(segs.reduce((s, g) => s + g.b - g.a, 0))}`;
      const lbl = withPart ? `${p.kod || p.ad} · ${t.is.ad || 'Ek adım'}` : personName(pid) + (multi && pids.length > 1 ? lineTxt : '');
      const short = withPart ? (p.kod || '') : pid ? initials(personName(pid)) : '?';
      const mk = (bas, bit, h, hrs, extra) => out.push({ s: { tur: 'is', bas, bit, durum: bit < T ? 'Tamamlandı' : 'Planlandı' }, h, t, x, pid, m: mold(x.r.kalipId) || {}, link: '#uretim', icon: '', color: isColor(t.is), tip: base + extra, label: lbl, short });
      if (mode === 'saat') segs.forEach(g => mk(g.d, g.d, g, g.b - g.a, `\n${trDate(g.d)} ${hm(g.a)}–${hm(g.b)} (${fmtH(g.b - g.a)}) · ${multi ? (x.slots[g.k || 0]?.ad || 'K' + ((g.k || 0) + 1)) + ' · ' : ''}parti ${g.bi + 1}: ${fmt(g.q, 0)} adet`));
      else dayRuns([...new Set(segs.map(g => g.d))].sort()).forEach(run => {
        const hrs = segs.filter(g => g.d >= run[0] && g.d <= run[run.length - 1]).reduce((s, g) => s + g.b - g.a, 0);
        mk(run[0], run[run.length - 1], null, hrs, `\n${trDate(run[0])}${run.length > 1 ? ' – ' + trDate(run[run.length - 1]) : ''} (${run.length} gün, ${fmtH(hrs)})`);
      });
    });
  }));
  return out;
}

/** Bir parçanın üretim kayıtları: başlık satırı (kayıt başına toplam aralık) + her iş için bir satır */
function prodRows(p, { onlyOpen = false, mode = 'gun', grp } = {}) {
  const sch = prodSchedule(p.id);
  if (!sch.length) return [];
  const mnt = isAssembly(p);
  const cap = partDailyCap(p), tot = sch.reduce((t, x) => t + num(x.r.adet), 0), maxM = Math.max(...sch.map(x => x.molds));
  const keep = b => !onlyOpen || !stepDone(b.s);
  const g = grp || 'p:' + p.id;
  const sub = mnt
    ? `Montaj · ${fmt(tot, 0)} adet · ${esc(partComps(p).map(b => (part(b.parcaId).kod || '') + (compQty(b) > 1 ? '×' + compQty(b) : '')).join(' + '))}`
    : `Üretim · ${fmt(tot, 0)} adet · ${fmt(cap, 2)}/gün/kalıp${maxM > 1 ? ` · ${maxM} kalıp` : ''} · döküm ${fmt(taskHours({ k: 'dokum' }, p), 2)} sa/adet`;
  const head = {
    cls: 'g-prod', minH: 46, grp: g, head: !grp,
    label: `<a href="#parca/${p.id}">${mnt ? '🔩' : '🧩'} <b>${esc(p.kod || '—')}</b> ${esc(p.ad || '')}</a><div class="g-sub">${sub}</div>`,
    bars: sch.map(x => ({ s: { tur: 'kayit', bas: x.bas, bit: x.bit, durum: x.bit < today() ? 'Tamamlandı' : 'Planlandı' }, m: mold(x.r.kalipId) || {}, link: '#uretim', icon: '▶ ', color: mnt ? BIRLESIM_RENK : '#33475b',
      label: `${fmt(x.qty, 0)} ${mnt ? 'montaj' : 'adet'}${x.molds > 1 ? ` · ${x.molds} kalıp` : ''}${x.r.lot ? ' · ' + x.r.lot : ''}`,
      tip: `${partLabel(p)}${mnt ? ' · montaj' : ''}\nKayıt: ${trDate(x.r.tarih)} · ${fmt(x.r.adet, 0)} sağlam${num(x.r.fireAdet) ? ' + ' + fmt(x.r.fireAdet, 0) + ' fire' : ''}\n${x.n} parti · ${trDate(x.bas)} – ${trDate(x.bit)}${x.eksik ? `\n⚠ ${fmt(x.eksik, 0)} montaj için bileşen kaydı yetersiz` : ''}` })).filter(keep)
  };
  const all = prodTaskBars(p, sch, { mode });
  const rows = taskDefs(p).map(is => {
    const bars = all.filter(b => b.t.is.id === is.id).filter(keep);
    return bars.length ? { cls: 'g-seg g-ptask', grp: g, label: `<span class="g-dot" style="background:${isColor(is)}"></span>${esc(is.ad || 'Ek adım')}${is.birlesim ? ` <span class="muted">${esc(sekilTxt(is.sekil))}</span>` : ''} <span class="muted small">${fmt(taskHours(is, p), 2)} sa</span>`, bars } : null;
  }).filter(Boolean);
  return head.bars.length || rows.length ? [head, ...rows] : [];
}

const qcBadge = m => { const q = moldQC(m); return `<span class="qc ${q.cls}" title="Kalite kontrol">${esc(q.txt)}</span>`; };

/* ---------- Kalıp kartı: iş adımları ve plan ---------- */
function planSection(el, m, onChange) {
  const P = S.params;
  m.plan ||= [];
  const isModel = m.tip === 'model-frp';
  const segs = () => m.parcali ? (m.segmentler || []) : [];
  const commit = async () => { await saveMold(m); draw(); onChange && onChange(); };

  el.innerHTML = `<div class="btn-row no-print"><button class="btn sm primary" data-a="add">+ Adım ekle</button><button class="btn sm" data-a="tpl">⚡ Standart plan</button><button class="btn sm" data-a="chain">↻ Tarihleri sıraya göre hesapla</button><button class="btn sm" data-a="shift">⇆ Planı kaydır</button><a class="btn sm" href="#plan">📅 Tüm plan</a><a class="btn sm" href="#takvim">📆 Çalışma takvimi</a></div>
    <div data-g></div><div data-t style="margin-top:14px"></div>`;

  function drawG() {
    const st = m.plan.filter(s => s.bas);
    const g = $('[data-g]', el);
    if (!st.length) { g.innerHTML = ''; return; }
    const a = st.reduce((x, s) => s.bas < x ? s.bas : x, st[0].bas), b = st.reduce((x, s) => stepEnd(s) > x ? stepEnd(s) : x, stepEnd(st[0]));
    let start = addDays(a, -1), days = dayDiff(start, b) + 3;
    if (days > 150) { start = addDays(b, -147); days = 150; }
    g.innerHTML = ganttHtml(m.plan.filter(s => s.bas).map((s, i) => ({ label: `<span class="g-dot" style="background:${planTur(s.tur).c}"></span>${m.plan.indexOf(s) + 1}. ${esc(stepName(m, s))}`, bars: [{ s, m }] })), start, Math.max(14, days), { legend: PLAN_TURLERI, fit: g.clientWidth });
  }
  function drawT() {
    const tot = m.plan.reduce((t, s) => { t.h += num(s.sure); t.c += stepCost(s); return t; }, { h: 0, c: 0 });
    $('[data-t]', el).innerHTML = `<div class="tbl-wrap"><table class="grid plan-tbl">
      <thead><tr><th class="ord-h">#</th><th>İş</th>${segs().length ? '<th>Bölüm</th>' : ''}<th>Tarih</th><th class="r">İş günü</th><th>Sorumlu / tezgah</th><th class="r">Gerç. saat</th><th class="r">Maliyet</th><th style="width:140px">Durum</th><th class="act-h" style="width:96px"></th></tr></thead>
      <tbody>${m.plan.length ? m.plan.map((s, i) => `<tr data-i="${i}" class="${stepLate(s) ? 'row-late' : ''} ${stepDone(s) ? 'row-done' : ''}">
        <td class="ord"><b>${i + 1}</b><span><button class="mini" data-up title="Yukarı taşı">▲</button><button class="mini" data-down title="Aşağı taşı">▼</button></span></td>
        <td class="edit-cell"><span class="g-dot" style="background:${planTur(s.tur).c}"></span>${esc(stepName(m, s, false))}${isModel ? ` <span class="badge">${s.asama === 'kalip' ? 'FRP kalıp' : 'Model'}</span>` : ''}${s.paralel ? ' <span class="badge" title="Önceki adımla aynı anda başlar">∥ paralel</span>' : ''}${s.tur === 'kk' && s.sonuc ? ` <span class="qc ${s.sonuc === 'Uygun' ? 'qc-ok' : 'qc-bad'}">${esc(s.sonuc)}</span>` : ''}${s.not ? `<div class="muted small">${esc(s.not)}</div>` : ''}</td>
        ${segs().length ? `<td>${esc(segLabel(segOf(m, s.segmentId)) || 'Tüm kalıp')}</td>` : ''}
        <td class="edit-cell nw">${s.bas ? trDate(s.bas) + (stepEnd(s) !== s.bas ? ' – ' + trDate(stepEnd(s)) : '') : '<span class="muted">tarih yok</span>'}${stepLate(s) ? ` <span class="badge late-b">${dayDiff(stepEnd(s), today())} gün gecikti</span>` : ''}</td>
        <td class="r">${s.bas ? stepDays(s) : ''}</td>
        <td class="edit-cell">${esc([s.personelId && personName(s.personelId), s.tezgahId && nameOf(P.tezgahlar, s.tezgahId)].filter(Boolean).join(' · ') || '—')}${s.takim ? `<div class="muted small">${esc(s.takim)}</div>` : ''}</td>
        <td class="r">${num(s.sure) ? fmt(s.sure, 1) : ''}</td><td class="r">${num(s.sure) ? money(stepCost(s)) : ''}</td>
        <td><select data-k="durum">${optsStr(PLAN_DURUMLARI, s.durum || 'Planlandı')}</select></td>
        <td class="act nw"><button class="icon" data-ins title="Altına adım ekle">＋</button><button class="icon" data-edit title="Düzenle">✎</button><button class="icon danger" data-del title="Sil">✕</button></td></tr>`).join('')
        : `<tr><td colspan="10" class="empty">Henüz adım yok. “Adım ekle” veya “Standart plan” ile başlayın.</td></tr>`}</tbody>
      ${m.plan.length ? `<tfoot><tr><td colspan="${segs().length ? 6 : 5}">${m.plan.filter(stepDone).length} / ${m.plan.length} adım tamamlandı</td><td class="r">${fmt(tot.h, 1)}</td><td class="r">${money(tot.c)}</td><td colspan="2"></td></tr></tfoot>` : ''}
    </table></div><p class="hint">Satıra tıklayarak düzenleyin. ▲▼ ile sırayı değiştirin, ＋ ile altına yeni adım ekleyin. Gerçekleşen saat girildiğinde maliyet hesaplanır.</p>`;
  }
  function draw() { drawG(); drawT(); }

  $('[data-t]', el).onchange = async e => {
    if (e.target.dataset.k !== 'durum') return;
    m.plan[+e.target.closest('tr').dataset.i].durum = e.target.value; await commit();
  };
  el.onclick = async e => {
    const b = e.target.closest('button,[data-a]');
    const a = b?.dataset.a;
    if (a === 'add') return stepModal(null, m.plan.length);
    if (a === 'tpl') return templateModal();
    if (a === 'shift') return shiftModal();
    if (a === 'chain') return chain();
    const tr = e.target.closest('tbody tr[data-i]'); if (!tr) return;
    const i = +tr.dataset.i;
    if (b?.hasAttribute('data-up')) { if (i > 0) { [m.plan[i - 1], m.plan[i]] = [m.plan[i], m.plan[i - 1]]; await commit(); } return; }
    if (b?.hasAttribute('data-down')) { if (i < m.plan.length - 1) { [m.plan[i + 1], m.plan[i]] = [m.plan[i], m.plan[i + 1]]; await commit(); } return; }
    if (b?.hasAttribute('data-ins')) return stepModal(null, i + 1);
    if (b?.hasAttribute('data-del')) { if (await confirmBox(`"${stepName(m, m.plan[i])}" adımı silinsin mi?`)) { m.plan.splice(i, 1); await commit(); } return; }
    if (e.target.closest('select')) return;
    stepModal(m.plan[i], i);
  };

  /** Adım ekle / düzenle. insertAt: yeni adımın konumu */
  function stepModal(step, insertAt) {
    const isNew = !step;
    const prev = m.plan[insertAt - 1];
    const bas0 = prev?.bas ? nextWorkday(addDays(stepEnd(prev), 1), '') : nextWorkday(today(), '');
    const s = step ? clone(step) : { id: uid(), tur: prev ? 'el' : 'cnc', islemId: '', ad: '', segmentId: '', asama: prev?.asama || (isModel ? 'model' : ''), bas: bas0, bit: bas0, personelId: '', tezgahId: '', takim: '', sure: '', durum: 'Planlandı', sonuc: '', paralel: false, not: '' };
    let gun = s.bas ? stepDays(s) : 1;
    const later = isNew && insertAt < m.plan.length;
    const body = document.createElement('div');
    const segOpts = segs().map(g => `<option value="${g.id}" ${g.id === s.segmentId ? 'selected' : ''}>${esc(segLabel(g))}${g.ad && g.kod ? ' – ' + esc(g.ad) : ''}</option>`).join('');
    body.innerHTML = `<div class="form-grid g3">
      ${isModel ? `<label>Aşama<select data-f="asama">${ASAMALAR.map(x => `<option value="${x.v}">${x.t}</option>`).join('')}</select></label>` : ''}
      <label>İş türü<select data-f="tur">${PLAN_TURLERI.map(t => `<option value="${t.v}">${esc(t.t)}</option>`).join('')}</select></label>
      <label data-for="cnc,el">İşlem<select data-f="islemId"></select></label>
      <label>Özel ad <input data-f="ad" placeholder="boşsa işlem / tür adı"></label>
      ${segs().length ? `<label>Bölüm<select data-f="segmentId"><option value="">Tüm kalıp</option>${segOpts}</select></label>` : ''}
      <label>Sorumlu<select data-f="personelId">${opts(P.personel, null, { empty: '— atanmadı —' })}</select></label>
      <label data-for="cnc">Tezgah<select data-f="tezgahId">${opts(P.tezgahlar)}</select></label>
      <label>Başlangıç<input type="date" data-f="bas"></label>
      <label>Süre (iş günü)<input type="number" min="1" step="1" id="s-gun" value="${gun}"></label>
      <label>Bitiş<input type="date" data-f="bit"><small id="s-cal"></small></label>
      <label data-for="cnc">Takım / strateji<input data-f="takim"></label>
      <label>Gerçekleşen süre (saat)<input type="number" step="any" data-f="sure"><small id="s-cost"></small></label>
      <label>Durum<select data-f="durum">${optsStr(PLAN_DURUMLARI)}</select></label>
      <label data-for="kk">KK sonucu<select data-f="sonuc">${KK_SONUCLARI.map(x => `<option value="${esc(x)}">${esc(x || '—')}</option>`).join('')}</select></label>
    </div>
    <div class="btn-row"><label class="chk"><input type="checkbox" data-f="paralel"> Önceki adımla aynı anda başlar <small>(“Tarihleri sıraya göre hesapla” bu adımı öncekiyle paralel başlatır)</small></label></div>
    ${later ? `<div class="btn-row"><label class="chk"><input type="checkbox" id="s-kaydir" checked> Sonraki tamamlanmamış adımları bu adımın süresi kadar ileri kaydır</label></div>` : ''}
    <label class="full">Not<textarea data-f="not" rows="2"></textarea></label>`;
    const fillIslem = () => {
      const list = s.tur === 'cnc' ? P.cncIslemleri : s.tur === 'el' ? P.elIscilikTurleri : [];
      $('[data-f="islemId"]', body).innerHTML = opts(list, s.islemId);
      $$('[data-for]', body).forEach(x => x.classList.toggle('hidden', !x.dataset.for.split(',').includes(s.tur)));
    };
    const calInfo = () => {
      const off = s.bas ? dayDiff(s.bas, stepEnd(s)) + 1 - countWorkDays(s.bas, stepEnd(s), s.personelId) : 0;
      $('#s-cal', body).textContent = off > 0 ? `aradaki ${off} tatil / izin günü sayılmadı` : '';
      $('#s-cost', body).textContent = num(s.sure) ? 'Maliyet: ' + money(stepCost(s)) : '';
    };
    const recalcEnd = () => { if (s.bas) { s.bas = nextWorkday(s.bas, s.personelId); s.bit = addWorkDays(s.bas, gun, s.personelId); $('[data-f="bas"]', body).value = s.bas; $('[data-f="bit"]', body).value = s.bit; } calInfo(); };
    bindForm(body, s, k => {
      if (k === 'tur') { s.islemId = ''; if (s.tur !== 'kk') s.sonuc = ''; if (s.tur !== 'cnc') { s.tezgahId = ''; s.takim = ''; } fillIslem(); }
      if (k === 'bas' || k === 'personelId') recalcEnd();
      if (k === 'bit') { if (s.bit < s.bas) { s.bit = s.bas; $('[data-f="bit"]', body).value = s.bit; } gun = stepDays(s); $('#s-gun', body).value = gun; calInfo(); }
      if (k === 'segmentId' && s.tur === 'cnc' && !s.tezgahId) { const g = segOf(m, s.segmentId); if (g?.tezgahId) { s.tezgahId = g.tezgahId; $('[data-f="tezgahId"]', body).value = s.tezgahId; } }
      if (k === 'sonuc' && s.sonuc && !stepDone(s)) { s.durum = 'Tamamlandı'; $('[data-f="durum"]', body).value = s.durum; }
      if (k === 'sure') calInfo();
    });
    $('#s-gun', body).onchange = e => { gun = Math.max(1, Math.round(num(e.target.value)) || 1); e.target.value = gun; recalcEnd(); };
    fillIslem(); calInfo();
    modal(isNew ? (later ? `${insertAt}. adımdan sonra yeni adım` : 'Yeni adım') : `${insertAt + 1}. adımı düzenle`, body, {
      wide: true, saveLabel: isNew ? 'Ekle' : 'Kaydet',
      onSave: async () => {
        if (!s.bas) { toast('Başlangıç tarihi girin', 'err'); return false; }
        if (!s.bit || s.bit < s.bas) s.bit = s.bas;
        if (isNew) {
          if ($('#s-kaydir', body)?.checked) {
            const n = stepDays(s);
            m.plan.slice(insertAt).forEach(x => { if (stepDone(x) || !x.bas || x.bas < s.bas) return; const d = stepDays(x); x.bas = shiftWork(x.bas, n, x.personelId); x.bit = addWorkDays(x.bas, d, x.personelId); });
          }
          m.plan.splice(insertAt, 0, s);
        } else Object.assign(step, s);
        await commit();
      }
    });
  }

  /** Tamamlanmamış adımların tarihlerini liste sırasına göre zincirler (süreler korunur) */
  async function chain() {
    if (!m.plan.length) return;
    if (!(await confirmBox('Tamamlanmamış adımların tarihleri liste sırasına göre art arda yeniden hesaplanacak (süreler korunur, tatil ve izin günleri atlanır). Devam edilsin mi?'))) return;
    let gS = '', gE = '';
    m.plan.forEach((s, i) => {
      if (stepDone(s) || !gE) {
        if (!s.bas) { s.bas = nextWorkday(today(), s.personelId); s.bit = s.bas; }
        if (!(s.paralel && gS)) gS = s.bas;
        gE = gE && gE > stepEnd(s) ? gE : stepEnd(s);
        return;
      }
      const d = s.bas ? stepDays(s) : 1;
      s.bas = nextWorkday(s.paralel ? gS : addDays(gE, 1), s.personelId);
      s.bit = addWorkDays(s.bas, d, s.personelId);
      if (!s.paralel) gS = s.bas;
      gE = gE > s.bit ? gE : s.bit;
    });
    await commit(); toast('Tarihler yeniden hesaplandı', 'ok');
  }

  function templateModal() {
    const find = ad => P.elIscilikTurleri.find(x => x.ad.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr'));
    const steps = [
      { k: 'cnc', ad: segs().length ? 'CNC işleme (her bölüm)' : 'CNC işleme', tur: 'cnc', gun: 2, on: true },
      ...(segs().length ? [{ k: 'birlesim', ad: 'Bölüm birleştirme', tur: 'birlesim', gun: 1, on: true }] : []),
      { k: 'zimpara', ad: 'Zımparalama', tur: 'el', gun: 2, on: true },
      { k: 'macun', ad: 'Macunlama', tur: 'el', gun: 2, on: true },
      { k: 'zimpara2', ad: 'Zımparalama', tur: 'el', gun: 1, on: false, not: 'Macun sonrası' },
      { k: 'astar', ad: 'Astar / boya', tur: 'el', gun: 1, on: true },
      ...(isModel ? [{ k: 'lam', ad: 'FRP kalıp laminasyonu', tur: 'el', gun: 3, on: true, asama: 'kalip' }, { k: 'polisaj', ad: 'Polisaj', tur: 'el', gun: 1, on: true, asama: 'kalip' }] : [{ k: 'polisaj', ad: 'Polisaj', tur: 'el', gun: 1, on: false }]),
      { k: 'kk', ad: 'Kalite kontrol', tur: 'kk', gun: 1, on: true, asama: 'kalip' },
      { k: 'numune', ad: 'Numune parça', tur: 'numune', gun: 1, on: true, asama: 'kalip' }
    ];
    const last = m.plan.filter(s => s.bas).reduce((x, s) => stepEnd(s) > x ? stepEnd(s) : x, '');
    const copies = moldCopies(m);
    modal('Standart plan oluştur', `${isModel ? `<p class="hint" style="margin-top:0">Modelden <b>${copies} FRP kalıp</b> alınacak${copies > 1 ? '; laminasyon ve polisaj her kalıp için ayrı adım olarak sırayla eklenir' : ''}. Adet, kalıp kartındaki “FRP kalıp adedi” alanından değiştirilir.</p>` : ''}
      <div class="form-grid g2"><label>Başlangıç tarihi<input type="date" id="t-bas" value="${nextWorkday(last && addDays(last, 1) > today() ? addDays(last, 1) : today(), '')}"></label>
      ${segs().length > 1 ? `<label class="chk" style="align-self:end"><input type="checkbox" id="t-par" checked> Bölümler aynı anda işlensin (farklı tezgahlar)</label>` : ''}</div>
      <table class="grid" style="margin-top:12px"><thead><tr><th></th><th>Adım</th><th class="r" style="width:110px">Süre (iş günü)</th></tr></thead><tbody>
      ${steps.map((s, i) => `<tr><td style="width:30px"><input type="checkbox" data-i="${i}" ${s.on ? 'checked' : ''}></td><td><span class="g-dot" style="background:${planTur(s.tur).c}"></span>${esc(s.ad)}${s.not ? ` <span class="muted">(${esc(s.not)})</span>` : ''}</td><td><input type="number" min="1" step="1" data-g="${i}" value="${s.gun}" style="text-align:right"></td></tr>`).join('')}
      </tbody></table>
      <p class="hint">Adımlar art arda sıralanır, atölyenin tatil günleri atlanır ve mevcut listenin sonuna eklenir. Sonra sorumluları atayıp tarihleri tek tek düzenleyebilirsiniz.${segs().length ? ' CNC adımı her bölüm için ayrı oluşturulur.' : ''} Seri üretim bu listede değil, <b>Üretim Kayıtları</b>'ndan planlanır.</p>`, {
      saveLabel: 'Planı ekle',
      onSave: async b => {
        let d = $('#t-bas', b).value || today();
        const par = $('#t-par', b)?.checked;
        let asama = 'model';
        const mk = (s, bas, gun, extra = {}) => {
          if (s.asama) asama = s.asama;
          const isl = s.tur === 'el' ? find(s.ad) : null;
          bas = nextWorkday(bas, '');
          return { id: uid(), tur: s.tur, islemId: isl ? isl.id : '', ad: s.tur === 'el' && !isl ? s.ad : '', segmentId: '', asama: isModel ? asama : '', bas, bit: addWorkDays(bas, gun, ''), personelId: '', tezgahId: '', takim: '', sure: '', durum: 'Planlandı', sonuc: '', paralel: false, not: s.not || '', ...extra };
        };
        const on = k => { const i = steps.findIndex(x => x.k === k); return i >= 0 && $(`[data-i="${i}"]`, b).checked; };
        const gunOf = k => Math.max(1, Math.round(num($(`[data-g="${steps.findIndex(x => x.k === k)}"]`, b).value)) || 1);
        steps.forEach((s, i) => {
          if (!$(`[data-i="${i}"]`, b).checked) return;
          const gun = Math.max(1, Math.round(num($(`[data-g="${i}"]`, b).value)) || 1);
          if (isModel && copies > 1 && s.k === 'polisaj') return; // her kalıp için laminasyonla birlikte eklendi
          if (isModel && copies > 1 && s.k === 'lam') {
            // aynı modelden sırayla birden çok FRP kalıp alınır: her kalıp için laminasyon (+ polisaj)
            for (let c = 1; c <= copies; c++) {
              const l = mk(s, d, gun, { ad: `FRP kalıp laminasyonu – K${c}` }); m.plan.push(l); d = addDays(l.bit, 1);
              if (on('polisaj')) { const ps = steps.find(x => x.k === 'polisaj'); const p2 = mk(ps, d, gunOf('polisaj'), { ad: `Polisaj – K${c}` }); m.plan.push(p2); d = addDays(p2.bit, 1); }
            }
            return;
          }
          if (s.k === 'cnc' && segs().length) {
            let end = null;
            segs().forEach((g, j) => {
              const row = mk(s, par || !end ? d : addDays(end, 1), gun, { segmentId: g.id, tezgahId: g.tezgahId || '', paralel: par && j > 0 });
              m.plan.push(row); end = !end || row.bit > end ? row.bit : end;
            });
            d = addDays(end, 1);
          } else { const row = mk(s, d, gun); m.plan.push(row); d = addDays(row.bit, 1); }
        });
        await commit(); toast('Plan adımları eklendi', 'ok');
      }
    });
  }

  function shiftModal() {
    modal('Planı kaydır', `
      <div class="form-grid g2"><label>Kaç iş günü?<input type="number" step="1" id="s-n" value="1"><small>Geri almak için eksi değer girin (ör. -2)</small></label>
      <label>Şu tarihten itibaren başlayanlar<input type="date" id="s-d" value="${today()}"><small>Boş bırakılırsa tüm adımlar</small></label></div>
      <p class="hint">Tamamlanmış adımlar kaydırılmaz; her adımın süresi korunur, tatil / izin günleri atlanır.</p>`, {
      saveLabel: 'Kaydır',
      onSave: async b => {
        const n = Math.round(num($('#s-n', b).value)), from = $('#s-d', b).value;
        if (!n) return;
        let c = 0;
        m.plan.forEach(s => { if (stepDone(s) || !s.bas || (from && s.bas < from)) return; const d = stepDays(s); s.bas = shiftWork(s.bas, n, s.personelId); s.bit = addWorkDays(s.bas, d, s.personelId); c++; });
        await commit(); toast(`${c} adım ${n > 0 ? n + ' iş günü ileri' : -n + ' iş günü geri'} alındı`, 'ok');
      }
    });
  }

  draw();
  return { render: draw };
}

(() => {
  const Pg = window.Pages || (window.Pages = {});

  /* ---------- Üretim Planı sayfası ---------- */
  Pg.plan = (el) => {
    const f = S.ui.planFiltre ||= { proje: '', gun: 31, bas: '', tamam: true, liste: 'hafta', grup: 'is' };
    f.grup ||= 'is'; f.gor ||= String(f.gun || 31); f.kapali ||= {};
    if (!f.bas) f.bas = addDays(today(), -3);
    const GOR = [['s1', '1 gün · saatlik'], ['s3', '3 gün · saatlik'], ['s7', '1 hafta · saatlik'], ['14', '2 hafta'], ['31', '1 ay'], ['62', '2 ay'], ['92', '3 ay']];
    const hourly = () => f.gor.startsWith('s');
    const nDays = () => hourly() ? +f.gor.slice(1) : +f.gor;
    el.innerHTML = pageHead('Üretim Planı', 'Kalıp iş adımları ve üretim kayıtlarındaki işlerin saatlik takvimi', `<button class="btn" id="genis">${S.ui.planGenis ? '⤡ Normal görünüm' : '⛶ Geniş ekran'}</button><a class="btn" href="#takvim">📆 Çalışma takvimi</a><button class="btn" onclick="window.print()">🖨 Yazdır</button>`) + `
      <div class="kpis" id="kpi"></div>
      <section class="card plan-card">
        <div class="filters plan-filters">
          <label>Proje<select id="f-proje">${opts(S.projects, f.proje, { empty: 'Tüm projeler', label: projLabel })}</select></label>
          <div class="seg" id="f-gor">${GOR.map(([v, t]) => `<button data-v="${v}" class="${f.gor === v ? 'on' : ''}">${t}</button>`).join('')}</div>
          <div class="seg no-print"><button data-nav-d="-1" title="Geri">◀</button><button data-nav-d="0">Bugün</button><button data-nav-d="1" title="İleri">▶</button></div>
          <input type="date" id="f-bas" value="${f.bas}" style="width:150px" title="Başlangıç günü">
          <div class="seg" id="f-grup"><button data-g="is" class="${f.grup === 'is' ? 'on' : ''}">🧩 Kalıp / parça</button><button data-g="kisi" class="${f.grup === 'kisi' ? 'on' : ''}">👤 Personel</button></div>
          <label class="chk"><input type="checkbox" id="f-tamam" ${f.tamam ? 'checked' : ''}> Tamamlananlar</label>
          <button class="btn sm" id="hepsi-kapat">▸ Hepsini kapat</button><button class="btn sm" id="hepsi-ac">▾ Hepsini aç</button>
          <span class="grow"></span><b class="rng" id="rng"></b>
        </div>
        <div id="gantt" style="margin-top:12px"></div>
      </section>
      <section class="card">
        <div class="card-head"><h2>Kalıp iş listesi</h2>
          <div class="seg" id="f-liste">${[['gecik', 'Geciken'], ['hafta', 'Bu hafta + geciken'], ['ay', '30 gün'], ['acik', 'Tüm açık işler'], ['tum', 'Tümü']].map(([v, t]) => `<button data-l="${v}" class="${f.liste === v ? 'on' : ''}">${t}</button>`).join('')}</div>
        </div>
        <div id="liste"></div>
      </section>
      <section class="card"><div class="card-head"><h2>Kalıp durumu</h2><span class="hint">Sıradaki iş, kalite kontrol ve numune parça</span></div><div id="kaliplar"></div></section>`;
    document.body.classList.toggle('plan-wide', !!S.ui.planGenis);

    const molds = () => S.molds.filter(m => !f.proje || moldProjectId(m) === f.proje).sort((a, b) => (a.kod || '').localeCompare(b.kod || '', 'tr'));
    const parts = () => S.parts.filter(p => !f.proje || p.projeId === f.proje).sort((a, b) => (a.kod || '').localeCompare(b.kod || '', 'tr'));
    const allSteps = () => molds().flatMap(m => (m.plan || []).filter(s => s.bas).map(s => ({ s, m })));

    const drawKpi = () => {
      const st = allSteps(), t = today(), w = addDays(t, 7), mo = addDays(t, 30);
      const late = st.filter(x => stepLate(x.s)).length;
      const week = st.filter(x => !stepDone(x.s) && x.s.bas >= t && x.s.bas <= w).length;
      const qcWait = molds().filter(m => (m.plan || []).some(s => s.tur === 'kk' && !stepDone(s))).length;
      let planned = 0, hrs = 0;
      parts().forEach(p => prodSchedule(p.id).forEach(x => { if (!x.montaj) x.batches.forEach(b => { if (b.d >= t && b.d <= mo) planned += b.q; }); x.tasks.forEach(k => k.segs.forEach(g => { if (g.d >= t && g.d <= w) hrs += g.b - g.a; })); }));
      const al = stockAlerts().filter(a => a.lvl === 'bad').length;
      $('#kpi').innerHTML = `
        <div class="kpi ${late ? 'bad' : ''}"><span>Geciken kalıp işi</span><b>${late}</b><small>bitiş tarihi geçmiş</small></div>
        <div class="kpi"><span>Önümüzdeki 7 gün</span><b>${week}</b><small>başlayacak kalıp işi</small></div>
        <div class="kpi"><span>KK bekleyen kalıp</span><b>${qcWait}</b><small>kalite kontrolü tamamlanmamış</small></div>
        <div class="kpi"><span>Üretim iş yükü (7 gün)</span><b>${fmt(hrs, 0)} sa</b><small>planlanan işçilik saati</small></div>
        <div class="kpi accent"><span>Planlı döküm (30 gün)</span><b>${fmt(planned, 0)}</b><small>adet, üretim kayıtlarından</small></div>
        <a class="kpi ${al ? 'bad' : ''}" href="#stok"><span>Malzeme tedariki</span><b>${al}</b><small>${al ? 'malzemede stok yetersiz' : 'stok yeterli'}</small></a>`;
    };

    const rowsByJob = () => {
      const rows = [], shown = new Set(), mode = hourly() ? 'saat' : 'gun';
      const addProd = (p, grp) => { if (!p || shown.has(p.id)) return; shown.add(p.id); rows.push(...prodRows(p, { onlyOpen: !f.tamam, mode, grp })); };
      molds().forEach(m => {
        const steps = (m.plan || []).filter(s => s.bas && (f.tamam || !stepDone(s)));
        const grp = 'm:' + m.id;
        const before = rows.length;
        if (steps.length) {
          const segs = m.parcali ? (m.segmentler || []) : [];
          const segIds = new Set(segs.map(g => g.id));
          const pj = moldProjectId(m);
          rows.push({ cls: 'g-mold', minH: 46, grp, head: true, label: `<a href="#kalip/${m.id}">🛠 <b>${esc(m.kod || '—')}</b> ${esc(m.ad || '')}</a><div class="g-sub">${pj ? `<span class="proj-tag">${esc(projCode(pj))}</span> ` : ''}${esc(partLabel(part(m.parcaId)))}</div>`, bars: steps.filter(s => !segIds.has(s.segmentId)).map(s => ({ s, m, link: '#kalip/' + m.id })) });
          segs.forEach(g => {
            const gs = steps.filter(s => s.segmentId === g.id);
            if (gs.length) rows.push({ cls: 'g-seg', grp, noSeg: true, label: `<span class="g-segl">↳ ${esc(segLabel(g))}${g.ad && g.kod ? ' – ' + esc(g.ad) : ''}</span> <span class="badge seg-${SEGMENT_DURUMLARI.indexOf(segStatus(m, g))}">${esc(segStatus(m, g))}</span>`, bars: gs.map(s => ({ s, m, link: '#kalip/' + m.id })) });
          });
        }
        addProd(part(m.parcaId), rows.length > before ? grp : undefined);
      });
      parts().forEach(p => addProd(p));
      return rows;
    };
    const rowsByPerson = () => {
      const by = {}, mode = hourly() ? 'saat' : 'gun';
      const put = (pid, b) => (by[pid || ''] ||= []).push(b);
      molds().forEach(m => (m.plan || []).filter(s => s.bas && (f.tamam || !stepDone(s))).forEach(s => put(s.personelId, { s, m, link: '#kalip/' + m.id, label: `${m.kod || m.ad} · ${stepName(m, s)}` })));
      if (mode === 'saat') parts().forEach(p => prodTaskBars(p, prodSchedule(p.id), { withPart: true, mode }).filter(b => f.tamam || !stepDone(b.s)).forEach(b => put(b.pid, b)));
      // gün görünümünde bir kişinin aynı kayıttaki işleri tek çubukta birleşir (okunaklılık için)
      else parts().forEach(p => prodSchedule(p.id).forEach(x => {
        const byP = {};
        x.tasks.forEach(t => t.segs.forEach(g => { const o = byP[(g.pid ?? t.personelId) || ''] ||= {}; (o[g.d] ||= []).push({ t, h: g.b - g.a }); }));
        Object.entries(byP).forEach(([pid, days]) => dayRuns(Object.keys(days).sort()).forEach(run => {
          const items = run.flatMap(d => days[d]), names = [...new Set(items.map(i => i.t.is.ad))], hrs = items.reduce((a, i) => a + i.h, 0);
          const s = { tur: 'is', bas: run[0], bit: run[run.length - 1], durum: run[run.length - 1] < today() ? 'Tamamlandı' : 'Planlandı' };
          if (!f.tamam && stepDone(s)) return;
          const main = items.find(i => i.t.is.k === 'dokum') || items.reduce((m, i) => i.h > m.h ? i : m, items[0]);
          put(pid, { s, m: mold(x.r.kalipId) || {}, link: '#uretim', icon: '', color: isColor(main.t.is), short: p.kod || '', label: `${p.kod || p.ad} · ${names.length > 2 ? names.length + ' iş' : names.join(' + ')} · ${fmt(hrs, 1)} sa`,
            tip: `${partLabel(p)} · ${fmt(x.qty, 0)} adet (${trDate(x.r.tarih)})\n${personName(pid)}\n${run.map(d => `${trDate(d)}: ${[...new Set(days[d].map(i => i.t.is.ad))].join(', ')} — ${fmt(days[d].reduce((a, i) => a + i.h, 0), 2)} sa`).join('\n')}` });
        }));
      }));
      const busy = planAll().busy;
      const loadOf = pid => { const o = {}; (busy[pid] || []).forEach(([a, b]) => { const d = dateOfT(a); o[d] = (o[d] || 0) + (b - a); }); return o; };
      const lab = (p, n) => `<span class="avatar" style="--c:${personColor(p.id)}">${esc(initials(p.ad))}</span><div><b>${esc(p.ad)}</b><div class="g-sub">${esc(p.gorev || '')}${p.gorev ? ' · ' : ''}${n ? n + ' iş' : 'boşta'}</div></div>`;
      const rows = S.params.personel.filter(p => by[p.id]).map(p => ({ cls: 'g-person', pid: p.id, minH: 48, load: hourly() ? null : loadOf(p.id), label: lab(p, by[p.id].length), bars: by[p.id] }));
      if (by['']) rows.push({ cls: 'g-person g-unassigned', minH: 44, label: `<span class="avatar" style="--c:#c9a227">?</span><div><b>Atanmamış işler</b><div class="g-sub">${by[''].length} iş · sorumlu seçilmemiş</div></div>`, bars: by[''] });
      S.params.personel.filter(p => !by[p.id]).forEach(p => rows.push({ cls: 'g-person', pid: p.id, minH: 44, label: lab(p, 0), bars: [] }));
      return rows;
    };

    const drawGantt = () => {
      const days = nDays();
      $('#rng').textContent = days === 1 ? `${GUNLER.find(g => g.v === weekDay(f.bas)).t} ${trDate(f.bas)}` : `${trDate(f.bas)} – ${trDate(addDays(f.bas, days - 1))}`;
      $('#f-bas').value = f.bas;
      const rows = f.grup === 'kisi' ? rowsByPerson() : rowsByJob();
      const box = $('#gantt');
      box.innerHTML = rows.length ? ganttHtml(rows, f.bas, days, { mode: hourly() ? 'saat' : 'gun', fit: box.clientWidth, collapsed: f.kapali })
        : `<div class="empty big">Henüz plan yok.<br>Kalıp kartındaki <b>Kalıp iş adımları ve plan</b> bölümünden adım ekleyin; seri üretimi <b>Üretim Kayıtları</b>'ndan girin.</div>`;
      // bugüne / şimdiye kaydır
      const wrap = $('.gantt-wrap', box), now = $('.g-today', box);
      if (wrap && now && S.ui.planScroll !== f.gor + f.bas) { S.ui.planScroll = f.gor + f.bas; wrap.scrollLeft = Math.max(0, now.offsetLeft - wrap.clientWidth / 3); }
    };
    $('#gantt').onclick = e => { const c = e.target.closest('[data-grp]'); if (!c) return; e.preventDefault(); const g = c.dataset.grp; if (f.kapali[g]) delete f.kapali[g]; else f.kapali[g] = 1; drawGantt(); };
    $('#hepsi-kapat').onclick = () => { $$('#gantt [data-grp]').forEach(c => f.kapali[c.dataset.grp] = 1); drawGantt(); };
    $('#hepsi-ac').onclick = () => { f.kapali = {}; drawGantt(); };
    $('#genis').onclick = () => { S.ui.planGenis = !S.ui.planGenis; document.body.classList.toggle('plan-wide', S.ui.planGenis); $('#genis').textContent = S.ui.planGenis ? '⤡ Normal görünüm' : '⛶ Geniş ekran'; drawGantt(); };
    const onResize = debounce(drawGantt, 150);
    window.addEventListener('resize', onResize);

    const drawList = () => {
      const t = today(), w = addDays(t, 7), mo = addDays(t, 30);
      const flt = { gecik: x => stepLate(x.s), hafta: x => !stepDone(x.s) && (stepLate(x.s) || x.s.bas <= w), ay: x => !stepDone(x.s) && (stepLate(x.s) || x.s.bas <= mo), acik: x => !stepDone(x.s), tum: () => true }[f.liste];
      const list = allSteps().filter(flt).sort((a, b) => a.s.bas.localeCompare(b.s.bas) || stepEnd(a.s).localeCompare(stepEnd(b.s)));
      const P = S.params;
      $('#liste').innerHTML = list.length ? `<div class="tbl-wrap"><table class="grid"><thead><tr><th>Başlangıç</th><th>Bitiş</th><th class="r">İş günü</th><th>Kalıp</th><th>Proje</th><th>İş</th><th>Sorumlu / tezgah</th><th style="width:140px">Durum</th><th style="width:150px">KK sonucu</th></tr></thead><tbody>
        ${list.map(({ s, m }, i) => { const pj = moldProjectId(m); return `<tr class="${stepLate(s) ? 'row-late' : ''} ${stepDone(s) ? 'row-done' : ''}" data-i="${i}">
          <td>${trDate(s.bas)}</td><td>${stepEnd(s) !== s.bas ? trDate(stepEnd(s)) : ''}${stepLate(s) ? ` <span class="badge late-b">${dayDiff(stepEnd(s), t)} gün gecikti</span>` : ''}</td><td class="r">${stepDays(s)}</td>
          <td><a href="#kalip/${m.id}"><b>${esc(m.kod || '—')}</b></a> ${esc(m.ad || '')}</td><td>${pj ? `<span class="proj-tag">${esc(projCode(pj))}</span>` : ''}</td>
          <td><span class="g-dot" style="background:${planTur(s.tur).c}"></span>${esc(stepName(m, s))}${s.not ? `<div class="muted small">${esc(s.not)}</div>` : ''}</td>
          <td>${esc([s.personelId && personName(s.personelId), s.tezgahId && nameOf(P.tezgahlar, s.tezgahId)].filter(Boolean).join(' · ') || '—')}</td>
          <td><select data-k="durum">${optsStr(PLAN_DURUMLARI, s.durum || 'Planlandı')}</select></td>
          <td>${s.tur === 'kk' ? `<select data-k="sonuc">${KK_SONUCLARI.map(x => `<option value="${esc(x)}" ${x === (s.sonuc || '') ? 'selected' : ''}>${esc(x || '—')}</option>`).join('')}</select>` : ''}</td></tr>`; }).join('')}
        </tbody></table></div>` : '<div class="empty">Bu filtreye uyan iş yok.</div>';
      $('#liste').onchange = async e => {
        const k = e.target.dataset.k; if (!k) return;
        const { s, m } = list[+e.target.closest('tr').dataset.i];
        s[k] = e.target.value;
        if (k === 'sonuc' && s.sonuc && !stepDone(s)) s.durum = 'Tamamlandı';
        await saveMold(m); drawAll();
      };
    };

    const drawMolds = () => {
      const list = molds();
      $('#kaliplar').innerHTML = list.length ? `<div class="tbl-wrap"><table class="grid hover"><thead><tr><th>Kalıp</th><th>Proje</th><th>Parça</th><th>Durum</th><th>Sıradaki iş</th><th>Kalite kontrol</th><th>Numune parça</th><th class="r">İlerleme</th></tr></thead><tbody>
        ${list.map(m => {
          const n = moldNextStep(m), pl = m.plan || [], done = pl.filter(stepDone).length;
          const u = sortSteps(pl.filter(s => s.tur === 'numune' && s.bas))[0];
          const pj = moldProjectId(m);
          return `<tr data-href="#kalip/${m.id}"><td><b>${esc(m.kod || '—')}</b> ${esc(m.ad || '')}${m.parcali ? ` <span class="badge" title="Parçalı kalıp">${(m.segmentler || []).length} bölüm</span>` : ''}</td><td>${pj ? `<span class="proj-tag">${esc(projCode(pj))}</span>` : ''}</td><td>${esc(partLabel(part(m.parcaId)))}</td>
            <td><span class="badge s-${KALIP_DURUMLARI.indexOf(m.durum)}">${esc(m.durum || '')}</span></td>
            <td>${n ? `<span class="${stepLate(n) ? 'neg' : ''}">${esc(stepName(m, n))} · ${trDate(n.bas)}</span>` : pl.length ? '<span class="pos">Tüm adımlar tamamlandı</span>' : '<span class="muted">Plan yok</span>'}</td>
            <td>${qcBadge(m)}</td><td>${u ? `${trDate(u.bas)}${stepDone(u) ? ' <span class="pos">✓</span>' : ''}` : '<span class="muted">—</span>'}</td>
            <td class="r">${pl.length ? `${done}/${pl.length}<div class="bar"><i style="width:${done / pl.length * 100}%"></i></div>` : ''}</td></tr>`;
        }).join('')}</tbody></table></div>` : '<div class="empty">Kalıp yok.</div>';
    };

    const drawAll = () => { drawKpi(); drawGantt(); drawList(); drawMolds(); };
    $('#f-proje').onchange = e => { f.proje = e.target.value; drawAll(); };
    $('#f-gor').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; f.gor = b.dataset.v; $$('#f-gor button').forEach(x => x.classList.toggle('on', x === b)); if (hourly() && (f.bas < addDays(today(), -14) || f.bas > addDays(today(), 30))) f.bas = today(); drawGantt(); };
    $('#f-bas').onchange = e => { if (e.target.value) { f.bas = e.target.value; drawGantt(); } };
    $('#f-tamam').onchange = e => { f.tamam = e.target.checked; drawGantt(); };
    $('#f-grup').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; f.grup = b.dataset.g; $$('#f-grup button').forEach(x => x.classList.toggle('on', x === b)); drawGantt(); };
    $$('[data-nav-d]', el).forEach(b => b.onclick = () => {
      const d = +b.dataset.navD;
      f.bas = d ? addDays(f.bas, d * (hourly() ? nDays() : Math.max(7, Math.round(nDays() / 2)))) : hourly() ? today() : addDays(today(), -3);
      drawGantt();
    });
    $('#f-liste').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; f.liste = b.dataset.l; $$('#f-liste button').forEach(x => x.classList.toggle('on', x === b)); drawList(); };
    $('#kaliplar').onclick = e => { if (e.target.closest('a')) return; const tr = e.target.closest('tr[data-href]'); if (tr) location.hash = tr.dataset.href; };
    drawAll();
    return () => { window.removeEventListener('resize', onResize); document.body.classList.remove('plan-wide'); };
  };

  /* ---------- Çalışma takvimi ---------- */
  Pg.takvim = (el) => {
    const P = S.params;
    P.takvim ||= {};
    const f = S.ui.takvim ||= { kim: '', ay: today().slice(0, 7) + '-01' };
    el.innerHTML = `<a class="back" href="#plan">← Üretim Planı</a>` + pageHead('Çalışma Takvimi', 'Atölyenin ve her personelin çalışacağı günler. Plan ve üretim süreleri bu günlere göre hesaplanır.') + `
      <section class="card">
        <h2>Haftalık çalışma günleri</h2>
        <div class="btn-row" id="hafta">${GUNLER.map(g => `<label class="chk day-chk"><input type="checkbox" value="${g.v}" ${workWeek().includes(g.v) ? 'checked' : ''}> ${g.t}</label>`).join('')}</div>
        <p class="hint">Her hafta tekrar eden düzen. Belirli günleri (hafta sonu mesaisi, resmî tatil, izin) aşağıdaki takvimden tek tek değiştirin.</p>
        <div class="form-grid g4" id="mesai" style="margin-top:10px">
          <label>Mesai başlangıcı<input type="time" data-g="mesaiBas" value="${esc(P.genel.mesaiBas || '08:00')}"></label>
          <label>Günlük çalışma (saat)<input type="number" step="0.5" min="1" max="24" data-g="gunlukSaat" value="${esc(P.genel.gunlukSaat ?? 9)}"><small>Saatlik planda bir günün kapasitesi</small></label>
        </div>
      </section>
      <section class="card">
        <div class="filters">
          <div><div class="muted small" style="margin-bottom:5px">Kimin takvimi?</div><div class="seg wrap" id="kim"><button data-p="" class="${!f.kim ? 'on' : ''}">🏭 Tüm atölye</button>${P.personel.map(p => `<button data-p="${p.id}" class="${f.kim === p.id ? 'on' : ''}">👤 ${esc(p.ad)}</button>`).join('')}</div></div>
          <span class="grow"></span>
          <div class="seg"><button data-m="-1">◀</button><button data-m="0">Bu ay</button><button data-m="1">▶</button></div>
        </div>
        <p class="hint" id="kim-hint"></p>
        <div class="cal-wrap" id="cal"></div>
        <div class="legend" style="margin-top:12px"><span><i class="cl-on"></i>Çalışılır</span><span><i class="cl-off"></i>Tatil / izin</span><span><i class="cl-extra"></i>Ek mesai (normalde tatil)</span><span><i class="cl-x"></i>Haftalık düzenden farklı (elle değiştirildi)</span></div>
        ${P.personel.length ? '' : '<p class="warn" style="margin-top:12px">Personel tanımlı değil. Kişiye özel takvim için Parametreler → Personel bölümünden personel ekleyin.</p>'}
      </section>
      <section class="card"><h2>Bu aydaki değişiklikler</h2><div id="ozel"></div></section>`;

    const draw = () => {
      const pid = f.kim;
      $('#kim-hint').innerHTML = pid
        ? `<b>${esc(personName(pid))}</b> için günlere tıklayın: kişiye özel izin veya ek mesai işaretlenir. Kişiye özel ayar yapılmayan günlerde atölye takvimi geçerlidir.`
        : 'Günlere tıklayın: <b>tüm atölye</b> için çalışılır / tatil olarak değiştirilir (ör. bu cumartesi mesai var). Kişiye özel ayarlar bunun önüne geçer.';
      const months = [0, 1, 2].map(k => { const [y, mo] = f.ay.split('-').map(Number); const d = new Date(Date.UTC(y, mo - 1 + k, 1)); return d.toISOString().slice(0, 10); });
      $('#cal').innerHTML = months.map(m0 => {
        const [y, mo] = m0.split('-').map(Number);
        const first = (weekDay(m0) + 6) % 7, n = new Date(Date.UTC(y, mo, 0)).getUTCDate();
        let cells = '';
        for (let i = 0; i < first; i++) cells += '<div class="cal-d empty"></div>';
        for (let i = 1; i <= n; i++) {
          const d = `${m0.slice(0, 8)}${String(i).padStart(2, '0')}`;
          const base = workWeek().includes(weekDay(d)), w = isWorkday(d, pid), t = P.takvim[d];
          const changed = pid ? t?.p?.[pid] !== undefined : t?.tum !== undefined;
          const cls = w ? (base ? 'on' : 'extra') : 'off';
          const others = !pid && t?.p ? Object.entries(t.p).map(([k, v]) => `${personName(k)}: ${v ? 'ek mesai' : 'izinli'}`) : [];
          cells += `<button class="cal-d ${cls} ${changed ? 'x' : ''} ${d === today() ? 'td' : ''}" data-d="${d}" title="${trDate(d)} · ${w ? 'çalışılır' : 'çalışılmaz'}${others.length ? '\n' + others.join('\n') : ''}">${i}${others.length ? '<sup>•</sup>' : ''}</button>`;
        }
        return `<div class="cal-m"><h3>${AYLAR[mo - 1]} ${y}</h3><div class="cal-g">${GUNLER.map(g => `<div class="cal-h">${g.t}</div>`).join('')}${cells}</div></div>`;
      }).join('');
      // değişiklik listesi
      const from = months[0], to = addDays(months[2].slice(0, 8) + '28', 10);
      const rows = Object.entries(P.takvim).filter(([d]) => d >= from && d < to).sort(([a], [b]) => a.localeCompare(b)).flatMap(([d, t]) => [
        ...(t.tum !== undefined ? [[d, 'Tüm atölye', t.tum]] : []),
        ...Object.entries(t.p || {}).map(([k, v]) => [d, personName(k), v])]);
      $('#ozel').innerHTML = rows.length ? `<table class="grid"><thead><tr><th>Tarih</th><th>Gün</th><th>Kim</th><th>Durum</th></tr></thead><tbody>${rows.map(([d, k, v]) => `<tr><td>${trDate(d)}</td><td>${GUNLER.find(g => g.v === weekDay(d)).t}</td><td>${esc(k)}</td><td>${v ? '<span class="pos">Çalışılır (ek mesai)</span>' : '<span class="neg">Çalışılmaz (tatil / izin)</span>'}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Bu üç ayda haftalık düzenden farklı gün yok.</p>';
    };

    $('#cal').onclick = async e => {
      const b = e.target.closest('[data-d]'); if (!b) return;
      const d = b.dataset.d, pid = f.kim, t = P.takvim[d] ||= {};
      if (pid) {
        const nv = !isWorkday(d, pid);
        t.p ||= {};
        if (nv === shopWorks(d)) delete t.p[pid]; else t.p[pid] = nv;
        if (!Object.keys(t.p).length) delete t.p;
      } else {
        const nv = !shopWorks(d);
        if (nv === workWeek().includes(weekDay(d))) delete t.tum; else t.tum = nv;
      }
      if (!Object.keys(t).length) delete P.takvim[d];
      await saveParams(); draw();
    };
    $('#mesai').onchange = async e => { const k = e.target.dataset.g; if (!k) return; P.genel[k] = e.target.type === 'number' ? num(e.target.value) : e.target.value; await saveParams(); toast('Mesai kaydedildi', 'ok'); };
    $('#hafta').onchange = async () => { P.genel.calismaGunleri = $$('#hafta input:checked').map(x => +x.value); await saveParams(); draw(); };
    $('#kim').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; f.kim = b.dataset.p; $$('#kim button').forEach(x => x.classList.toggle('on', x === b)); draw(); };
    $$('[data-m]', el).forEach(b => b.onclick = () => {
      const k = +b.dataset.m;
      if (!k) f.ay = today().slice(0, 7) + '-01';
      else { const [y, mo] = f.ay.split('-').map(Number); f.ay = new Date(Date.UTC(y, mo - 1 + k, 1)).toISOString().slice(0, 10); }
      draw();
    });
    draw();
  };
})();
