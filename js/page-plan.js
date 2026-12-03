/* ===== Üretim planı: zaman çizelgesi (Gantt), iş listesi ve kalıp kartındaki plan düzenleyici ===== */

/**
 * Zaman çizelgesi.
 * rows: [{ label (html), cls, bars: [{ s, m, link }] }] · start: 'YYYY-AA-GG' · days: gün sayısı
 */
function ganttHtml(rows, start, days) {
  const cw = days <= 16 ? 52 : days <= 35 ? 36 : days <= 70 ? 20 : 14;
  const W = days * cw, LAB = 230, LH = 24;
  const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
  const wd = d => new Date(dParse(d)).getUTCDay();
  // ay başlıkları
  let months = '', i0 = 0;
  for (let i = 1; i <= days; i++) {
    if (i === days || dates[i].slice(0, 7) !== dates[i0].slice(0, 7)) {
      const [y, mo] = dates[i0].split('-');
      months += `<div class="g-mon" style="left:${i0 * cw}px;width:${(i - i0) * cw}px">${(i - i0) * cw > 60 ? AY[+mo - 1] + ' ' + y : ''}</div>`;
      i0 = i;
    }
  }
  const dayHead = dates.map((d, i) => {
    const w = wd(d), show = cw >= 18 || w === 1 || d.endsWith('-01');
    return `<div class="g-day ${w === 0 || w === 6 ? 'we' : ''} ${d === today() ? 'td' : ''}" style="left:${i * cw}px;width:${cw}px">${show ? +d.slice(8) : ''}</div>`;
  }).join('');
  const weekend = dates.map((d, i) => (wd(d) === 0 || wd(d) === 6) ? `<i style="left:${i * cw}px;width:${cw}px"></i>` : '').join('');
  const ti = dayDiff(start, today());
  const todayLine = ti >= 0 && ti < days ? `<b class="g-today" style="left:${ti * cw + cw / 2}px"></b>` : '';

  const body = rows.map(r => {
    // çakışan adımları alt alta dizmek için şerit ataması
    const lanes = [];
    const bars = sortSteps(r.bars.map(b => b.s)).map(s => r.bars.find(b => b.s === s)).map(b => {
      const a = dayDiff(start, b.s.bas), e = dayDiff(start, stepEnd(b.s));
      if (e < 0 || a > days - 1) return '';
      let lane = r.single ? 0 : lanes.findIndex(x => x < a);
      if (r.single) lanes[0] = e;
      else if (lane < 0) { lane = lanes.length; lanes.push(e); } else lanes[lane] = e;
      const x0 = Math.max(0, a), x1 = Math.min(days - 1, e);
      const t = planTur(b.s.tur), name = b.label ?? stepName(b.m, b.s, !r.noSeg);
      const icon = b.s.tur === 'kk' ? (b.s.sonuc === 'Uygun' ? '✓ ' : b.s.sonuc ? '✗ ' : '◆ ') : b.s.tur === 'uretim' ? '▶ ' : stepDone(b.s) ? '✓ ' : '';
      const tip = b.tip ?? `${moldLabel(b.m)}\n${name}\n${trDate(b.s.bas)}${stepEnd(b.s) !== b.s.bas ? ' – ' + trDate(stepEnd(b.s)) : ''} (${stepDays(b.s)} gün)\nDurum: ${b.s.durum || 'Planlandı'}${b.s.sonuc ? '\nKK sonucu: ' + b.s.sonuc : ''}${b.s.personelId ? '\nSorumlu: ' + nameOf(S.params.personel, b.s.personelId) : ''}${b.s.not ? '\n' + b.s.not : ''}`;
      const cls = `g-bar ${stepDone(b.s) ? 'done' : ''} ${stepLate(b.s) ? 'late' : ''} ${b.s.durum === 'Ertelendi' ? 'post' : ''} ${a < 0 ? 'cut-l' : ''} ${e > days - 1 ? 'cut-r' : ''}`;
      const tag = b.link ? 'a' : 'span';
      return `<${tag} class="${cls}" ${b.link ? `href="${b.link}"` : ''} style="left:${x0 * cw + 2}px;width:${(x1 - x0 + 1) * cw - 4}px;top:${lane * LH + 4}px;--c:${b.color || t.c}" title="${esc(tip)}">${esc(icon + name)}</${tag}>`;
    }).join('');
    const h = Math.max(Math.max(1, lanes.length) * LH + 8, r.minH || 0);
    return `<div class="g-row ${r.cls || ''}" style="height:${h}px"><div class="g-lab" style="width:${LAB}px">${r.label}</div><div class="g-tl" style="width:${W}px;background-size:${cw}px 100%">${bars}</div></div>`;
  }).join('');

  return `<div class="gantt-wrap"><div class="gantt" style="width:${LAB + W}px">
    <div class="g-head"><div class="g-lab" style="width:${LAB}px"></div><div class="g-tl" style="width:${W}px"><div class="g-mons">${months}</div><div class="g-days">${dayHead}</div></div></div>
    <div class="g-body"><div class="g-bg" style="left:${LAB}px;width:${W}px">${weekend}${todayLine}</div>${body || `<div class="empty">Bu aralıkta planlanmış iş yok</div>`}</div>
  </div></div>
  <div class="legend g-legend">${PLAN_TURLERI.map(t => `<span><i style="background:${t.c}"></i>${esc(t.t)}</span>`).join('')}<span><i style="background:${PROD_COLOR}"></i>Üretim kaydı</span><span><i class="lg-late"></i>Geciken</span><span><i class="lg-done"></i>Tamamlandı</span></div>`;
}

