/* ===== Üretim kayıtları ===== */
(() => {
  const Pg = window.Pages || (window.Pages = {});

  Pg.uretim = (el) => {
    const f = S.ui.uretimFiltre ||= { bas: '', bit: '', parca: '', proje: '' };
    el.innerHTML = pageHead('Üretim Kayıtları', 'Üretilen parça adetleri, fire ve gerçekleşen hammadde kullanımı', `<button class="btn primary" id="yeni">+ Yeni üretim kaydı</button>`) + `
      <section class="card">
        <div class="filters">
          <label>Başlangıç<input type="date" id="f-bas" value="${f.bas}"></label>
          <label>Bitiş<input type="date" id="f-bit" value="${f.bit}"></label>
          <label>Proje<select id="f-proje">${opts(S.projects, f.proje, { empty: 'Tümü', label: projLabel })}</select></label>
          <label>Parça<select id="f-parca">${opts(S.parts, f.parca, { empty: 'Tümü', label: partLabel })}</select></label>
          <span class="grow"></span>
          <button class="btn sm" id="csv">⬇ CSV</button>
        </div>
        <div id="tbl"></div>
      </section>`;
    const list = () => S.prods.filter(p => inRange(p.tarih, f) && (!f.parca || p.parcaId === f.parca) && (!f.proje || prodProjectId(p) === f.proje)).sort((a, b) => b.tarih.localeCompare(a.tarih));
    const draw = () => {
      const L = list();
      const t = L.reduce((s, p) => { const c = prodCost(p); s.a += num(p.adet); s.f += num(p.fireAdet); s.m += c.malz; s.i += c.isc; return s; }, { a: 0, f: 0, m: 0, i: 0 });
      $('#tbl').innerHTML = L.length ? `<div class="tbl-wrap"><table class="grid hover">
        <thead><tr><th>Tarih</th><th>Proje</th><th>Parça</th><th>Kalıp</th><th>Lot</th><th class="r">Adet</th><th class="r">Fire</th><th>Operatör (döküm)</th><th class="r">Süre (sa)</th><th class="r">Hammadde</th><th class="r">İşçilik</th><th class="r">Toplam</th><th class="r">Birim</th></tr></thead>
        <tbody>${L.map(p => { const c = prodCost(p); return `<tr data-id="${p.id}"><td>${trDate(p.tarih)}</td><td>${prodProjectId(p) ? `<span class="proj-tag">${esc(projCode(prodProjectId(p)))}</span>` : ''}</td><td>${esc(partLabel(part(p.parcaId)))}${isAssembly(part(p.parcaId)) ? ' <span class="badge mnt-b">montaj</span>' : ''}${p.montajKayitId ? (m => `<div class="mnt-child">↳ montaj: ${esc(m ? (part(m.parcaId)?.kod || '') + ' · ' + trDate(m.tarih) : '(silinmiş)')}</div>`)(byId(S.prods, p.montajKayitId)) : ''}</td><td>${isAssembly(part(p.parcaId)) ? '<span class="muted">—</span>' : esc(moldLabel(mold(p.kalipId)))}</td><td>${esc(p.lot || '')}</td><td class="r"><b>${fmt(p.adet, 0)}</b></td><td class="r ${num(p.fireAdet) ? 'neg' : ''}">${fmt(p.fireAdet, 0)}</td><td>${esc(nameOf(S.params.personel, p.personelId))}</td><td class="r">${fmt(p.sure, 1)}</td><td class="r">${money(c.malz)}</td><td class="r">${money(c.isc)}</td><td class="r">${money(c.top)}</td><td class="r">${num(p.adet) ? money(c.top / num(p.adet)) : '—'}</td></tr>`; }).join('')}</tbody>
        <tfoot><tr><td colspan="5">${L.length} kayıt</td><td class="r">${fmt(t.a, 0)}</td><td class="r">${fmt(t.f, 0)}</td><td colspan="2"></td><td class="r">${money(t.m)}</td><td class="r">${money(t.i)}</td><td class="r">${money(t.m + t.i)}</td><td class="r">${t.a ? money((t.m + t.i) / t.a) : '—'}</td></tr></tfoot>
        </table></div><p class="hint">Düzenlemek için satıra tıklayın.</p>` : '<div class="empty big">Kayıt yok.</div>';
    };
    const upd = () => { f.bas = $('#f-bas').value; f.bit = $('#f-bit').value; f.parca = $('#f-parca').value; f.proje = $('#f-proje').value; draw(); };
    ['#f-bas', '#f-bit', '#f-parca', '#f-proje'].forEach(s => $(s).onchange = upd);
    $('#tbl').onclick = e => { const tr = e.target.closest('tr[data-id]'); if (tr) prodForm(byId(S.prods, tr.dataset.id), draw); };
    $('#yeni').onclick = () => prodForm(null, draw);
    $('#csv').onclick = () => {
      const rows = list().map(p => { const c = prodCost(p); return [p.tarih, projCode(prodProjectId(p)), project(prodProjectId(p))?.ad || '', partLabel(part(p.parcaId)), moldLabel(mold(p.kalipId)), p.lot || '', num(p.adet), num(p.fireAdet), p.fireNedeni || '', nameOf(S.params.personel, p.personelId, ''), num(p.sure), +conv(c.malz).toFixed(2), +conv(c.isc).toFixed(2), +conv(c.top).toFixed(2), p.not || '']; });
      download(`uretim_${today()}.csv`, toCSV(['Tarih', 'Proje kodu', 'Proje', 'Parça', 'Kalıp', 'Lot', 'Adet', 'Fire', 'Fire nedeni', 'Operatör', 'Süre (sa)', 'Hammadde (' + dispCode() + ')', 'İşçilik (' + dispCode() + ')', 'Toplam (' + dispCode() + ')', 'Not'], rows), 'text/csv');
    };
    draw();
  };

  /** Üretim kaydı formu (yeni / düzenle) */
  function prodForm(existing, after) {
    const P = S.params;
    const last = [...S.prods].sort((a, b) => b.tarih.localeCompare(a.tarih))[0];
    const r = existing ? clone(existing) : { id: uid(), tarih: today(), projeId: last?.projeId || '', parcaId: last?.parcaId || '', kalipId: last?.kalipId || '', adet: 1, fireAdet: 0, personelId: last?.personelId || '', sure: '', lot: '', fireNedeni: '', not: '', kullanim: [] };
    const body = document.createElement('div');
    const parent = r.montajKayitId ? byId(S.prods, r.montajKayitId) : null;
    body.innerHTML = `${parent ? `<div class="info-box" style="margin-bottom:12px"><span>Bu kayıt <b>${esc(partLabel(part(parent.parcaId)))}</b> montajının (${trDate(parent.tarih)} · ${fmt(parent.adet, 0)} adet) bileşen kaydıdır. Adet ve tarih montaj kaydı kaydedildiğinde güncellenir; fire, operatör, hammadde ve işler burada düzenlenebilir.</span></div>` : ''}<div class="form-grid g3">
        <label>Parça<select data-f="parcaId" id="p-sel"></select></label>
        <div class="info-box" id="pk-info"></div>
        <label>Başlangıç tarihi<input type="date" data-f="tarih"><small>Planda dökümün başlayacağı gün</small></label>
        <label>Sağlam adet<input type="number" step="1" min="0" data-f="adet"></label>
        <label>Fire (hatalı) adet<input type="number" step="1" min="0" data-f="fireAdet"></label>
        <label>Fire nedeni<input data-f="fireNedeni" list="fire-nedenleri"></label>
        <label>Toplam işçilik süresi (saat)<input type="number" step="any" data-f="sure"></label>
        <label>Lot / iş emri no<input data-f="lot"></label>
      </div>
      <div class="card-head" style="margin-top:14px"><h3>İşler ve personel</h3><span class="hint">Her iş, atanan personelin çalışma günlerine göre planlanır; farklı kişilere atanan işler paralel yürür. Standart işler Parametreler → İşlem listeleri'nden düzenlenir.</span></div>
      <div id="isler"></div>
      <div id="bilesen"></div>
      <datalist id="fire-nedenleri">${['Hava kabarcığı', 'Kuru bölge', 'Jelkot hatası', 'Delaminasyon', 'Ölçü hatası', 'Kalıptan çıkarma hasarı', 'Kür problemi'].map(x => `<option>${x}</option>`).join('')}</datalist>
      <div class="card-head"><h3>Gerçekleşen hammadde kullanımı</h3><div class="actions"><button class="btn sm" id="plan-doldur">Plana göre doldur</button></div></div>
      <div id="ed-kul"></div>
      <div id="ozet" class="sum-box"></div>
      <label class="full">Not<textarea data-f="not" rows="2"></textarea></label>`;

    // işler: standart işler + parçanın ek adımları; kayıtta kapatılanlar kapalı gelir
    let tasks = [];
    const buildTasks = () => {
      const prev = tasks;
      tasks = taskDefs(part(r.parcaId)).map(is => {
        const x = r.isler ? r.isler.find(y => y.isId === is.id) : null, o = prev.find(t => t.is.id === is.id);
        const on = o ? o.on : r.isler ? (x ? !x.kapali : !!is.ek) : true;
        return { is, on: is.k === 'dokum' || on, personelId: is.k === 'dokum' ? (r.personelId || is.personelId || '') : o ? o.personelId : (x ? x.personelId : is.personelId || '') };
      });
    };
    buildTasks();
    const fillParts = () => {
      const ps = [...S.parts].sort((a, b) => (projCode(a.projeId) + a.kod).localeCompare(projCode(b.projeId) + b.kod, 'tr'));
      $('#p-sel', body).innerHTML = opts(ps, r.parcaId, { label: p => [p.projeId ? projCode(p.projeId) + ' ·' : '', partLabel(p), isAssembly(p) ? '[montaj]' : ''].filter(Boolean).join(' ') });
      $('#p-sel', body).disabled = !!parent;
    };
    /** Parça seçilince proje ve kalıp parçadan gelir; parçanın birden çok kalıbı varsa kalıp seçilir */
    const fillMolds = () => {
      const p = part(r.parcaId);
      r.projeId = p?.projeId || '';
      if (isAssembly(p)) {
        r.kalipId = ''; delete r.kalipSayisi;
        $('#pk-info', body).innerHTML = `<div><span>Proje</span><b>${r.projeId ? esc(projLabel(project(r.projeId))) : '—'}</b></div><div><span>Montaj</span><b>${partComps(p).map(b => esc(part(b.parcaId).kod || part(b.parcaId).ad) + (compQty(b) > 1 ? ' ×' + compQty(b) : '')).join(' + ') || '<span class="muted">bileşen tanımlanmamış</span>'}</b></div>`;
        return;
      }
      const ms = S.molds.filter(m => m.parcaId === r.parcaId);
      if (!ms.some(m => m.id === r.kalipId)) { r.kalipId = ms[0]?.id || ''; r.kalipSayisi = moldCopies(mold(r.kalipId)); }
      const copies = moldCopies(mold(r.kalipId));
      if (recMolds(r) > copies) r.kalipSayisi = copies;
      $('#pk-info', body).innerHTML = p ? `<div><span>Proje</span><b>${r.projeId ? esc(projLabel(project(r.projeId))) : '—'}</b></div>
        <div><span>Kalıp</span>${ms.length > 1 ? `<select id="k-sel">${opts(ms, r.kalipId, { label: moldLabel, empty: null })}</select>` : `<b>${ms.length ? esc(moldLabel(ms[0])) : '<span class="muted">parçaya bağlı kalıp yok</span>'}</b>`}</div>
        ${copies > 1 ? `<div><span>Kullanılan</span><select id="ks-sel" style="width:auto">${Array.from({ length: copies }, (_, i) => `<option value="${i + 1}" ${recMolds(r) === i + 1 ? 'selected' : ''}>${i + 1} kalıp</option>`).join('')}</select><small class="muted">${copies} FRP kalıp var</small></div>` : ''}`
        : '<span class="muted">Parça seçildiğinde proje ve kalıp otomatik gelir.</span>';
      const k = $('#k-sel', body); if (k) k.onchange = () => { r.kalipId = k.value; r.kalipSayisi = moldCopies(mold(r.kalipId)); fillMolds(); drawTasks(); };
      const ks = $('#ks-sel', body); if (ks) ks.onchange = () => { r.kalipSayisi = +ks.value; drawTasks(); };
    };
    /** Montaj önizlemesi: bileşen kayıtları geçici olarak eklenip plan hesaplanır */
    const previewAssembly = () => {
      const keep = S.prods;
      const tmp = { ...r, isler: tasks.map(t => ({ isId: t.is.id, personelId: t.personelId, ...(t.on ? {} : { kapali: true }) })) };
      const ch = assemblyChildren(tmp);
      try {
        S.prods = [...keep.filter(x => x.id !== r.id && x.montajKayitId !== r.id), tmp, ...ch.save];
        const memo = {};
        const res = prodSchedule(r.parcaId, memo).find(x => x.r.id === r.id);
        return { res, ch: ch.save.map(c => ({ c, x: prodSchedule(c.parcaId, memo).find(y => y.r.id === c.id) })), del: ch.del };
      } finally { S.prods = keep; }
    };
    const drawTasks = () => {
      const p = part(r.parcaId), cap = recCap(r), qty = num(r.adet) + num(r.fireAdet), n = Math.max(1, Math.ceil(qty / cap));
      const mnt = isAssembly(p), pv = mnt && r.tarih && qty ? previewAssembly() : null;
      const dokumPid = tasks.find(t => t.is.k === 'dokum')?.personelId || '';
      let days = [];
      if (r.tarih && qty) { let x = nextWorkday(r.tarih, dokumPid); for (let i = 0; i < n; i++) { days.push(x); x = nextWorkday(addDays(x, 1), dokumPid); } }
      const tdays = t => mnt ? (pv?.res?.tasks.find(x => x.isId === t.is.id)?.days || []) : [...new Set(days.map(d => taskDay(d, num(t.is.gecikme), t.personelId)))].sort();
      $('#isler', body).innerHTML = `<table class="grid"><thead><tr><th style="width:30px"></th><th>İş</th><th>Zamanlama</th><th style="width:220px">Personel</th><th>Planlanan günler</th></tr></thead><tbody>
        ${tasks.map((t, i) => { const td = t.on ? tdays(t) : []; return `<tr class="${t.on ? '' : 'row-done'}"><td><input type="checkbox" data-on="${i}" ${t.on ? 'checked' : ''} ${t.is.k === 'dokum' ? 'disabled title="Döküm her kayıtta vardır"' : ''}></td>
          <td><span class="g-dot" style="background:${t.is.renk || '#0f6e4a'}"></span>${esc(t.is.ad || 'Ek adım')}${t.is.k === 'dokum' ? ' <span class="badge">operatör</span>' : ''}${t.is.birlesim ? ' <span class="badge mnt-b">birleştirme</span>' : t.is.ek && !mnt ? ' <span class="badge">parçaya özel</span>' : ''}${t.is.detay ? `<div class="muted small">${esc(t.is.detay)}</div>` : ''}</td>
          <td class="muted">${mnt ? (num(t.is.gecikme) ? `bileşenler hazır olduktan ${fmt(t.is.gecikme, 0)} iş günü sonra` : 'bileşenler hazır olunca') : num(t.is.gecikme) ? `dökümden ${fmt(t.is.gecikme, 0)} iş günü sonra` : 'döküm günü'}</td>
          <td><select data-p="${i}" ${t.on ? '' : 'disabled'}>${opts(P.personel, t.personelId, { empty: '— atanmadı —' })}</select></td>
          <td>${td.length ? `${trDate(td[0])}${td.length > 1 ? ' – ' + trDate(td[td.length - 1]) : ''} <span class="muted">(${td.length} gün)</span>` : '<span class="muted">—</span>'}</td></tr>`; }).join('')}
        </tbody></table>
        ${!tasks.length ? `<p class="muted">${mnt ? 'Montaj adımı tanımlanmamış — parça kartındaki "Montaj adımları"ndan birleştirme ekleyin.' : 'İş yok.'}</p>` : ''}
        ${mnt ? '' : `<p class="hint">${qty ? `${fmt(qty, 0)} adet ÷ ${recMolds(r) > 1 ? `(${recMolds(r)} kalıp × ${fmt(partDailyCap(p), 2)})` : fmt(cap, 2)} adet/gün = <b>${n} döküm günü</b>. ` : ''}Aynı parçanın önceki kaydı bitmeden bu kaydın dökümü başlamaz; plandaki kesin tarihler <a href="#plan">Üretim Planı</a>'nda görünür. Tatil ve izinler <a href="#takvim">Çalışma Takvimi</a>'nden ayarlanır.</p>`}`;
      drawComps(p, pv);
    };
    /** Montaj kaydının bileşen üretimleri */
    const drawComps = (p, pv) => {
      const box = $('#bilesen', body);
      if (!isAssembly(p)) { box.innerHTML = ''; return; }
      const qty = num(r.adet) + num(r.fireAdet);
      const rows = pv ? pv.ch : partComps(p).map(b => ({ c: { parcaId: b.parcaId, adet: qty * compQty(b), kalipId: S.molds.find(m => m.parcaId === b.parcaId)?.id }, x: null }));
      box.innerHTML = `<div class="card-head" style="margin-top:14px"><h3>Bileşen üretimleri</h3><span class="hint">Kaydedince her bileşen için üretim kaydı otomatik ${S.prods.some(x => x.montajKayitId === r.id) ? 'güncellenir' : 'oluşturulur'}. Bileşen kayıtları Üretim Kayıtları listesinde “↳ montaj” etiketiyle görünür; fire, operatör ve hammadde oradan düzenlenir.</span></div>
        ${rows.length ? `<table class="grid"><thead><tr><th>Bileşen</th><th class="r">Montaj başına</th><th class="r">Üretilecek</th><th>Kalıp</th><th>Döküm</th><th>Tüm işler biter</th></tr></thead><tbody>
        ${rows.map(({ c, x }) => { const b = partComps(p).find(y => y.parcaId === c.parcaId); const end = x ? x.ready.reduce((m, y) => y.d > m ? y.d : m, '') : '';
          return `<tr><td>${esc(partLabel(part(c.parcaId)))}</td><td class="r">${fmt(compQty(b), 0)}</td><td class="r"><b>${fmt(c.adet, 0)}</b></td><td>${c.kalipId ? esc(moldLabel(mold(c.kalipId))) + (recMolds(c) > 1 ? ` <span class="muted">(${recMolds(c)} kalıp)</span>` : '') : '<span class="neg">kalıp yok</span>'}</td><td>${x ? `${trDate(x.bas)}${x.bit !== x.bas ? ' – ' + trDate(x.bit) : ''} <span class="muted">(${x.n} gün)</span>` : '—'}</td><td>${end ? trDate(end) : '—'}</td></tr>`; }).join('')}
        </tbody></table>` : '<div class="warn">Bu montaj parçasının bileşeni yok. Parça kartında “Montaj bileşenleri”ni doldurun.</div>'}
        ${pv && pv.del.length ? `<div class="warn">Montajdan çıkarılmış bileşenlerin kayıtları silinecek: ${pv.del.map(c => esc(partLabel(part(c.parcaId)))).join(', ')}</div>` : ''}
        ${pv?.res ? `<p class="hint">Montaj: ${trDate(pv.res.bas)} – ${trDate(pv.res.bit)}. Her montaj, bileşenleri döküm, trimleme ve kendi ek adımlarını tamamladıktan sonraki iş günü yapılabilir; aynı parçanın önceki kayıtları önce üretilir.</p>` : ''}`;
    };
    $('#isler', body).onchange = e => {
      const i = e.target.dataset.on ?? e.target.dataset.p; if (i === undefined) return;
      const t = tasks[+i];
      if (e.target.dataset.on !== undefined) t.on = e.target.checked; else t.personelId = e.target.value;
      if (t.is.k === 'dokum') r.personelId = t.personelId;
      drawTasks(); ozet();
    };
    const fromPlan = () => {
      const p = part(r.parcaId); if (!p) return toast('Önce parça seçin', 'err');
      const n = num(r.adet) + num(r.fireAdet);
      r.kullanim.length = 0;
      r.kullanim.push(...planUsage(p, n));
      const sa = planHours(p, n); // laminasyon + ek adımlar (montajda yalnızca montaj adımları)
      if (r.sure === '' || r.sure == null || !existing) { if (sa) { r.sure = sa; $('[data-f="sure"]', body).value = r.sure; } }
      ed.render(); ozet();
    };
    const ozet = () => {
      const c = prodCost(r), p = part(r.parcaId), n = num(r.adet) + num(r.fireAdet);
      const planC = p ? partPlan(p).cost * n : 0;
      $('#ozet', body).innerHTML = `<div><span>Hammadde</span><b>${money(c.malz)}</b></div><div><span>İşçilik</span><b>${money(c.isc)}</b></div><div><span>Toplam</span><b>${money(c.top)}</b></div><div><span>Sağlam adet başına</span><b>${num(r.adet) ? money(c.top / num(r.adet)) : '—'}</b></div>${planC ? `<div><span>Planlanan hammadde</span><b>${money(planC)}</b> <small class="${c.malz > planC * 1.05 ? 'neg' : 'pos'}">${c.malz ? (d => (Math.abs(d) < 0.05 ? '±0' : (d > 0 ? '+' : '') + fmt(d, 1)) + '%')((c.malz / planC - 1) * 100) : ''}</small></div>` : ''}`;
    };

    const m = modal(existing ? 'Üretim kaydını düzenle' : 'Yeni üretim kaydı', body, {
      wide: true,
      onSave: async () => {
        if (!r.parcaId) { toast('Parça seçin', 'err'); return false; }
        r.isler = tasks.map(t => ({ isId: t.is.id, personelId: t.personelId, ...(t.on ? {} : { kapali: true }) }));
        r.personelId = tasks.find(t => t.is.k === 'dokum')?.personelId ?? r.personelId;
        if (!r.tarih) { toast('Tarih girin', 'err'); return false; }
        r.kullanim = r.kullanim.filter(x => x.malzemeId);
        if (parent) r.oto = false; // elle düzenlenen bileşen kaydı artık plana göre yenilenmez
        const put = async x => { const i = S.prods.findIndex(y => y.id === x.id); if (i >= 0) S.prods[i] = x; else S.prods.push(x); await saveProd(x); };
        await put(r);
        let msg = 'Üretim kaydı kaydedildi';
        if (isAssembly(part(r.parcaId))) {
          const ch = assemblyChildren(r);
          for (const c of ch.save) await put(c);
          for (const c of ch.del) { S.prods = S.prods.filter(x => x.id !== c.id); await DB.del('productions', c.id); }
          if (ch.save.length) msg = `Montaj kaydı ve ${ch.save.length} bileşen kaydı kaydedildi`;
        } else {
          // montajdan normal parçaya çevrilen kayıtların bileşenleri silinir
          for (const c of S.prods.filter(x => x.montajKayitId === r.id)) { S.prods = S.prods.filter(x => x.id !== c.id); await DB.del('productions', c.id); }
        }
        toast(msg, 'ok'); after && after();
      }
    });
    bindForm(body, r, k => {
      if (k === 'parcaId') { buildTasks(); fillMolds(); if (!existing || !r.kullanim.length) fromPlan(); }
      if (k === 'adet' || k === 'fireAdet') { if (!existing) fromPlan(); else ed.render(); }
      if (['parcaId', 'adet', 'fireAdet', 'tarih'].includes(k)) drawTasks();
      ozet();
    });
    fillParts(); fillMolds(); drawTasks();
    const ed = rowEditor($('#ed-kul', body), {
      rows: r.kullanim, addLabel: 'Malzeme ekle', onChange: ozet,
      newRow: () => ({ id: uid(), malzemeId: '', miktar: '' }),
      fields: [
        { key: 'malzemeId', label: 'Malzeme', type: 'select', options: row => [{ v: '', t: '— seçiniz —' }, ...P.malzemeler.filter(x => x.tur !== 'Kalıp malzemesi' || x.id === row.malzemeId).map(x => ({ v: x.id, t: x.ad }))], w: '40%' },
        { key: 'miktar', label: 'Miktar', type: 'number' },
        { key: 'birim', label: 'Birim', type: 'calc', calc: x => esc(mat(x.malzemeId)?.birim || '') },
        { key: 'plan', label: 'Plan', type: 'calc', calc: x => { const p = part(r.parcaId); const q = p ? (partPlan(p).usage[x.malzemeId] || 0) * (num(r.adet) + num(r.fireAdet)) : 0; return q ? fmt(q, 3) : '—'; } },
        { key: 'mal', label: 'Maliyet', type: 'calc', calc: x => money(num(x.miktar) * matPrice(x.malzemeId)) }
      ]
    });
    $('#plan-doldur', body).onclick = fromPlan;
    if (!existing && r.parcaId) fromPlan();
    ozet();

    if (existing) {
      const foot = m.el.closest('.modal').querySelector('.modal-foot');
      const del = document.createElement('button'); del.className = 'btn danger left'; del.textContent = 'Kaydı sil';
      del.onclick = async () => {
        const kids = S.prods.filter(x => x.montajKayitId === r.id);
        if (!(await confirmBox(kids.length ? `Bu montaj kaydı ve bağlı ${kids.length} bileşen üretim kaydı silinecek. Emin misiniz?` : 'Bu üretim kaydı silinecek. Emin misiniz?'))) return;
        for (const x of [r, ...kids]) { S.prods = S.prods.filter(y => y.id !== x.id); await DB.del('productions', x.id); } m.close(); toast('Kayıt silindi'); after && after();
      };
      foot.prepend(del);
    }
  }
  window.prodForm = prodForm;
})();
