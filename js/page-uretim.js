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
        <thead><tr><th>Tarih</th><th>Proje</th><th>Parça</th><th>Kalıp</th><th>Lot</th><th class="r">Adet</th><th class="r">Fire</th><th>Operatör</th><th class="r">Süre (sa)</th><th class="r">Hammadde</th><th class="r">İşçilik</th><th class="r">Toplam</th><th class="r">Birim</th></tr></thead>
        <tbody>${L.map(p => { const c = prodCost(p); return `<tr data-id="${p.id}"><td>${trDate(p.tarih)}</td><td>${prodProjectId(p) ? `<span class="proj-tag">${esc(projCode(prodProjectId(p)))}</span>` : ''}</td><td>${esc(partLabel(part(p.parcaId)))}</td><td>${esc(moldLabel(mold(p.kalipId)))}</td><td>${esc(p.lot || '')}</td><td class="r"><b>${fmt(p.adet, 0)}</b></td><td class="r ${num(p.fireAdet) ? 'neg' : ''}">${fmt(p.fireAdet, 0)}</td><td>${esc(nameOf(S.params.personel, p.personelId))}</td><td class="r">${fmt(p.sure, 1)}</td><td class="r">${money(c.malz)}</td><td class="r">${money(c.isc)}</td><td class="r">${money(c.top)}</td><td class="r">${num(p.adet) ? money(c.top / num(p.adet)) : '—'}</td></tr>`; }).join('')}</tbody>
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
    body.innerHTML = `<div class="form-grid g3">
        <label>Tarih<input type="date" data-f="tarih"></label>
        <label>Proje<select data-f="projeId">${opts(S.projects, null, { empty: '— proje seçilmedi —', label: projLabel })}</select></label>
        <label>Parça<select data-f="parcaId" id="p-sel"></select></label>
        <label>Kalıp<select data-f="kalipId" id="k-sel"></select></label>
        <label>Sağlam adet<input type="number" step="1" min="0" data-f="adet"></label>
        <label>Fire (hatalı) adet<input type="number" step="1" min="0" data-f="fireAdet"></label>
        <label>Fire nedeni<input data-f="fireNedeni" list="fire-nedenleri"></label>
        <label>Operatör<select data-f="personelId">${opts(P.personel)}</select></label>
        <label>Toplam işçilik süresi (saat)<input type="number" step="any" data-f="sure"></label>
        <label>Lot / iş emri no<input data-f="lot"></label>
      </div>
      <datalist id="fire-nedenleri">${['Hava kabarcığı', 'Kuru bölge', 'Jelkot hatası', 'Delaminasyon', 'Ölçü hatası', 'Kalıptan çıkarma hasarı', 'Kür problemi'].map(x => `<option>${x}</option>`).join('')}</datalist>
      <div class="card-head"><h3>Gerçekleşen hammadde kullanımı</h3><div class="actions"><button class="btn sm" id="plan-doldur">Plana göre doldur</button></div></div>
      <div id="ed-kul"></div>
      <div id="ozet" class="sum-box"></div>
      <label class="full">Not<textarea data-f="not" rows="2"></textarea></label>`;

    if (!r.projeId) r.projeId = part(r.parcaId)?.projeId || '';
    const fillParts = () => {
      const ps = S.parts.filter(p => !r.projeId || p.projeId === r.projeId || p.id === r.parcaId);
      $('#p-sel', body).innerHTML = opts(ps, r.parcaId, { label: partLabel, empty: r.projeId && !ps.length ? '— bu projede parça yok —' : '— seçiniz —' });
    };
    const fillMolds = () => {
      const ms = S.molds.filter(m => !r.parcaId || m.parcaId === r.parcaId || m.id === r.kalipId);
      $('#k-sel', body).innerHTML = opts(ms, r.kalipId, { label: moldLabel, empty: '— kalıp —' });
    };
    const fromPlan = () => {
      const p = part(r.parcaId); if (!p) return toast('Önce parça seçin', 'err');
      const n = num(r.adet) + num(r.fireAdet);
      r.kullanim.length = 0;
      Object.entries(partPlan(p).usage).forEach(([mid, q]) => r.kullanim.push({ id: uid(), malzemeId: mid, miktar: +(q * n).toFixed(3) }));
      if (r.sure === '' || r.sure == null || !existing) { if (num(p.sure)) { r.sure = +(num(p.sure) * n).toFixed(2); $('[data-f="sure"]', body).value = r.sure; } }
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
        if (!r.tarih) { toast('Tarih girin', 'err'); return false; }
        r.kullanim = r.kullanim.filter(x => x.malzemeId);
        const i = S.prods.findIndex(x => x.id === r.id);
        if (i >= 0) S.prods[i] = r; else S.prods.push(r);
        await saveProd(r); toast('Üretim kaydı kaydedildi', 'ok'); after && after();
      }
    });
    bindForm(body, r, k => {
      if (k === 'projeId') {
        if (r.parcaId && part(r.parcaId)?.projeId && part(r.parcaId).projeId !== r.projeId) { r.parcaId = ''; r.kalipId = ''; fillMolds(); }
        fillParts();
      }
      if (k === 'parcaId') {
        const pj = part(r.parcaId)?.projeId;
        if (!r.projeId && pj) { r.projeId = pj; $('[data-f="projeId"]', body).value = pj; }
        fillMolds(); if (!existing || !r.kullanim.length) fromPlan();
      }
      if (k === 'adet' || k === 'fireAdet') { if (!existing) fromPlan(); else ed.render(); }
      ozet();
    });
    fillParts(); fillMolds();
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
        if (!(await confirmBox('Bu üretim kaydı silinecek. Emin misiniz?'))) return;
        S.prods = S.prods.filter(x => x.id !== r.id); await DB.del('productions', r.id); m.close(); toast('Kayıt silindi'); after && after();
      };
      foot.prepend(del);
    }
  }
  window.prodForm = prodForm;
})();