const PROD_COLOR = '#0f6e4a';
/** Bir parçanın üretim kayıtlarından tek satırlık zaman çizelgesi satırı (kayıt yoksa null) */
function prodRow(p, { label } = {}) {
  const sch = prodSchedule(p.id);
  if (!sch.length) return null;
  const cap = partDailyCap(p), tot = sch.reduce((t, x) => t + num(x.r.adet), 0);
  const bars = sch.map(x => {
    const s = { tur: 'kayit', bas: x.bas, bit: x.bit, durum: x.bit < today() ? 'Tamamlandı' : x.bas <= today() ? 'Devam ediyor' : 'Planlandı' };
    const tip = `${partLabel(p)} – üretim kaydı\nKayıt tarihi: ${trDate(x.r.tarih)}${x.bas !== x.r.tarih ? ' (önceki kayıt bittikten sonra başlar)' : ''}\nPlan: ${trDate(x.bas)}${x.days > 1 ? ' – ' + trDate(x.bit) : ''} (${x.days} gün, ${fmt(cap, 2)} adet/gün)\nSağlam: ${fmt(x.r.adet, 0)}${num(x.r.fireAdet) ? ' · Fire: ' + fmt(x.r.fireAdet, 0) : ''}${x.r.lot ? '\nLot: ' + x.r.lot : ''}${x.r.personelId ? '\nOperatör: ' + nameOf(S.params.personel, x.r.personelId) : ''}${x.r.kalipId ? '\nKalıp: ' + moldLabel(mold(x.r.kalipId)) : ''}`;
    return { s, m: mold(x.r.kalipId) || {}, link: '#uretim', label: `${fmt(x.qty, 0)} adet`, tip, color: PROD_COLOR };
  });
  return { cls: 'g-prod', minH: 44, single: true, label: label || `<a href="#parca/${p.id}">🧩 <b>${esc(p.kod || '—')}</b> ${esc(p.ad || '')}</a><div class="g-sub">Üretim kayıtları · ${fmt(tot, 0)} adet · ${fmt(cap, 2)} adet/gün</div>`, bars };
}

const qcBadge = m => { const q = moldQC(m); return `<span class="qc ${q.cls}" title="Kalite kontrol">${esc(q.txt)}</span>`; };

