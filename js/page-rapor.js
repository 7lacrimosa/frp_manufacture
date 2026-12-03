/* ===== Raporlar ===== */
(() => {
  const Pg = window.Pages || (window.Pages = {});

  const ranges = () => {
    const d = new Date(), y = d.getFullYear(), mo = d.getMonth();
    return {
      'Bu ay': [localDate(new Date(y, mo, 1)), today()],
      'Geçen ay': [localDate(new Date(y, mo - 1, 1)), localDate(new Date(y, mo, 0))],
      'Son 90 gün': [localDate(new Date(Date.now() - 89 * 864e5)), today()],
      'Bu yıl': [localDate(new Date(y, 0, 1)), today()],
      'Tümü': ['', '']
    };
  };
  const projSort = (a, b) => (projCode(a) || '￿').localeCompare(projCode(b) || '￿', 'tr');
  const emptyAgg = () => ({ adet: 0, fire: 0, malz: 0, isc: 0, kalip: 0, kayit: 0 });

  Pg.rapor = (el) => {
    const f = S.ui.raporFiltre ||= { bas: ranges()['Son 90 gün'][0], bit: today(), parca: '', proje: '' };
    el.innerHTML = pageHead('Üretim Raporu', S.params.genel.firma ? esc(S.params.genel.firma) : 'Üretim, hammadde, CNC ve el işçiliği özeti', `<button class="btn" onclick="window.print()">🖨 Yazdır / PDF</button>`) + `
      <section class="card">
        <div class="filters">
          <label>Başlangıç<input type="date" id="f-bas" value="${f.bas}"></label>
          <label>Bitiş<input type="date" id="f-bit" value="${f.bit}"></label>
          <label>Proje<select id="f-proje">${opts(S.projects, f.proje, { empty: 'Tüm projeler', label: projLabel })}</select></label>
          <label>Parça<select id="f-parca"></select></label>
          <label class="cur-f">Para birimi<select id="f-pb"></select></label>
          <div class="seg no-print" id="quick">${Object.keys(ranges()).map(k => `<button data-r="${k}">${k}</button>`).join('')}</div>
        </div>
        <div class="print-only muted" id="print-range"></div>
      </section>
      <div id="rp"></div>`;

    const fillParts = () => {
      const ps = S.parts.filter(p => !f.proje || p.projeId === f.proje);
      if (f.parca && !ps.some(p => p.id === f.parca)) f.parca = '';
      $('#f-parca').innerHTML = opts(ps, f.parca, { empty: 'Tüm parçalar', label: partLabel });
    };
    const fillPb = () => { $('#f-pb').innerHTML = curList().filter(c => c.kod === baseCode() || num(c.kur)).map(c => `<option value="${esc(c.kod)}" ${c.kod === dispCode() ? 'selected' : ''}>${esc(c.kod)} (${esc(c.sembol || c.kod)})</option>`).join(''); };
    fillParts(); fillPb();
    const upd = () => { f.bas = $('#f-bas').value; f.bit = $('#f-bit').value; f.parca = $('#f-parca').value; draw(); };
    ['#f-bas', '#f-bit', '#f-parca'].forEach(s => $(s).onchange = upd);
    $('#f-proje').onchange = () => { f.proje = $('#f-proje').value; fillParts(); draw(); };
    $('#f-pb').onchange = async e => { S.params.genel.gosterimPB = e.target.value; await saveParams(); syncCurSwitch(); draw(); };
    $('#quick').onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; const [a, c] = ranges()[b.dataset.r]; $('#f-bas').value = a; $('#f-bit').value = c; upd(); };

    function draw() {
      const P = S.params;
      $('#print-range').textContent = `Dönem: ${f.bas ? trDate(f.bas) : 'başlangıç'} – ${f.bit ? trDate(f.bit) : 'bugün'}${f.proje ? ' · Proje: ' + projLabel(project(f.proje)) : ''}${f.parca ? ' · ' + partLabel(part(f.parca)) : ''} · Tutarlar: ${dispCode()}`;
      const prods = S.prods.filter(p => inRange(p.tarih, f) && (!f.parca || p.parcaId === f.parca) && (!f.proje || prodProjectId(p) === f.proje));
      const molds = S.molds.filter(m => (!f.parca || m.parcaId === f.parca) && (!f.proje || moldProjectId(m) === f.proje));

      if (!S.prods.length && !S.molds.length) {
        $('#rp').innerHTML = `<section class="card empty big">Henüz veri yok.<br><br>Başlamak için <a href="#parametreler">Parametreler</a> sayfasında hammadde fiyatlarını girin, <a href="#projeler">proje</a>, <a href="#parcalar">parça</a> ve <a href="#kaliplar">kalıp</a> oluşturun, sonra <a href="#uretim">üretim kaydı</a> ekleyin.<br><small>Denemek için Parametreler → Veri / Yedek → “Örnek veri yükle”.</small></section>`;
        return;
      }

      // üretim: proje + parça bazında
      const byPart = {}, byProj = {};
      const matAct = {}, matPlan = {};
      let A = 0, F = 0, MC = 0, IC = 0, SURE = 0;
      for (const p of prods) {
        const c = prodCost(p), pj = prodProjectId(p);
        const r = byPart[pj + '|' + p.parcaId] ||= { pid: p.parcaId, pj, adet: 0, fire: 0, malz: 0, isc: 0, sure: 0, kayit: 0, kg: 0 };
        r.adet += num(p.adet); r.fire += num(p.fireAdet); r.malz += c.malz; r.isc += c.isc; r.sure += num(p.sure); r.kayit++;
        const q = byProj[pj] ||= emptyAgg();
        q.adet += num(p.adet); q.fire += num(p.fireAdet); q.malz += c.malz; q.isc += c.isc; q.kayit++;
        A += num(p.adet); F += num(p.fireAdet); MC += c.malz; IC += c.isc; SURE += num(p.sure);
        (p.kullanim || []).forEach(u => { matAct[u.malzemeId] = (matAct[u.malzemeId] || 0) + num(u.miktar); if (mat(u.malzemeId)?.birim === 'kg') r.kg += num(u.miktar); });
        const pp = part(p.parcaId);
        if (pp) Object.entries(partPlan(pp).usage).forEach(([mid, q2]) => matPlan[mid] = (matPlan[mid] || 0) + q2 * (num(p.adet) + num(p.fireAdet)));
      }
      // kalıp
      let CNCs = 0, CNCm = 0, ELs = 0, ELm = 0, KMm = 0;
      const byMachine = {}, byEl = {}, byMold = [], moldMat = {};
      for (const m of molds) {
        const c = moldCosts(m, f);
        if (!c.cnc.length && !c.el.length && !c.mal.length) continue;
        CNCs += c.cncSaat; CNCm += c.cncMal; ELs += c.elSaat; ELm += c.elMal; KMm += c.malMal;
        byMold.push({ m, c });
        (byProj[moldProjectId(m)] ||= emptyAgg()).kalip += c.top;
        c.cnc.forEach(r => { const x = byMachine[r.tezgahId || '-'] ||= { saat: 0, mal: 0, n: 0 }; x.saat += num(r.sure); x.mal += cncCost(r); x.n++; });
        c.el.forEach(r => { const x = byEl[r.turId || '-'] ||= { saat: 0, mal: 0, n: 0 }; x.saat += num(r.sure); x.mal += elCost(r); x.n++; });
        c.mal.forEach(u => { moldMat[u.malzemeId] = (moldMat[u.malzemeId] || 0) + num(u.miktar); });
      }
      const fireP = A + F ? F / (A + F) * 100 : 0;
      const prodTotal = MC + IC, moldTotal = CNCm + ELm + KMm;

      // zaman serisi
      const days = f.bas && f.bit ? (new Date(f.bit) - new Date(f.bas)) / 864e5 : 9999;
      const keyOf = d => days <= 62 ? d : d.slice(0, 7);
      const series = {};
      prods.forEach(p => { const k = keyOf(p.tarih); const s = series[k] ||= { adet: 0, fire: 0 }; s.adet += num(p.adet); s.fire += num(p.fireAdet); });
      const ay = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
      const chartData = Object.keys(series).sort().map(k => ({ label: k.length === 7 ? ay[+k.slice(5) - 1] + ' ' + k.slice(2, 4) : k.slice(8) + '.' + k.slice(5, 7), ...series[k] }));

      const matRows = [...new Set([...Object.keys(matAct), ...Object.keys(matPlan)])].map(id => ({ id, m: mat(id), act: matAct[id] || 0, plan: matPlan[id] || 0 })).sort((a, b) => b.act * matPrice(b.id) - a.act * matPrice(a.id));
      const maxMatCost = Math.max(1, ...matRows.map(r => r.act * matPrice(r.id)));
      const moldMatRows = Object.entries(moldMat).map(([id, q]) => ({ id, m: mat(id), q })).sort((a, b) => b.q * matPrice(b.id) - a.q * matPrice(a.id));
      const projRows = Object.entries(byProj).sort((a, b) => projSort(a[0], b[0]));
      const partRows = Object.values(byPart).sort((a, b) => projSort(a.pj, b.pj) || b.adet - a.adet);

      S.ui.lastReport = { partRows, projRows, matRows, moldMatRows, byMold, byMachine, byEl };

      const miss = missingRates();
      const rates = curList().filter(c => c.kod !== baseCode() && num(c.kur)).map(c => `1 ${esc(c.kod)} = ${fmt(c.kur, 4)} ${esc(baseCode())}${c.tarih ? ` (${trDate(c.tarih)})` : ''}`).join(' · ');
      const pricedIn = (r) => { const m = mat(r.id); return m && m.pb && m.pb !== dispCode() ? `<small class="muted"> · ${priceTxt(m.fiyat, m.pb)}/${esc(m.birim)}</small>` : ''; };

      $('#rp').innerHTML = `
      ${miss.length ? `<div class="warn">Kuru girilmemiş para birimleri: <b>${esc(miss.join(', '))}</b> — bu birimlerdeki fiyatlar 0 sayılıyor. <a href="#parametreler">Parametreler → Para birimleri</a></div>` : ''}
      <p class="hint rate-note">Tutarlar <b>${esc(dispCode())}</b> cinsindendir.${rates ? ' Kullanılan kurlar: ' + rates : ''}</p>
      <div class="kpis">
        <div class="kpi"><span>Üretilen (sağlam)</span><b>${fmt(A, 0)}</b><small>adet · ${prods.length} kayıt${f.proje ? '' : ` · ${projRows.filter(([k, r]) => k && r.kayit).length} proje`}</small></div>
        <div class="kpi ${fireP > 5 ? 'bad' : ''}"><span>Fire</span><b>${fmt(F, 0)}</b><small>adet · %${fmt(fireP, 1)}</small></div>
        <div class="kpi"><span>Hammadde maliyeti</span><b>${money(MC)}</b><small>üretim</small></div>
        <div class="kpi"><span>Üretim işçiliği</span><b>${fmt(SURE, 1)} sa</b><small>${money(IC)}</small></div>
        <div class="kpi"><span>CNC işleme</span><b>${fmt(CNCs, 1)} sa</b><small>${money(CNCm)}</small></div>
        <div class="kpi"><span>Kalıp el işçiliği</span><b>${fmt(ELs, 1)} sa</b><small>${money(ELm)}</small></div>
        <div class="kpi accent"><span>Ortalama birim maliyet</span><b>${A ? money(prodTotal / A) : '—'}</b><small>kalıp hariç</small></div>
      </div>

      <section class="card"><div class="card-head"><h2>Proje bazında özet</h2><span class="hint">Kalıp: seçili dönemde yapılan kalıp işlemleri</span><button class="btn sm no-print" data-csv="proje">⬇ CSV</button></div>
        <div class="tbl-wrap"><table class="grid"><thead><tr><th>Proje kodu</th><th>Proje</th><th class="r">Kayıt</th><th class="r">Sağlam</th><th class="r">Fire</th><th class="r">Hammadde</th><th class="r">İşçilik</th><th class="r">Kalıp</th><th class="r">Toplam</th><th class="r">Birim (kalıp hariç)</th></tr></thead>
        <tbody>${projRows.map(([pj, r]) => { const pr = project(pj);
          return `<tr><td>${pj ? `<a href="#proje/${pj}"><b>${esc(projCode(pj))}</b></a>` : '<span class="muted">Projesiz</span>'}</td><td>${esc(pr?.ad || '')}</td><td class="r">${r.kayit}</td><td class="r"><b>${fmt(r.adet, 0)}</b></td><td class="r">${fmt(r.fire, 0)}</td><td class="r">${money(r.malz)}</td><td class="r">${money(r.isc)}</td><td class="r">${money(r.kalip)}</td><td class="r"><b>${money(r.malz + r.isc + r.kalip)}</b></td><td class="r">${r.adet ? money((r.malz + r.isc) / r.adet) : '—'}</td></tr>`; }).join('') || '<tr><td colspan="10" class="empty">Bu dönemde veri yok</td></tr>'}</tbody>
        <tfoot><tr><td colspan="2">Toplam</td><td class="r">${prods.length}</td><td class="r">${fmt(A, 0)}</td><td class="r">${fmt(F, 0)}</td><td class="r">${money(MC)}</td><td class="r">${money(IC)}</td><td class="r">${money(moldTotal)}</td><td class="r">${money(prodTotal + moldTotal)}</td><td class="r">${A ? money(prodTotal / A) : '—'}</td></tr></tfoot></table></div>
      </section>

      <section class="card"><div class="card-head"><h2>Üretim adetleri</h2><span class="hint">${days <= 62 ? 'Günlük' : 'Aylık'}</span></div>
        ${barChart(chartData, [{ key: 'adet', label: 'Sağlam', color: '#3d7be0' }, { key: 'fire', label: 'Fire', color: '#e0623d' }], { unit: 'adet' })}
      </section>

      <section class="card"><div class="card-head"><h2>Parça bazında üretim</h2><button class="btn sm no-print" data-csv="parca">⬇ CSV</button></div>
        <div class="tbl-wrap"><table class="grid"><thead><tr><th>Proje</th><th>Parça</th><th class="r">Kayıt</th><th class="r">Sağlam</th><th class="r">Fire</th><th class="r">Fire %</th><th class="r">Hammadde (kg)</th><th class="r">Hammadde</th><th class="r">İşçilik</th><th class="r">Toplam</th><th class="r">Birim maliyet</th><th class="r">Plan birim</th></tr></thead>
        <tbody>${partRows.map(r => { const pp = part(r.pid); const pl = pp ? partPlan(pp).cost + num(pp.sure) * defaultRate() : 0; const fp = r.adet + r.fire ? r.fire / (r.adet + r.fire) * 100 : 0;
          return `<tr><td>${r.pj ? `<span class="proj-tag">${esc(projCode(r.pj))}</span>` : '<span class="muted">—</span>'}</td><td>${pp ? `<a href="#parca/${r.pid}">${esc(partLabel(pp))}</a>` : '(silinmiş)'}</td><td class="r">${r.kayit}</td><td class="r"><b>${fmt(r.adet, 0)}</b></td><td class="r">${fmt(r.fire, 0)}</td><td class="r ${fp > 5 ? 'neg' : ''}">%${fmt(fp, 1)}</td><td class="r">${fmt(r.kg, 1)}</td><td class="r">${money(r.malz)}</td><td class="r">${money(r.isc)}</td><td class="r">${money(r.malz + r.isc)}</td><td class="r"><b>${r.adet ? money((r.malz + r.isc) / r.adet) : '—'}</b></td><td class="r muted">${pl ? money(pl) : '—'}</td></tr>`; }).join('') || '<tr><td colspan="12" class="empty">Bu dönemde üretim yok</td></tr>'}</tbody>
        <tfoot><tr><td colspan="2">Toplam</td><td class="r">${prods.length}</td><td class="r">${fmt(A, 0)}</td><td class="r">${fmt(F, 0)}</td><td class="r">%${fmt(fireP, 1)}</td><td class="r">${fmt(partRows.reduce((s, r) => s + r.kg, 0), 1)}</td><td class="r">${money(MC)}</td><td class="r">${money(IC)}</td><td class="r">${money(prodTotal)}</td><td class="r">${A ? money(prodTotal / A) : '—'}</td><td></td></tr></tfoot></table></div>
      </section>

      <section class="card"><div class="card-head"><h2>Üretim hammadde tüketimi</h2><span class="hint">Plan = parça katman dizilimine göre</span><button class="btn sm no-print" data-csv="malz">⬇ CSV</button></div>
        <div class="tbl-wrap"><table class="grid"><thead><tr><th>Malzeme</th><th>Tür</th><th class="r">Planlanan</th><th class="r">Gerçekleşen</th><th class="r">Fark</th><th class="r">Maliyet</th><th style="width:20%"></th></tr></thead>
        <tbody>${matRows.map(r => { const c = r.act * matPrice(r.id); const d = r.plan ? (r.act / r.plan - 1) * 100 : null;
          return `<tr><td><i class="dot" style="background:${TUR_RENK[r.m?.tur] || '#999'}"></i>${esc(r.m?.ad || '(silinmiş)')}${pricedIn(r)}</td><td>${esc(r.m?.tur || '')}</td><td class="r">${r.plan ? fmt(r.plan, 2) : '—'} ${esc(r.m?.birim || '')}</td><td class="r"><b>${fmt(r.act, 2)}</b> ${esc(r.m?.birim || '')}</td><td class="r ${d > 5 ? 'neg' : d < -5 ? 'pos' : ''}">${d == null ? '—' : (d >= 0 ? '+' : '') + fmt(d, 1) + '%'}</td><td class="r">${money(c)}</td><td><div class="hbar"><i style="width:${c / maxMatCost * 100}%;background:${TUR_RENK[r.m?.tur] || '#999'}"></i></div></td></tr>`; }).join('') || '<tr><td colspan="7" class="empty">Tüketim yok</td></tr>'}</tbody>
        <tfoot><tr><td colspan="5">Toplam üretim hammadde maliyeti</td><td class="r">${money(MC)}</td><td></td></tr></tfoot></table></div>
      </section>

      <section class="card"><div class="card-head"><h2>Kalıp yöntemi karşılaştırması</h2><span class="hint">MDF kalıp ↔ MDF model + FRP kalıp · seçili dönem ve proje</span></div>
        ${moldMethodCompare(molds, f)}
      </section>

      <section class="card"><div class="card-head"><h2>Kalıp bazında özet</h2><span class="hint">Seçili dönemdeki kalıp işlemleri</span><button class="btn sm no-print" data-csv="kalip">⬇ CSV</button></div>
        <div class="tbl-wrap"><table class="grid"><thead><tr><th>Proje</th><th>Kalıp</th><th>Yöntem</th><th class="r">CNC saat</th><th class="r">El işç. saat</th><th class="r">CNC</th><th class="r">El işçiliği</th><th class="r">Malzeme</th><th class="r">Model aşaması</th><th class="r">Toplam</th><th class="r">Baskı</th></tr></thead>
        <tbody>${byMold.map(({ m, c }) => `<tr><td>${moldProjectId(m) ? `<span class="proj-tag">${esc(projCode(moldProjectId(m)))}</span>` : ''}</td><td><a href="#kalip/${m.id}">${esc(moldLabel(m))}</a></td><td><span class="badge t-${m.tip || 'mdf'}" title="${esc(kalipTipAd(m.tip))}">${esc(kalipTipAd(m.tip, 1))}</span></td><td class="r">${fmt(c.cncSaat, 1)}</td><td class="r">${fmt(c.elSaat, 1)}</td><td class="r">${money(c.cncMal)}</td><td class="r">${money(c.elMal)}</td><td class="r">${money(c.malMal)}</td><td class="r muted">${m.tip === 'model-frp' ? money(c.stage.model.top) : ''}</td><td class="r"><b>${money(c.top)}</b></td><td class="r">${fmt(moldUse(m.id), 0)}</td></tr>`).join('') || '<tr><td colspan="11" class="empty">Bu dönemde kalıp işlemi yok</td></tr>'}</tbody>
        <tfoot><tr><td colspan="3">Toplam</td><td class="r">${fmt(CNCs, 1)}</td><td class="r">${fmt(ELs, 1)}</td><td class="r">${money(CNCm)}</td><td class="r">${money(ELm)}</td><td class="r">${money(KMm)}</td><td></td><td class="r">${money(moldTotal)}</td><td></td></tr></tfoot></table></div>
      </section>

      <div class="layout-2">
        <section class="card"><div class="card-head"><h2>CNC işleme (tezgah)</h2><button class="btn sm no-print" data-csv="cnc">⬇ CSV</button></div>
          <div class="tbl-wrap"><table class="grid"><thead><tr><th>Tezgah</th><th class="r">İşlem</th><th class="r">Saat</th><th class="r">Maliyet</th></tr></thead>
          <tbody>${Object.entries(byMachine).map(([id, x]) => `<tr><td>${esc(nameOf(P.tezgahlar, id === '-' ? '' : id, 'Belirtilmemiş'))}</td><td class="r">${x.n}</td><td class="r">${fmt(x.saat, 1)}</td><td class="r">${money(x.mal)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Bu dönemde CNC işlemi yok</td></tr>'}</tbody>
          <tfoot><tr><td>Toplam</td><td></td><td class="r">${fmt(CNCs, 1)}</td><td class="r">${money(CNCm)}</td></tr></tfoot></table></div>
        </section>
        <section class="card"><div class="card-head"><h2>Kalıp el işçiliği</h2><button class="btn sm no-print" data-csv="el">⬇ CSV</button></div>
          <div class="tbl-wrap"><table class="grid"><thead><tr><th>İşlem türü</th><th class="r">Kayıt</th><th class="r">Saat</th><th class="r">Maliyet</th></tr></thead>
          <tbody>${Object.entries(byEl).map(([id, x]) => `<tr><td>${esc(nameOf(P.elIscilikTurleri, id === '-' ? '' : id, 'Belirtilmemiş'))}</td><td class="r">${x.n}</td><td class="r">${fmt(x.saat, 1)}</td><td class="r">${money(x.mal)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Bu dönemde el işçiliği yok</td></tr>'}</tbody>
          <tfoot><tr><td>Toplam</td><td></td><td class="r">${fmt(ELs, 1)}</td><td class="r">${money(ELm)}</td></tr></tfoot></table></div>
        </section>
      </div>

      <section class="card"><div class="card-head"><h2>Kalıp malzemesi tüketimi</h2></div>
        <div class="tbl-wrap"><table class="grid"><thead><tr><th>Malzeme</th><th class="r">Miktar</th><th class="r">Maliyet</th></tr></thead>
        <tbody>${moldMatRows.map(r => `<tr><td><i class="dot" style="background:${TUR_RENK[r.m?.tur] || '#999'}"></i>${esc(r.m?.ad || '(silinmiş)')}${pricedIn(r)}</td><td class="r">${fmt(r.q, 2)} ${esc(r.m?.birim || '')}</td><td class="r">${money(r.q * matPrice(r.id))}</td></tr>`).join('') || '<tr><td colspan="3" class="empty">Bu dönemde kalıp malzemesi kullanılmadı</td></tr>'}</tbody>
        <tfoot><tr><td colspan="2">Toplam</td><td class="r">${money(KMm)}</td></tr></tfoot></table></div>
      </section>

      <section class="card grand"><div><span>Dönem toplam maliyeti</span><small>Üretim hammadde + işçilik + kalıp CNC + el işçiliği + kalıp malzemesi</small></div><b>${money(prodTotal + moldTotal)}</b></section>`;

      $$('[data-csv]', $('#rp')).forEach(b => b.onclick = () => csv(b.dataset.csv));
    }
    draw();
  };

  function csv(kind) {
    const R = S.ui.lastReport, P = S.params, cur = ` (${dispCode()})`;
    const n = v => +conv(v).toFixed(2);
    const file = (name, head, rows) => download(`rapor_${name}_${today()}.csv`, toCSV(head, rows), 'text/csv');
    if (kind === 'proje') file('proje', ['Proje kodu', 'Proje', 'Kayıt', 'Sağlam', 'Fire', 'Hammadde' + cur, 'İşçilik' + cur, 'Kalıp' + cur, 'Toplam' + cur],
      R.projRows.map(([pj, r]) => [projCode(pj) || 'Projesiz', project(pj)?.ad || '', r.kayit, r.adet, r.fire, n(r.malz), n(r.isc), n(r.kalip), n(r.malz + r.isc + r.kalip)]));
    if (kind === 'parca') file('parca', ['Proje kodu', 'Parça', 'Kayıt', 'Sağlam', 'Fire', 'Hammadde kg', 'Hammadde' + cur, 'İşçilik' + cur, 'Toplam' + cur, 'Birim' + cur],
      R.partRows.map(r => [projCode(r.pj), partLabel(part(r.pid)), r.kayit, r.adet, r.fire, +r.kg.toFixed(2), n(r.malz), n(r.isc), n(r.malz + r.isc), r.adet ? n((r.malz + r.isc) / r.adet) : '']));
    if (kind === 'malz') file('hammadde', ['Malzeme', 'Tür', 'Birim', 'Planlanan', 'Gerçekleşen', 'Birim fiyat', 'Fiyat para birimi', 'Maliyet' + cur],
      R.matRows.map(r => [r.m?.ad || '', r.m?.tur || '', r.m?.birim || '', +r.plan.toFixed(3), +r.act.toFixed(3), num(r.m?.fiyat), r.m?.pb || baseCode(), n(r.act * matPrice(r.id))]));
    if (kind === 'kalip') file('kalip', ['Proje kodu', 'Kalıp', 'Yöntem', 'CNC saat', 'El işç. saat', 'CNC' + cur, 'El işçiliği' + cur, 'Malzeme' + cur, 'Model aşaması' + cur, 'FRP kalıp aşaması' + cur, 'Toplam' + cur, 'Baskı'],
      R.byMold.map(({ m, c }) => [projCode(moldProjectId(m)), moldLabel(m), kalipTipAd(m.tip), c.cncSaat, c.elSaat, n(c.cncMal), n(c.elMal), n(c.malMal), m.tip === 'model-frp' ? n(c.stage.model.top) : '', m.tip === 'model-frp' ? n(c.stage.kalip.top) : '', n(c.top), moldUse(m.id)]));
    if (kind === 'cnc') file('cnc', ['Tarih', 'Proje kodu', 'Kalıp', 'Aşama', 'Tezgah', 'İşlem', 'Takım', 'Süre (sa)', 'Maliyet' + cur, 'Operatör', 'Not'],
      R.byMold.flatMap(({ m, c }) => c.cnc.map(r => [r.tarih, projCode(moldProjectId(m)), moldLabel(m), m.tip === 'model-frp' ? (r.asama === 'kalip' ? 'FRP kalıp' : 'Model') : '', nameOf(P.tezgahlar, r.tezgahId, ''), nameOf(P.cncIslemleri, r.islemId, ''), r.takim || '', num(r.sure), n(cncCost(r)), nameOf(P.personel, r.personelId, ''), r.not || ''])));
    if (kind === 'el') file('el_iscilik', ['Tarih', 'Proje kodu', 'Kalıp', 'Aşama', 'İşlem türü', 'Personel', 'Süre (sa)', 'Maliyet' + cur, 'Not'],
      R.byMold.flatMap(({ m, c }) => c.el.map(r => [r.tarih, projCode(moldProjectId(m)), moldLabel(m), m.tip === 'model-frp' ? (r.asama === 'kalip' ? 'FRP kalıp' : 'Model') : '', nameOf(P.elIscilikTurleri, r.turId, ''), nameOf(P.personel, r.personelId, ''), num(r.sure), n(elCost(r)), r.not || ''])));
  }
})();
