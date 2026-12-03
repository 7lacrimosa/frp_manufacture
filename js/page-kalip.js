/* ===== Kalıplar: liste, yöntem karşılaştırması ve detay (CNC işleme, el işçiliği, kalıp malzemesi) ===== */

/** Kalıp yöntemlerine göre karşılaştırma tablosu (MDF kalıp ↔ MDF model + FRP kalıp) */
function moldMethodCompare(molds, f) {
  const g = {};
  molds.forEach(m => {
    const c = moldCosts(m, f), u = moldUse(m.id), t = m.tip || 'mdf';
    const x = g[t] ||= { n: 0, cncSaat: 0, elSaat: 0, malMal: 0, cncMal: 0, elMal: 0, top: 0, baski: 0, omur: 0, omurN: 0, model: 0, kalip: 0 };
    x.n++; x.cncSaat += c.cncSaat; x.elSaat += c.elSaat; x.malMal += c.malMal; x.cncMal += c.cncMal; x.elMal += c.elMal; x.top += c.top; x.baski += u;
    if (num(m.omur)) { x.omur += num(m.omur); x.omurN++; }
    if (t === 'model-frp') { x.model += c.stage.model.top; x.kalip += c.stage.kalip.top; }
  });
  const rows = KALIP_TIPLERI.filter(t => g[t.v]).map(t => ({ t, x: g[t.v] }));
  if (!rows.length) return '<div class="empty">Karşılaştırılacak kalıp yok</div>';
  const avg = (x, k) => x[k] / x.n;
  return `<div class="tbl-wrap"><table class="grid"><thead><tr><th>Yöntem</th><th class="r">Kalıp</th><th class="r">Ort. CNC saat</th><th class="r">Ort. el işç. saat</th><th class="r">Ort. CNC</th><th class="r">Ort. el işçiliği</th><th class="r">Ort. malzeme</th><th class="r">Ort. kalıp maliyeti</th><th class="r">Ort. ömür (baskı)</th><th class="r">Baskı başına</th></tr></thead>
    <tbody>${rows.map(({ t, x }) => `<tr><td><span class="badge t-${t.v}" title="${esc(t.t)}">${esc(t.k)}</span>${t.v === 'model-frp' && x.n ? `<div class="muted" style="font-size:11.5px;margin-top:3px">model ${money(x.model / x.n)} + FRP kalıp ${money(x.kalip / x.n)}</div>` : ''}</td>
      <td class="r">${x.n}</td><td class="r">${fmt(avg(x, 'cncSaat'), 1)}</td><td class="r">${fmt(avg(x, 'elSaat'), 1)}</td><td class="r">${money(avg(x, 'cncMal'))}</td><td class="r">${money(avg(x, 'elMal'))}</td><td class="r">${money(avg(x, 'malMal'))}</td><td class="r"><b>${money(avg(x, 'top'))}</b></td>
      <td class="r">${x.omurN ? fmt(x.omur / x.omurN, 0) : '—'}</td><td class="r">${x.baski ? money(x.top / x.baski) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
}

(() => {
  const Pg = window.Pages || (window.Pages = {});

  Pg.kaliplar = (el) => {
    const f = S.ui.kalipFiltre ||= { proje: '', tip: '' };
    el.innerHTML = pageHead('Kalıplar', 'CNC işleme ve el işçiliği kayıtları, kalıp maliyeti ve kullanım sayısı', `<button class="btn primary" id="yeni">+ Yeni kalıp</button>`) + `
      <section class="card"><div class="card-head"><h2>Kalıp yöntemi karşılaştırması</h2><span class="hint">MDF'den doğrudan işlenen kalıp ile MDF model işlenip FRP kalıp alınmasının ortalama süre ve maliyetleri</span></div><div id="cmp"></div></section>
      <section class="card">
        <div class="filters">
          <label>Proje<select id="f-proje">${opts(S.projects, f.proje, { empty: 'Tüm projeler', label: projLabel })}</select></label>
          <label>Yöntem<select id="f-tip"><option value="">Tümü</option>${KALIP_TIPLERI.map(t => `<option value="${t.v}" ${f.tip === t.v ? 'selected' : ''}>${esc(t.t)}</option>`).join('')}</select></label>
        </div>
        <div id="tbl"></div>
      </section>`;
    const draw = () => {
      const list = S.molds.filter(m => (!f.proje || moldProjectId(m) === f.proje) && (!f.tip || (m.tip || 'mdf') === f.tip)).sort((a, b) => (a.kod || '').localeCompare(b.kod || '', 'tr'));
      $('#cmp').innerHTML = moldMethodCompare(S.molds.filter(m => !f.proje || moldProjectId(m) === f.proje));
      $('#tbl').innerHTML = list.length ? `<div class="tbl-wrap"><table class="grid hover">
      <thead><tr><th>Kod</th><th>Kalıp</th><th>Proje</th><th>Parça</th><th>Yöntem</th><th>Durum</th><th class="r">CNC saat</th><th class="r">El işç. saat</th><th class="r">Model</th><th class="r">Kalıp maliyeti</th><th class="r">Kullanım</th><th>Plan / KK</th></tr></thead>
      <tbody>${list.map(m => { const c = moldCosts(m); const u = moldUse(m.id); const om = num(m.omur); const pj = moldProjectId(m);
        return `<tr data-href="#kalip/${m.id}"><td><b>${esc(m.kod || '—')}</b></td><td>${esc(m.ad)}</td><td>${pj ? `<span class="proj-tag">${esc(projCode(pj))}</span>` : ''}</td><td>${esc(partLabel(part(m.parcaId)))}</td>
          <td><span class="badge t-${m.tip || 'mdf'}" title="${esc(kalipTipAd(m.tip))}">${esc(kalipTipAd(m.tip, 1))}</span>${m.parcali ? ` <span class="badge" title="Parçalı kalıp">${(m.segmentler || []).length} bölüm</span>` : ''}</td><td><span class="badge s-${KALIP_DURUMLARI.indexOf(m.durum)}">${esc(m.durum || '')}</span></td>
          <td class="r">${fmt(c.cncSaat, 1)}</td><td class="r">${fmt(c.elSaat, 1)}</td><td class="r muted">${m.tip === 'model-frp' ? money(c.stage.model.top) : ''}</td><td class="r"><b>${money(c.top)}</b></td>
          <td class="r">${fmt(u, 0)}${om ? ` / ${fmt(om, 0)} <div class="bar"><i style="width:${Math.min(100, u / om * 100)}%"></i></div>` : ''}</td>
          <td class="plan-cell">${(() => { const n = moldNextStep(m); return n ? `<div class="${stepLate(n) ? 'neg' : ''}">${esc(stepName(m, n))} · ${trDate(n.bas)}</div>` : ''; })()}${(m.plan || []).length ? qcBadge(m) : '<span class="muted">—</span>'}</td></tr>`; }).join('')}</tbody></table></div>`
        : '<div class="empty big">Kalıp yok.</div>';
    };
    $('#f-proje').onchange = e => { f.proje = e.target.value; draw(); };
    $('#f-tip').onchange = e => { f.tip = e.target.value; draw(); };
    $('#tbl').onclick = e => { const tr = e.target.closest('tr[data-href]'); if (tr) location.hash = tr.dataset.href; };
    $('#yeni').onclick = async () => { const m = newMold(); if (f.proje) m.projeId = f.proje; S.molds.push(m); await saveMold(m); location.hash = '#kalip/' + m.id; };
    draw();
  };

  Pg.kalip = (el, id) => {
    const m = mold(id);
    if (!m) { el.innerHTML = pageHead('Kalıp bulunamadı') + '<a href="#kaliplar">← Kalıplara dön</a>'; return; }
    m.cnc ||= []; m.el ||= []; m.malzeme ||= []; m.tip ||= 'mdf'; m.plan ||= []; m.segmentler ||= [];
    const P = S.params;
    const isModel = m.tip === 'model-frp';
    const save = debounce(() => saveMold(m), 250);
    const pOpts = (list, label = x => x.ad) => () => [{ v: '', t: '— seçiniz —' }, ...list().map(x => ({ v: x.id, t: label(x) }))];
    const moldMats = r => P.malzemeler.filter(x => x.tur === 'Kalıp malzemesi' || x.id === r.malzemeId);
    const asamaField = isModel ? [{ key: 'asama', label: 'Aşama', type: 'select', options: ASAMALAR, w: '110px' }] : [];
    const lastAsama = rows => rows[rows.length - 1]?.asama || 'model';

    el.innerHTML = `<a class="back" href="#kaliplar">← Kalıplar</a>` + pageHead(`<span id="h-ad">${esc(moldLabel(m))}</span>`, 'Kalıp kartı', `<button class="btn danger" id="sil">Sil</button>`) + `
    <div class="layout-2">
      <section class="card"><h2>Kalıp bilgileri</h2>
        <div class="form-grid g2">
          <label>Kalıp kodu<input data-f="kod"></label>
          <label>Kalıp adı<input data-f="ad"></label>
          <label>Parça<select data-f="parcaId">${opts(S.parts, null, { label: partLabel })}</select></label>
          <label>Proje<select data-f="projeId">${opts(S.projects, null, { empty: '— parçanın projesi —', label: projLabel })}</select></label>
          <label>Kalıp yapım yöntemi<select id="tip">${KALIP_TIPLERI.map(t => `<option value="${t.v}" ${m.tip === t.v ? 'selected' : ''}>${esc(t.t)}</option>`).join('')}</select></label>
          <label>Durum<select data-f="durum">${optsStr(KALIP_DURUMLARI)}</select></label>
          <label>Kalıp malzemesi / yapısı<input data-f="malzemeTanim" placeholder="ör. MDF 30 mm, epoksi kaplama"></label>
          <label>Başlangıç tarihi<input type="date" data-f="baslangic"></label>
          <label>Tahmini kalıp ömrü (baskı)<input type="number" step="any" data-f="omur"></label>
          <label class="chk" style="align-self:end;padding-bottom:8px"><input type="checkbox" data-f="parcali"> Parçalı kalıp <small>(bölümler ayrı işlenip birleştirilir)</small></label>
        </div>
        <label class="full">Notlar<textarea data-f="not" rows="2"></textarea></label>
        ${isModel ? '<p class="hint">Model → FRP kalıp yönteminde her kaydın <b>aşamasını</b> (Model / FRP kalıp) seçin; maliyetler iki aşama için ayrı gösterilir.</p>' : ''}
      </section>
      <section class="card"><h2>Özet</h2><div id="ozet"></div></section>
    </div>
    ${m.parcali ? `<section class="card"><div class="card-head"><h2>Kalıp bölümleri</h2><span class="hint">Her bölüm ayrı CNC'de işlenir, sonra birleştirilir. Durum boş bırakılırsa plan ve CNC kayıtlarından otomatik belirlenir.</span></div><div id="ed-seg"></div></section>` : ''}
    <section class="card"><div class="card-head"><h2>Üretim planı</h2><span class="hint">Kalıp işleme, zımpara / macun / astar, ${m.parcali ? 'bölüm birleştirme, ' : ''}kalite kontrol ve parça üretimi tarihleri</span></div><div id="plan"></div></section>
    <section class="card"><div class="card-head"><h2>CNC işleme</h2><span class="hint">Maliyet = süre × tezgah saat ücreti (Parametreler → CNC tezgahları)</span></div><div id="ed-cnc"></div></section>
    <section class="card"><div class="card-head"><h2>Kalıp el işçiliği</h2><span class="hint">Maliyet = süre × personel saat ücreti</span></div><div id="ed-el"></div></section>
    <section class="card"><div class="card-head"><h2>Kalıp malzeme kullanımı</h2><span class="hint">Yalnızca türü “Kalıp malzemesi” olan malzemeler listelenir — <a href="#parametreler">Parametreler → Hammaddeler</a></span></div><div id="ed-mal"></div></section>`;

    const ozet = () => {
      const c = moldCosts(m), u = moldUse(m.id), om = num(m.omur);
      const prs = S.prods.filter(x => x.kalipId === m.id);
      const st = a => { const s = c.stage[a]; return `<div><span>CNC (${fmt(s.cncSaat, 1)} sa)</span><b>${money(s.cncMal)}</b></div><div><span>El işçiliği (${fmt(s.elSaat, 1)} sa)</span><b>${money(s.elMal)}</b></div><div><span>Malzeme</span><b>${money(s.malMal)}</b></div><div><span><b>Toplam</b></span><b>${money(s.top)}</b></div>`; };
      $('#ozet').innerHTML = `<div class="stat-row">
        <div class="stat"><b>${fmt(c.cncSaat, 1)}</b><span>CNC saat</span></div>
        <div class="stat"><b>${fmt(c.elSaat, 1)}</b><span>El işçiliği saat</span></div>
        <div class="stat"><b>${fmt(u, 0)}</b><span>Toplam baskı</span></div>
        <div class="stat"><b>${om ? '%' + fmt(u / om * 100, 0) : '—'}</b><span>Ömür kullanımı</span></div></div>
        ${isModel ? `<div class="stage-grid"><div class="stage"><h4>1 · MDF model</h4>${st('model')}</div><div class="stage"><h4>2 · FRP kalıp</h4>${st('kalip')}</div></div>` : ''}
        <table class="grid"><tbody>
          <tr><td>CNC işleme maliyeti</td><td class="r">${money(c.cncMal)}</td></tr>
          <tr><td>El işçiliği maliyeti</td><td class="r">${money(c.elMal)}</td></tr>
          <tr><td>Kalıp malzeme maliyeti</td><td class="r">${money(c.malMal)}</td></tr>
          <tr class="tot"><td>Toplam kalıp maliyeti</td><td class="r">${money(c.top)}</td></tr>
          ${u ? `<tr><td>Baskı başına kalıp payı</td><td class="r">${money(c.top / u)}</td></tr>` : ''}
        </tbody></table>
        <p class="muted">${prs.length} üretim kaydında kullanıldı.</p>
        <h3>Plan</h3>${(() => {
          const n = moldNextStep(m), u = sortSteps(m.plan.filter(s => s.tur === 'uretim' && s.bas))[0], late = m.plan.filter(stepLate).length;
          const done = m.plan.filter(stepDone).length;
          return m.plan.length ? `<table class="grid"><tbody>
            <tr><td>İlerleme</td><td class="r">${done} / ${m.plan.length} adım</td></tr>
            <tr><td>Sıradaki iş</td><td class="r ${n && stepLate(n) ? 'neg' : ''}">${n ? esc(stepName(m, n)) + ' · ' + trDate(n.bas) : 'Tümü tamamlandı'}</td></tr>
            <tr><td>Kalite kontrol</td><td class="r">${qcBadge(m)}</td></tr>
            <tr><td>Parça üretimi başlangıcı</td><td class="r">${u ? trDate(u.bas) : '—'}</td></tr>
            ${late ? `<tr><td colspan="2" class="neg">${late} adımın bitiş tarihi geçti</td></tr>` : ''}
          </tbody></table>` : '<p class="muted">Plan oluşturulmadı.</p>';
        })()}`;
      $('#h-ad').textContent = moldLabel(m);
    };
    bindForm(el, m, async k => {
      if (k === 'parcali') { if (m.parcali && !m.segmentler.length) m.segmentler.push(...['B1', 'B2'].map(kod => ({ id: uid(), kod, ad: '', olcu: '', tezgahId: '', durum: '', not: '' }))); await saveMold(m); route(); return; }
      save(); ozet();
    }); // proje boşsa parçanın projesi kullanılır (moldProjectId)
    $('#tip').onchange = async e => {
      m.tip = e.target.value;
      if (m.tip === 'model-frp') [...m.cnc, ...m.el, ...m.malzeme].forEach(r => { r.asama ||= 'model'; });
      await saveMold(m); route();
    };
    const ch = () => { save(); ozet(); };

    rowEditor($('#ed-cnc'), {
      rows: m.cnc, onChange: ch, addLabel: 'CNC işlemi ekle',
      newRow: () => { const l = m.cnc[m.cnc.length - 1]; return { id: uid(), asama: lastAsama(m.cnc), tarih: today(), tezgahId: l?.tezgahId || P.tezgahlar[0]?.id || '', islemId: '', takim: '', sure: '', personelId: l?.personelId || '', not: '' }; },
      fields: [
        ...asamaField,
        ...(m.parcali ? [{ key: 'segmentId', label: 'Bölüm', type: 'select', options: () => [{ v: '', t: 'Tüm kalıp' }, ...m.segmentler.map(g => ({ v: g.id, t: segLabel(g) }))], w: '100px' }] : []),
        { key: 'tarih', label: 'Tarih', type: 'date', w: '140px' },
        { key: 'tezgahId', label: 'Tezgah', type: 'select', options: pOpts(() => P.tezgahlar) },
        { key: 'islemId', label: 'İşlem', type: 'select', options: pOpts(() => P.cncIslemleri) },
        { key: 'takim', label: 'Takım / strateji' },
        { key: 'sure', label: 'Süre (saat)', type: 'number', w: '90px' },
        { key: 'mal', label: 'Maliyet', type: 'calc', calc: r => money(cncCost(r)) },
        { key: 'personelId', label: 'Operatör', type: 'select', options: pOpts(() => P.personel) },
        { key: 'not', label: 'Not' }
      ]
    });
    rowEditor($('#ed-el'), {
      rows: m.el, onChange: ch, addLabel: 'El işçiliği ekle',
      newRow: () => { const l = m.el[m.el.length - 1]; return { id: uid(), asama: lastAsama(m.el), tarih: today(), personelId: l?.personelId || '', turId: '', sure: '', not: '' }; },
      fields: [
        ...asamaField,
        { key: 'tarih', label: 'Tarih', type: 'date', w: '140px' },
        { key: 'turId', label: 'İşlem türü', type: 'select', options: pOpts(() => P.elIscilikTurleri) },
        { key: 'personelId', label: 'Personel', type: 'select', options: pOpts(() => P.personel) },
        { key: 'sure', label: 'Süre (saat)', type: 'number', w: '90px' },
        { key: 'mal', label: 'Maliyet', type: 'calc', calc: r => money(elCost(r)) },
        { key: 'not', label: 'Not' }
      ]
    });
    rowEditor($('#ed-mal'), {
      rows: m.malzeme, onChange: ch, addLabel: 'Malzeme ekle',
      newRow: () => ({ id: uid(), asama: lastAsama(m.malzeme), tarih: today(), malzemeId: '', miktar: '' }),
      fields: [
        ...asamaField,
        { key: 'tarih', label: 'Tarih', type: 'date', w: '140px' },
        { key: 'malzemeId', label: 'Kalıp malzemesi', type: 'select', options: r => [{ v: '', t: '— seçiniz —' }, ...moldMats(r).map(x => ({ v: x.id, t: `${x.ad} (${x.birim})` }))], w: '32%' },
        { key: 'miktar', label: 'Miktar', type: 'number' },
        { key: 'birim', label: 'Birim fiyat', type: 'calc', calc: r => { const x = mat(r.malzemeId); return x ? priceTxt(x.fiyat, x.pb) + '/' + esc(x.birim) : ''; } },
        { key: 'mal', label: 'Maliyet', type: 'calc', calc: r => money(matRowCost(r)) }
      ]
    });
    let segEd = null;
    const plan = planSection($('#plan'), m, () => { ch(); segEd && segEd.refreshAll(); });
    if (m.parcali) {
      const segDates = g => { const st = sortSteps(m.plan.filter(s => s.segmentId === g.id && s.tur === 'cnc' && s.bas)); return st.length ? `${trDate(st[0].bas)} – ${trDate(stepEnd(st[st.length - 1]))}` : '—'; };
      segEd = rowEditor($('#ed-seg'), {
        rows: m.segmentler, addLabel: 'Bölüm ekle', reorder: true,
        onChange: () => { ch(); plan.render(); },
        newRow: () => ({ id: uid(), kod: 'B' + (m.segmentler.length + 1), ad: '', olcu: '', tezgahId: '', durum: '', not: '' }),
        fields: [
          { key: 'kod', label: 'Kod', w: '80px' },
          { key: 'ad', label: 'Bölüm adı / konumu', ph: 'ör. sol yan' },
          { key: 'olcu', label: 'Ölçü / blok', ph: 'ör. 1200×800×300 mm' },
          { key: 'tezgahId', label: 'Tezgah', type: 'select', options: pOpts(() => P.tezgahlar) },
          { key: 'cnc', label: 'Planlanan CNC', type: 'calc', calc: segDates },
          { key: 'saat', label: 'Gerç. CNC saat', type: 'calc', calc: g => fmt(m.cnc.filter(r => r.segmentId === g.id).reduce((t, r) => t + num(r.sure), 0), 1) },
          { key: 'durum', label: 'Durum', type: 'select', w: '170px', options: g => [{ v: '', t: 'Otomatik: ' + segStatus(m, { ...g, durum: '' }) }, ...SEGMENT_DURUMLARI.map(x => ({ v: x, t: x }))] },
          { key: 'not', label: 'Not' }
        ]
      });
    }
    ozet();

    $('#sil').onclick = async () => {
      if (!(await confirmBox(`"${moldLabel(m)}" kalıbı ve tüm CNC/el işçiliği kayıtları silinecek. Emin misiniz?`))) return;
      S.molds = S.molds.filter(x => x.id !== m.id); await DB.del('molds', m.id); toast('Kalıp silindi'); location.hash = '#kaliplar';
    };
  };
})();