/** Kalıp kartındaki "Üretim planı" bölümü */
function planSection(el, m, onChange) {
  const P = S.params;
  m.plan ||= [];
  const isModel = m.tip === 'model-frp';
  const segs = () => m.parcali ? (m.segmentler || []) : [];
  el.innerHTML = `<div class="btn-row"><button class="btn sm primary" data-a="tpl">⚡ Standart plan oluştur</button><button class="btn sm" data-a="shift">⇆ Planı kaydır</button><button class="btn sm" data-a="sort">↕ Tarihe göre sırala</button><a class="btn sm" href="#plan">📅 Tüm kalıpların planı</a></div>
    <div data-g></div><div data-ed class="plan-ed" style="margin-top:14px"></div>`;
  const drawG = () => {
    const st = m.plan.filter(s => s.bas);
    const g = $('[data-g]', el);
    const p = part(m.parcaId), pr = p && prodRow(p, { label: `<span class="g-dot" style="background:${PROD_COLOR}"></span>Üretim kayıtları <span class="muted">(${fmt(partDailyCap(p), 2)} adet/gün)</span>` });
    const all = [...st, ...(pr ? pr.bars.map(b => b.s) : [])];
    if (!all.length) { g.innerHTML = '<p class="hint">Plan adımlarına tarih girildiğinde zaman çizelgesi burada görünür.</p>'; return; }
    const a = all.reduce((x, s) => s.bas < x ? s.bas : x, all[0].bas), b = all.reduce((x, s) => stepEnd(s) > x ? stepEnd(s) : x, stepEnd(all[0]));
    let start = addDays(a, -1), days = dayDiff(start, b) + 3;
    if (days > 150) { start = addDays(b, -147); days = 150; } // çok uzun aralıkta en yeni 5 ay gösterilir
    days = Math.max(14, days);
    const rows = sortSteps(st).map(s => ({ label: `<span class="g-dot" style="background:${planTur(s.tur).c}"></span>${esc(stepName(m, s))}`, bars: [{ s, m }] }));
    if (pr) rows.push({ ...pr, minH: 0 });
    g.innerHTML = ganttHtml(rows, start, days);
  };
  const ch = () => { drawG(); onChange && onChange(); };
  const selOpts = (list, label = x => x.ad, empty = '— seçiniz —') => () => [{ v: '', t: empty }, ...list().map(x => ({ v: x.id, t: label(x) }))];
  const fields = [
    ...(isModel ? [{ key: 'asama', label: 'Aşama', type: 'select', options: ASAMALAR, w: '100px' }] : []),
    { key: 'tur', label: 'İş türü', type: 'select', w: '165px', options: PLAN_TURLERI.map(t => ({ v: t.v, t: t.t })), rerender: true, onSet: r => { r.islemId = ''; if (r.tur !== 'kk') r.sonuc = ''; if (r.tur !== 'cnc') r.tezgahId = ''; } },
    { key: 'islemId', label: 'İşlem', type: 'select', w: '150px', hide: r => r.tur !== 'cnc' && r.tur !== 'el', options: r => selOpts(() => r.tur === 'cnc' ? P.cncIslemleri : P.elIscilikTurleri)() },
    ...(segs().length ? [{ key: 'segmentId', label: 'Bölüm', type: 'select', options: selOpts(() => segs(), g => segLabel(g) + (g.ad && g.kod ? ' – ' + g.ad : ''), 'Tüm kalıp'), w: '120px' }] : []),
    { key: 'bas', label: 'Başlangıç', type: 'date', w: '135px', rerender: true, onSet: r => { if (r.bit && r.bit < r.bas) r.bit = r.bas; } },
    { key: 'bit', label: 'Bitiş', type: 'date', w: '135px', rerender: true, onSet: r => { if (r.bit && r.bas && r.bit < r.bas) r.bas = r.bit; } },
    { key: 'gun', label: 'Gün', type: 'calc', calc: r => r.bas ? fmt(stepDays(r), 0) : '' },
    { key: 'personelId', label: 'Sorumlu', type: 'select', w: '120px', options: selOpts(() => P.personel) },
    { key: 'tezgahId', label: 'Tezgah', type: 'select', w: '120px', hide: r => r.tur !== 'cnc', options: selOpts(() => P.tezgahlar) },
    { key: 'durum', label: 'Durum', type: 'select', w: '130px', options: PLAN_DURUMLARI, rerender: true },
    { key: 'sonuc', label: 'KK sonucu', type: 'select', w: '150px', hide: r => r.tur !== 'kk', options: KK_SONUCLARI.map(x => ({ v: x, t: x || '—' })) },
    { key: 'not', label: 'Not' }
  ];
  const ed = rowEditor($('[data-ed]', el), {
    rows: m.plan, onChange: ch, addLabel: 'Plan adımı ekle',
    newRow: () => {
      const l = m.plan[m.plan.length - 1];
      const bas = l && l.bas ? addDays(stepEnd(l), 1) : today();
      return { id: uid(), tur: l?.tur || 'cnc', islemId: '', segmentId: '', asama: l?.asama || 'model', bas, bit: bas, personelId: '', tezgahId: '', durum: 'Planlandı', sonuc: '', not: '' };
    },
    fields
  });
  drawG();

  el.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'sort') { m.plan.sort((x, y) => (x.bas || '9999').localeCompare(y.bas || '9999')); ed.render(); ch(); }
    if (a === 'tpl') templateModal();
    if (a === 'shift') shiftModal();
  };

  function templateModal() {
    // üretim süresi: projedeki hedef adet / günlük kapasite
    const prt = part(m.parcaId), hedef = num(project(prt?.projeId)?.hedefler?.[prt?.id]);
    const prodDays = hedef ? Math.max(1, Math.ceil(hedef / partDailyCap(prt))) : 1;
    const prodNote = hedef ? `${fmt(hedef, 0)} adet hedef, ${fmt(partDailyCap(prt), 2)} adet/gün` : '';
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
      { k: 'uretim', ad: 'Parça üretimi', tur: 'uretim', gun: prodDays, on: true, asama: 'kalip', not: prodNote },
      { k: 'trim', ad: 'Trimleme', tur: 'trim', gun: 1, on: true, asama: 'kalip' },
      { k: 'pastar', ad: 'Parça astarlama', tur: 'pastar', gun: 1, on: true, asama: 'kalip' }
    ];
    const last = m.plan.filter(s => s.bas).reduce((x, s) => stepEnd(s) > x ? stepEnd(s) : x, '');
    const md = modal('Standart plan oluştur', `
      <div class="form-grid g2"><label>Başlangıç tarihi<input type="date" id="t-bas" value="${last ? addDays(last, 1) : today()}"></label>
      ${segs().length > 1 ? `<label class="chk" style="align-self:end"><input type="checkbox" id="t-par"> Bölümler aynı anda işlensin (farklı tezgahlar)</label>` : ''}</div>
      <table class="grid" style="margin-top:12px"><thead><tr><th></th><th>Adım</th><th class="r" style="width:90px">Süre (gün)</th></tr></thead><tbody>
      ${steps.map((s, i) => `<tr><td style="width:30px"><input type="checkbox" data-i="${i}" ${s.on ? 'checked' : ''}></td><td><span class="g-dot" style="background:${planTur(s.tur).c}"></span>${esc(s.ad)}${s.not ? ` <span class="muted">(${esc(s.not)})</span>` : ''}</td><td><input type="number" min="1" step="1" data-g="${i}" value="${s.gun}" style="text-align:right"></td></tr>`).join('')}
      </tbody></table>
      <p class="hint">Adımlar seçilen tarihten başlayarak art arda sıralanır ve mevcut planın sonuna eklenir. Eklendikten sonra tarihleri, sorumluları ve tezgahları tek tek düzenleyebilirsiniz.${segs().length ? ' CNC adımı her bölüm için ayrı oluşturulur.' : ''}</p>`, {
      saveLabel: 'Planı ekle',
      onSave: b => {
        let d = $('#t-bas', b).value || today();
        const par = $('#t-par', b)?.checked;
        let asama = 'model';
        const mk = (s, bas, gun, extra = {}) => {
          if (s.asama) asama = s.asama;
          const isl = s.tur === 'el' ? find(s.ad) : null;
          return { id: uid(), tur: s.tur, islemId: isl ? isl.id : '', ad: s.tur === 'el' && !isl ? s.ad : '', segmentId: '', asama: isModel ? asama : '', bas, bit: addDays(bas, gun - 1), personelId: '', tezgahId: '', durum: 'Planlandı', sonuc: '', not: s.not || '', ...extra };
        };
        steps.forEach((s, i) => {
          if (!$(`[data-i="${i}"]`, b).checked) return;
          const gun = Math.max(1, Math.round(num($(`[data-g="${i}"]`, b).value)) || 1);
          if (s.k === 'cnc' && segs().length) {
            let end = null;
            segs().forEach(g => {
              const bas = par || !end ? d : addDays(end, 1);
              const row = mk(s, bas, gun, { segmentId: g.id, tezgahId: g.tezgahId || '' });
              m.plan.push(row); end = !end || row.bit > end ? row.bit : end;
            });
            d = addDays(end, 1);
          } else {
            const row = mk(s, d, gun);
            m.plan.push(row); d = addDays(row.bit, 1);
          }
        });
        if (isModel) m.plan.forEach(x => { x.asama ||= 'model'; });
        saveMold(m).then(route); toast('Plan adımları eklendi', 'ok');
      }
    });
    return md;
  }

  function shiftModal() {
    modal('Planı kaydır', `
      <div class="form-grid g2"><label>Kaç gün?<input type="number" step="1" id="s-n" value="1"><small>Geri almak için eksi değer girin (ör. -2)</small></label>
      <label>Şu tarihten itibaren başlayanlar<input type="date" id="s-d" value="${today()}"><small>Boş bırakılırsa tüm adımlar</small></label></div>
      <p class="hint">Tamamlanmış adımlar kaydırılmaz.</p>`, {
      saveLabel: 'Kaydır',
      onSave: b => {
        const n = Math.round(num($('#s-n', b).value)), from = $('#s-d', b).value;
        if (!n) return;
        let c = 0;
        m.plan.forEach(s => { if (stepDone(s) || !s.bas || (from && s.bas < from)) return; s.bas = addDays(s.bas, n); if (s.bit) s.bit = addDays(s.bit, n); c++; });
        saveMold(m).then(route); toast(`${c} adım ${n > 0 ? n + ' gün ileri' : -n + ' gün geri'} alındı`, 'ok');
      }
    });
  }
  return { render: () => { ed.render(); drawG(); } };
}

