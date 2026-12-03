/* ===== Projeler: liste ve detay ===== */

/** Proje özet hesapları (tutarlar temel para biriminde). f: tarih filtresi (isteğe bağlı) */
function projectStats(pr, f) {
  const prods = S.prods.filter(p => prodProjectId(p) === pr.id && inRange(p.tarih, f));
  const molds = S.molds.filter(m => moldProjectId(m) === pr.id);
  const partIds = new Set([...S.parts.filter(p => p.projeId === pr.id).map(p => p.id), ...prods.map(p => p.parcaId), ...Object.keys(pr.hedefler || {}).filter(id => part(id))]);
  const byPart = {};
  partIds.forEach(id => byPart[id] = { adet: 0, fire: 0, malz: 0, isc: 0, sure: 0, kayit: 0, hedef: num((pr.hedefler || {})[id]) });
  let adet = 0, fire = 0, malz = 0, isc = 0, sure = 0;
  for (const p of prods) {
    const c = prodCost(p), r = byPart[p.parcaId];
    r.adet += num(p.adet); r.fire += num(p.fireAdet); r.malz += c.malz; r.isc += c.isc; r.sure += num(p.sure); r.kayit++;
    adet += num(p.adet); fire += num(p.fireAdet); malz += c.malz; isc += c.isc; sure += num(p.sure);
  }
  const moldRows = molds.map(m => ({ m, c: moldCosts(m, f) }));
  const kalip = moldRows.reduce((s, x) => s + x.c.top, 0);
  const hedef = Object.values(byPart).reduce((s, r) => s + r.hedef, 0);
  const butce = toBase(pr.butce, pr.butcePB);
  return { prods, molds, moldRows, byPart, adet, fire, malz, isc, sure, kalip, uretim: malz + isc, top: malz + isc + kalip, hedef, butce };
}