(() => {
  const Pg = window.Pages || (window.Pages = {});

  Pg.plan = (el) => {
    const f = S.ui.planFiltre ||= { proje: '', gun: 31, bas: '', tamam: true, liste: 'hafta' };
    if (!f.bas) f.bas = addDays(today(), -3);
    el.innerHTML = pageHead('Üretim Planı', 'Kalıp işleme, yüzey işlemleri, bölüm birleştirme, kalite kontrol ve parça üretimi takvimi', `<button class="btn" onclick="window.print()">🖨 Yazdır</button>`) + `
      <div class="kpis" id="kpi"></div>
      <section class="card">
        <div class="filters">
          <label>Proje<select id="f-proje">${opts(S.projects, f.proje, { empty: 'Tüm projeler', label: projLabel })}</select></label>
          <label class="cur-f">Görünüm<select id="f-gun">${[[14, '2 hafta'], [31, '1 ay'], [62, '2 ay'], [92, '3 ay']].map(([v, t]) => `<option value="${v}" ${+f.gun === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          <div class="seg no-print"><button data-nav-d="-1" title="Geri">◀</button><button data-nav-d="0">Bugün</button><button data-nav-d="1" title="İleri">▶</button></div>
          <label class="chk"><input type="checkbox" id="f-tamam" ${f.tamam ? 'checked' : ''}> Tamamlananları göster</label>
          <span class="grow"></span><span class="muted" id="rng"></span>
        </div>
        <div id="gantt" style="margin-top:12px"></div>
      </section>
      <section class="card">
        <div class="card-head"><h2>İş listesi</h2>
          <div class="seg" id="f-liste">${[['gecik', 'Geciken'], ['hafta', 'Bu hafta + geciken'], ['ay', '30 gün'], ['acik', 'Tüm açık işler'], ['tum', 'Tümü']].map(([v, t]) => `<button data-l="${v}" class="${f.liste === v ? 'on' : ''}">${t}</button>`).join('')}</div>
        </div>
        <div id="liste"></div>
      </section>
      <section class="card"><div class="card-head"><h2>Kalıp durumu</h2><span class="hint">Sıradaki iş, kalite kontrol ve planlanan üretim başlangıcı</span></div><div id="kaliplar"></div></section>`;

    const molds = () => S.molds.filter(m => !f.proje || moldProjectId(m) === f.proje).sort((a, b) => (a.kod || '').localeCompare(b.kod || '', 'tr'));
    const allSteps = () => molds().flatMap(m => (m.plan || []).filter(s => s.bas).map(s => ({ s, m })));

    const drawKpi = () => {
      const st = allSteps(), t = today(), w = addDays(t, 7);
      const late = st.filter(x => stepLate(x.s)).length;
      const week = st.filter(x => !stepDone(x.s) && x.s.bas >= t && x.s.bas <= w).length;
      const qcWait = molds().filter(m => (m.plan || []).some(s => s.tur === 'kk' && !stepDone(s))).length;
      const prodSoon = st.filter(x => x.s.tur === 'uretim' && !stepDone(x.s) && x.s.bas <= addDays(t, 30)).length;
      const active = st.filter(x => x.s.durum === 'Devam ediyor').length;
      $('#kpi').innerHTML = `
        <div class="kpi ${late ? 'bad' : ''}"><span>Geciken iş</span><b>${late}</b><small>bitiş tarihi geçmiş</small></div>
        <div class="kpi"><span>Devam eden</span><b>${active}</b><small>şu an yapılan işler</small></div>
        <div class="kpi"><span>Önümüzdeki 7 gün</span><b>${week}</b><small>başlayacak iş</small></div>
        <div class="kpi"><span>KK bekleyen kalıp</span><b>${qcWait}</b><small>kalite kontrolü tamamlanmamış</small></div>
        <div class="kpi accent"><span>Üretime geçecek</span><b>${prodSoon}</b><small>30 gün içinde üretim başlangıcı</small></div>`;
    };

    const drawGantt = () => {
      const rows = [], shown = new Set();
      const addProd = p => {
        if (!p || shown.has(p.id)) return; shown.add(p.id);
        const r = prodRow(p); if (!r) return;
        if (!f.tamam) r.bars = r.bars.filter(b => !stepDone(b.s));
        if (r.bars.length) rows.push(r);
      };
      molds().forEach(m => {
        const steps = (m.plan || []).filter(s => s.bas && (f.tamam || !stepDone(s)));
        if (!steps.length) return;
        const segs = m.parcali ? (m.segmentler || []) : [];
        const segIds = new Set(segs.map(g => g.id));
        const pj = moldProjectId(m);
        const main = steps.filter(s => !segIds.has(s.segmentId));
        rows.push({ cls: 'g-mold', minH: 44, label: `<a href="#kalip/${m.id}"><b>${esc(m.kod || '—')}</b> ${esc(m.ad || '')}</a><div class="g-sub">${pj ? `<span class="proj-tag">${esc(projCode(pj))}</span> ` : ''}${esc(partLabel(part(m.parcaId)))}</div>`, bars: main.map(s => ({ s, m, link: '#kalip/' + m.id })) });
        segs.forEach(g => {
          const gs = steps.filter(s => s.segmentId === g.id);
          if (!gs.length) return;
          rows.push({ cls: 'g-seg', noSeg: true, label: `<span class="g-segl">↳ ${esc(segLabel(g))}${g.ad && g.kod ? ' – ' + esc(g.ad) : ''}</span> <span class="badge seg-${SEGMENT_DURUMLARI.indexOf(segStatus(m, g))}">${esc(segStatus(m, g))}</span>`, bars: gs.map(s => ({ s, m, link: '#kalip/' + m.id })) });
        });
        addProd(part(m.parcaId)); // parçanın üretim kayıtları kalıbının hemen altında
      });
      // planı olmayan kalıplarla / kalıpsız üretilen parçalar
      S.parts.filter(p => !f.proje || p.projeId === f.proje).sort((a, b) => (a.kod || '').localeCompare(b.kod || '', 'tr')).forEach(addProd);
      const days = +f.gun;
      $('#rng').textContent = `${trDate(f.bas)} – ${trDate(addDays(f.bas, days - 1))}`;
      $('#gantt').innerHTML = rows.length || S.molds.some(m => (m.plan || []).length) || S.prods.length ? ganttHtml(rows, f.bas, days)
        : `<div class="empty big">Henüz plan yok.<br>Bir kalıp kartını açıp <b>Üretim planı</b> bölümünden adım ekleyin ya da <b>Standart plan oluştur</b> ile hazır şablonu kullanın.</div>`;
    };

    const drawList = () => {
      const t = today(), w = addDays(t, 7), mo = addDays(t, 30);
      const flt = {
        gecik: x => stepLate(x.s),
        hafta: x => !stepDone(x.s) && (stepLate(x.s) || x.s.bas <= w),
        ay: x => !stepDone(x.s) && (stepLate(x.s) || x.s.bas <= mo),
        acik: x => !stepDone(x.s),
        tum: () => true
      }[f.liste];
      const list = allSteps().filter(flt).sort((a, b) => a.s.bas.localeCompare(b.s.bas) || stepEnd(a.s).localeCompare(stepEnd(b.s)));
      const P = S.params;
      $('#liste').innerHTML = list.length ? `<div class="tbl-wrap"><table class="grid"><thead><tr><th>Başlangıç</th><th>Bitiş</th><th class="r">Gün</th><th>Kalıp</th><th>Proje</th><th>İş</th><th>Sorumlu / tezgah</th><th style="width:140px">Durum</th><th style="width:150px">KK sonucu</th></tr></thead><tbody>
        ${list.map(({ s, m }, i) => { const pj = moldProjectId(m); return `<tr class="${stepLate(s) ? 'row-late' : ''} ${stepDone(s) ? 'row-done' : ''}" data-i="${i}">
          <td>${trDate(s.bas)}</td><td>${stepEnd(s) !== s.bas ? trDate(stepEnd(s)) : ''}${stepLate(s) ? ` <span class="badge late-b">${dayDiff(stepEnd(s), t)} gün gecikti</span>` : ''}</td><td class="r">${stepDays(s)}</td>
          <td><a href="#kalip/${m.id}"><b>${esc(m.kod || '—')}</b></a> ${esc(m.ad || '')}</td><td>${pj ? `<span class="proj-tag">${esc(projCode(pj))}</span>` : ''}</td>
          <td><span class="g-dot" style="background:${planTur(s.tur).c}"></span>${esc(stepName(m, s))}${s.not ? `<div class="muted" style="font-size:11.5px">${esc(s.not)}</div>` : ''}</td>
          <td>${esc([s.personelId && nameOf(P.personel, s.personelId), s.tezgahId && nameOf(P.tezgahlar, s.tezgahId)].filter(Boolean).join(' · ') || '—')}</td>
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
      $('#kaliplar').innerHTML = list.length ? `<div class="tbl-wrap"><table class="grid hover"><thead><tr><th>Kalıp</th><th>Proje</th><th>Parça</th><th>Durum</th><th>Sıradaki iş</th><th>Kalite kontrol</th><th>Üretim başlangıcı</th><th class="r">İlerleme</th></tr></thead><tbody>
        ${list.map(m => {
          const n = moldNextStep(m), pl = m.plan || [], done = pl.filter(stepDone).length;
          const u = sortSteps(pl.filter(s => s.tur === 'uretim' && s.bas))[0];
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
    $('#f-gun').onchange = e => { f.gun = +e.target.value; drawGantt(); };
    $('#f-tamam').onchange = e => { f.tamam = e.target.checked; drawGantt(); };
    $$('[data-nav-d]', el).forEach(b => b.onclick = () => {
      const d = +b.dataset.navD;
      f.bas = d ? addDays(f.bas, d * Math.max(7, Math.round(f.gun / 2))) : addDays(today(), -3);
      drawGantt();
    });
    $('#f-liste').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; f.liste = b.dataset.l; $$('#f-liste button').forEach(x => x.classList.toggle('on', x === b)); drawList(); };
    $('#kaliplar').onclick = e => { if (e.target.closest('a')) return; const tr = e.target.closest('tr[data-href]'); if (tr) location.hash = tr.dataset.href; };
    drawAll();
  };
})();