(() => {
  const Pg = window.Pages || (window.Pages = {});

  Pg.projeler = (el) => {
    el.innerHTML = pageHead('Projeler', 'Proje bazında üretilen parça adetleri ve oluşan maliyetler', `<button class="btn primary" id="yeni">+ Yeni proje</button>`) + `<section class="card"><div id="tbl"></div></section>`;
    const list = [...S.projects].sort((a, b) => (b.kod || '').localeCompare(a.kod || '', 'tr'));
    const T = { adet: 0, fire: 0, uretim: 0, kalip: 0, top: 0 };
    const rows = list.map(pr => { const s = projectStats(pr); ['adet', 'fire', 'uretim', 'kalip', 'top'].forEach(k => T[k] += s[k]); return { pr, s }; });
    $('#tbl').innerHTML = list.length ? `<div class="tbl-wrap"><table class="grid hover">
      <thead><tr><th>Proje kodu</th><th>Proje</th><th>Durum</th><th>Termin</th><th class="r">Parça çeşidi</th><th class="r">Üretilen / hedef</th><th class="r">Fire</th><th class="r">Üretim maliyeti</th><th class="r">Kalıp maliyeti</th><th class="r">Toplam</th><th class="r">Bütçe</th></tr></thead>
      <tbody>${rows.map(({ pr, s }) => `<tr data-href="#proje/${pr.id}">
        <td><b>${esc(pr.kod || '—')}</b></td><td>${esc(pr.ad || '')}</td>
        <td><span class="badge p-${PROJE_DURUMLARI.indexOf(pr.durum)}">${esc(pr.durum || '')}</span></td><td>${trDate(pr.termin)}</td>
        <td class="r">${Object.keys(s.byPart).length}</td>
        <td class="r"><b>${fmt(s.adet, 0)}</b>${s.hedef ? ` / ${fmt(s.hedef, 0)}<div class="bar"><i style="width:${Math.min(100, s.adet / s.hedef * 100)}%"></i></div>` : ''}</td>
        <td class="r">${fmt(s.fire, 0)}</td><td class="r">${money(s.uretim)}</td><td class="r">${money(s.kalip)}</td><td class="r"><b>${money(s.top)}</b></td>
        <td class="r">${s.butce ? `${money(s.butce)}<div class="bar ${s.top > s.butce ? 'over' : ''}"><i style="width:${Math.min(100, s.top / s.butce * 100)}%"></i></div>` : '—'}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="5">${list.length} proje</td><td class="r">${fmt(T.adet, 0)}</td><td class="r">${fmt(T.fire, 0)}</td><td class="r">${money(T.uretim)}</td><td class="r">${money(T.kalip)}</td><td class="r">${money(T.top)}</td><td></td></tr></tfoot>
      </table></div>` : '<div class="empty big">Henüz proje yok. “Yeni proje” ile başlayın.</div>';
    $('#tbl').onclick = e => { const tr = e.target.closest('tr[data-href]'); if (tr) location.hash = tr.dataset.href; };
    $('#yeni').onclick = async () => {
      const pr = { id: uid(), kod: '', ad: 'Yeni proje', durum: 'Aktif', baslangic: today(), termin: '', butce: '', butcePB: baseCode(), hedefler: {}, not: '' };
      S.projects.push(pr); await saveProject(pr); location.hash = '#proje/' + pr.id;
    };
  };

  Pg.proje = (el, id) => {
    const pr = project(id);
    if (!pr) { el.innerHTML = pageHead('Proje bulunamadı') + '<a href="#projeler">← Projelere dön</a>'; return; }
    pr.hedefler ||= {};
    const save = debounce(() => saveProject(pr), 250);
    el.innerHTML = `<a class="back" href="#projeler">← Projeler</a>` + pageHead(`<span id="h-ad">${esc(projLabel(pr))}</span>`, 'Proje kartı',
      `<button class="btn" id="rapora">📊 Raporda aç</button><button class="btn" onclick="window.print()">🖨 Yazdır</button><button class="btn danger" id="sil">Sil</button>`) + `
      <section class="card">
        <div class="form-grid g4">
          <label>Proje kodu<input data-f="kod"></label>
          <label>Proje adı<input data-f="ad"></label>
          <label>Durum<select data-f="durum">${optsStr(PROJE_DURUMLARI)}</select></label>
          <label>Başlangıç<input type="date" data-f="baslangic"></label>
          <label>Termin<input type="date" data-f="termin"></label>
          <label>Bütçe<span class="inp-btn"><input type="number" step="any" data-f="butce"><select data-f="butcePB" style="width:90px">${optsStr(curList().map(c => c.kod))}</select></span></label>
          <label>Sipariş / sözleşme no<input data-f="siparis"></label>
        </div>
        <label class="full">Notlar<textarea data-f="not" rows="2"></textarea></label>
      </section>
      <div id="body"></div>`;
    bindForm(el.querySelector('.card'), pr, () => { save(); $('#h-ad').textContent = projLabel(pr); draw(); });

    function draw() {
      const s = projectStats(pr);
      const pct = s.hedef ? s.adet / s.hedef * 100 : 0;
      const fireP = s.adet + s.fire ? s.fire / (s.adet + s.fire) * 100 : 0;
      const parts = Object.entries(s.byPart).map(([pid, r]) => ({ p: part(pid), pid, r })).sort((a, b) => (a.p?.kod || '').localeCompare(b.p?.kod || '', 'tr'));
      // aylık seri
      const series = {};
      s.prods.forEach(p => { const k = p.tarih.slice(0, 7); const x = series[k] ||= { adet: 0, fire: 0 }; x.adet += num(p.adet); x.fire += num(p.fireAdet); });
      const ay = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
      const chartData = Object.keys(series).sort().map(k => ({ label: ay[+k.slice(5) - 1] + ' ' + k.slice(2, 4), ...series[k] }));

      $('#body').innerHTML = `
      <div class="kpis">
        <div class="kpi"><span>Üretilen (sağlam)</span><b>${fmt(s.adet, 0)}</b><small>${s.hedef ? `hedef ${fmt(s.hedef, 0)} · %${fmt(pct, 0)}` : 'hedef girilmedi'}</small></div>
        <div class="kpi ${fireP > 5 ? 'bad' : ''}"><span>Fire</span><b>${fmt(s.fire, 0)}</b><small>%${fmt(fireP, 1)}</small></div>
        <div class="kpi"><span>Hammadde</span><b>${money(s.malz)}</b><small>üretim</small></div>
        <div class="kpi"><span>İşçilik</span><b>${money(s.isc)}</b><small>${fmt(s.sure, 1)} saat</small></div>
        <div class="kpi"><span>Kalıp maliyeti</span><b>${money(s.kalip)}</b><small>${s.molds.length} kalıp</small></div>
        <div class="kpi accent"><span>Proje toplam maliyeti</span><b>${money(s.top)}</b><small>${s.butce ? `bütçe ${money(s.butce)} · %${fmt(s.top / s.butce * 100, 0)}` : (s.adet ? `sağlam adet başı ${money(s.top / s.adet)}` : '')}</small></div>
      </div>

      <section class="card"><div class="card-head"><h2>Parçalar</h2><span class="hint">Hedef adedi tabloya girin</span><button class="btn sm no-print" id="yeni-parca">+ Bu projeye parça ekle</button></div>
        <div class="tbl-wrap"><table class="grid"><thead><tr><th>Parça</th><th class="r">Hedef</th><th class="r">Sağlam</th><th class="r">Kalan</th><th style="width:12%">İlerleme</th><th class="r">Fire</th><th class="r">Hammadde</th><th class="r">İşçilik</th><th class="r">Toplam</th><th class="r">Birim maliyet</th></tr></thead>
        <tbody>${parts.map(({ p, pid, r }) => `<tr><td>${p ? `<a href="#parca/${pid}">${esc(partLabel(p))}</a>` : '(silinmiş)'}</td>
          <td class="r"><input type="number" min="0" step="1" class="hedef" data-pid="${pid}" value="${r.hedef || ''}" style="width:80px;text-align:right"></td>
          <td class="r"><b>${fmt(r.adet, 0)}</b></td><td class="r">${r.hedef ? fmt(Math.max(0, r.hedef - r.adet), 0) : '—'}</td>
          <td>${r.hedef ? `<div class="bar"><i style="width:${Math.min(100, r.adet / r.hedef * 100)}%"></i></div><small class="muted">%${fmt(r.adet / r.hedef * 100, 0)}</small>` : ''}</td>
          <td class="r">${fmt(r.fire, 0)}</td><td class="r">${money(r.malz)}</td><td class="r">${money(r.isc)}</td><td class="r">${money(r.malz + r.isc)}</td><td class="r"><b>${r.adet ? money((r.malz + r.isc) / r.adet) : '—'}</b></td></tr>`).join('') || '<tr><td colspan="10" class="empty">Bu projeye bağlı parça yok. Parça kartında “Proje” alanını seçin veya buradan yeni parça ekleyin.</td></tr>'}</tbody>
        <tfoot><tr><td>Toplam</td><td class="r">${s.hedef ? fmt(s.hedef, 0) : ''}</td><td class="r">${fmt(s.adet, 0)}</td><td class="r">${s.hedef ? fmt(Math.max(0, s.hedef - s.adet), 0) : ''}</td><td></td><td class="r">${fmt(s.fire, 0)}</td><td class="r">${money(s.malz)}</td><td class="r">${money(s.isc)}</td><td class="r">${money(s.uretim)}</td><td class="r">${s.adet ? money(s.uretim / s.adet) : '—'}</td></tr></tfoot></table></div>
      </section>

      <section class="card"><h2>Kalıplar</h2>
        <div class="tbl-wrap"><table class="grid"><thead><tr><th>Kalıp</th><th>Yöntem</th><th class="r">CNC saat</th><th class="r">El işç. saat</th><th class="r">CNC</th><th class="r">El işçiliği</th><th class="r">Malzeme</th><th class="r">Toplam</th><th class="r">Baskı</th></tr></thead>
        <tbody>${s.moldRows.map(({ m, c }) => `<tr><td><a href="#kalip/${m.id}">${esc(moldLabel(m))}</a></td><td>${esc(kalipTipAd(m.tip))}</td><td class="r">${fmt(c.cncSaat, 1)}</td><td class="r">${fmt(c.elSaat, 1)}</td><td class="r">${money(c.cncMal)}</td><td class="r">${money(c.elMal)}</td><td class="r">${money(c.malMal)}</td><td class="r"><b>${money(c.top)}</b></td><td class="r">${fmt(moldUse(m.id), 0)}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">Bu projeye bağlı kalıp yok</td></tr>'}</tbody>
        <tfoot><tr><td colspan="7">Toplam kalıp maliyeti</td><td class="r">${money(s.kalip)}</td><td></td></tr></tfoot></table></div>
      </section>

      <section class="card"><div class="card-head"><h2>Aylık üretim</h2></div>
        ${barChart(chartData, [{ key: 'adet', label: 'Sağlam', color: '#3d7be0' }, { key: 'fire', label: 'Fire', color: '#e0623d' }], { unit: 'adet' })}
      </section>`;

      $$('.hedef', el).forEach(inp => inp.onchange = () => { const v = num(inp.value); if (v) pr.hedefler[inp.dataset.pid] = v; else delete pr.hedefler[inp.dataset.pid]; saveProject(pr); draw(); });
      $('#yeni-parca').onclick = async () => {
        const p = { id: uid(), projeId: pr.id, kod: '', ad: 'Yeni parça', yontemId: '', alan: '', fire: '', recineId: '', recineOrani: '', katalizorId: '', katalizorOrani: '', jelkotId: '', jelkotGm2: '', sure: '', katmanlar: [], sarf: [], not: '', olusturma: today() };
        S.parts.push(p); await savePart(p); location.hash = '#parca/' + p.id;
      };
    }
    draw();

    $('#rapora').onclick = () => { S.ui.raporFiltre = { bas: '', bit: '', parca: '', proje: pr.id }; location.hash = '#rapor'; };
    $('#sil').onclick = async () => {
      if (!(await confirmBox(`"${projLabel(pr)}" projesi silinecek. Parçalar, kalıplar ve üretim kayıtları silinmez, sadece proje bağlantısı kalkar. Emin misiniz?`))) return;
      S.projects = S.projects.filter(x => x.id !== pr.id); await DB.del('projects', pr.id);
      for (const p of S.parts.filter(x => x.projeId === pr.id)) { p.projeId = ''; await savePart(p); }
      for (const m of S.molds.filter(x => x.projeId === pr.id)) { m.projeId = ''; await saveMold(m); }
      for (const p of S.prods.filter(x => x.projeId === pr.id)) { p.projeId = ''; await saveProd(p); }
      toast('Proje silindi'); location.hash = '#projeler';
    };
  };
})();
