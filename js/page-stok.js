/* ===== Malzeme ve stok: eldeki stok, planlanan kullanım, tedarik bildirimleri ===== */
(() => {
  const Pg = window.Pages || (window.Pages = {});

  Pg.stok = (el) => {
    const f = S.ui.stokFiltre ||= { tur: '', ara: '', sorun: false, acik: '' };
    const G = S.params.genel;
    el.innerHTML = pageHead('Malzeme ve Stok', 'Eldeki stok, üretim planına göre kullanılacak malzeme ve tedarik ihtiyacı',
      `<button class="btn primary" data-yeni="giris">+ Malzeme girişi / sipariş</button><button class="btn" data-yeni="sayim">Sayım gir</button><button class="btn" data-yeni="cikis">Çıkış gir</button>`) + `
      <div id="bildirim"></div>
      <div class="kpis" id="kpi"></div>
      <section class="card">
        <div class="filters">
          <label>Tür<select id="f-tur"><option value="">Tümü</option>${MALZEME_TURLERI.map(t => `<option ${f.tur === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          <input class="search" id="f-ara" placeholder="Malzeme ara" value="${esc(f.ara)}">
          <label class="chk"><input type="checkbox" id="f-sorun" ${f.sorun ? 'checked' : ''}> Yalnızca tedarik / uyarı olanlar</label>
          <label class="chk" title="Projelerde girilen hedef adetlerden henüz üretim kaydı girilmemiş kısmın malzemesi termin tarihinde ihtiyaç sayılır"><input type="checkbox" id="f-hedef" ${G.stokHedefDahil ? 'checked' : ''}> Proje hedeflerindeki kalan adetleri de hesaba kat</label>
          <span class="grow"></span><button class="btn sm" id="csv">⬇ CSV</button>
        </div>
        <div id="tbl"></div>
        <p class="hint">Stok takibi bir malzeme için ilk sayım veya girişle başlar; hiç hareketi olmayan malzemeler “Stok girilmemiş” görünür ve bildirim üretmez. Eldeki stok = son sayım + girişler − çıkışlar − üretim kayıtlarının (döküm günündeki) ve kalıpların malzeme kullanımı. Planlanan kullanım, üretim planındaki gelecek partilerden hesaplanır. Satıra tıklayarak ayrıntıyı, kritik seviyeyi ve tedarik süresini görün.</p>
      </section>
      <section class="card">
        <div class="card-head"><h2>Stok hareketleri</h2><span class="hint">Girişler (teslim alınan veya beklenen siparişler), elle çıkışlar ve sayımlar</span></div>
        <div id="hareket"></div>
      </section>`;

    let proj = null;
    const status = R => !R.takip ? ['st-none', R.planAll ? 'Stok girilmemiş' : 'Takip dışı'] : R.eksik > 1e-6 || R.stok < -1e-6 ? ['st-bad', 'Tedarik gerekli'] : R.kritikD ? ['st-warn', 'Kritik seviye'] : ['st-ok', 'Yeterli'];
    const q = (v, m) => `${fmt(v, 2)} <span class="muted">${esc(m?.birim || '')}</span>`;
    const list = () => {
      const s = f.ara.toLocaleLowerCase('tr');
      return S.params.malzemeler.map(m => ({ m, R: proj[m.id] })).filter(({ m, R }) =>
        (!f.tur || m.tur === f.tur) && (!s || m.ad.toLocaleLowerCase('tr').includes(s)) &&
        (!f.sorun || ['st-bad', 'st-warn'].includes(status(R)[0])) &&
        (f.tur || f.ara || f.sorun || R.planAll || R.stok || R.bekleyen || (S.stock || []).some(x => x.malzemeId === m.id)))
        .sort((a, b) => ['st-bad', 'st-warn', 'st-none', 'st-ok'].indexOf(status(a.R)[0]) - ['st-bad', 'st-warn', 'st-none', 'st-ok'].indexOf(status(b.R)[0]) || b.R.planAll - a.R.planAll);
    };
    const draw = () => {
      proj = stockProjection();
      const al = stockAlerts(proj);
      $('#bildirim').innerHTML = al.length ? `<section class="card"><div class="card-head"><h2>🔔 Bildirimler</h2><span class="hint">Planlanan üretim için stok yetmeyen veya kritik seviyeye inen malzemeler</span></div><div class="alert-list">
        ${al.map(a => `<div class="alert ${a.lvl}"><b class="mn">${a.lvl === 'bad' ? '⚠' : '•'} ${esc(a.m.ad)}</b><span class="grow">${a.txt}</span>${a.lvl === 'bad' ? `<button class="btn sm" data-siparis="${a.id}" data-q="${Math.ceil(a.miktar * 100) / 100}">Sipariş gir</button>` : ''}</div>`).join('')}</div></section>` : '';
      const val = S.params.malzemeler.reduce((t, m) => t + Math.max(0, proj[m.id].stok) * matPrice(m.id), 0);
      const bad = al.filter(a => a.lvl === 'bad').length, warn = al.filter(a => a.lvl === 'warn').length;
      const pend = (S.stock || []).filter(x => x.tur === 'giris' && x.durum === 'bekleniyor').length;
      const need30 = S.params.malzemeler.reduce((t, m) => t + proj[m.id].plan30 * matPrice(m.id), 0);
      $('#kpi').innerHTML = `
        <div class="kpi ${bad ? 'bad' : ''}"><span>Tedarik gereken</span><b>${bad}</b><small>malzemede stok yetmiyor</small></div>
        <div class="kpi"><span>Uyarı</span><b>${warn}</b><small>kritik seviye / gecikmiş tedarik</small></div>
        <div class="kpi"><span>Bekleyen sipariş</span><b>${pend}</b><small>teslim alınmamış giriş</small></div>
        <div class="kpi"><span>Stok değeri</span><b>${money(val)}</b><small>eldeki stok × birim fiyat</small></div>
        <div class="kpi accent"><span>30 günlük ihtiyaç</span><b>${money(need30)}</b><small>planlanan malzeme kullanımı</small></div>`;
      const L = list();
      $('#tbl').innerHTML = L.length ? `<div class="tbl-wrap"><table class="grid hover"><thead><tr><th>Malzeme</th><th>Tür</th><th class="r">Eldeki stok</th><th class="r">Kritik seviye</th><th class="r">30 gün kullanım</th><th class="r">Toplam planlanan</th><th class="r">Bekleyen giriş</th><th class="r">Plan sonu stok</th><th>Durum</th><th>İlk eksik</th></tr></thead><tbody>
        ${L.map(({ m, R }) => { const [c, t] = status(R); return `<tr class="stk-row" data-id="${m.id}"><td><b>${f.acik === m.id ? '▾' : '▸'} ${esc(m.ad)}</b></td><td>${esc(m.tur)}</td>
          <td class="r ${R.stok < 0 ? 'neg' : ''}">${R.takip ? `<b>${q(R.stok, m)}</b>` : '<span class="muted">—</span>'}</td><td class="r">${num(m.kritikStok) ? q(m.kritikStok, m) : '<span class="muted">—</span>'}</td>
          <td class="r">${R.plan30 ? q(R.plan30, m) : '—'}</td><td class="r">${R.planAll ? q(R.planAll, m) : '—'}</td><td class="r">${R.bekleyen ? q(R.bekleyen, m) : '—'}</td>
          <td class="r ${R.son < 0 && R.takip ? 'neg' : ''}">${R.takip ? q(R.son ?? R.stok, m) : '—'}</td><td><span class="st-badge ${c}">${t}</span></td>
          <td>${R.eksikD ? `<span class="neg">${trDate(R.eksikD)}</span>` : R.kritikD ? `<span class="muted">kritik: ${trDate(R.kritikD)}</span>` : ''}</td></tr>
          ${f.acik === m.id ? `<tr class="stk-detail"><td colspan="10">${detail(m, R)}</td></tr>` : ''}`; }).join('')}</tbody></table></div>`
        : '<div class="empty big">Gösterilecek malzeme yok. Malzemeler Parametreler → Hammaddeler\'den tanımlanır; stok için sayım veya giriş ekleyin.</div>';
      drawMoves();
      refreshAlerts();
    };
    /** Malzeme ayrıntısı: ayarlar, bakiye grafiği, gelecek hareketler */
    const detail = (m, R) => {
      const ev = R.events.slice(0, 200);
      return `<div class="layout-2" style="gap:18px">
        <div>
          <div class="form-grid g3">
            <label>Kritik stok seviyesi (${esc(m.birim)})<input type="number" step="any" data-m="kritikStok" value="${esc(m.kritikStok ?? '')}" placeholder="yok"></label>
            <label>Tedarik süresi (gün)<input type="number" step="1" data-m="tedarikGun" value="${esc(m.tedarikGun ?? '')}" placeholder="bilinmiyor"><small>Sipariş tarihini hesaplamak için</small></label>
            <label>Tedarikçi<input data-m="tedarikci" value="${esc(m.tedarikci || '')}"></label>
          </div>
          ${spark(R, m)}
        </div>
        <div><h3 style="margin-top:0">Gelecek hareketler</h3>${ev.length ? `<div class="tbl-wrap" style="max-height:300px"><table class="grid"><thead><tr><th>Tarih</th><th>Kaynak</th><th class="r">Miktar</th><th class="r">Bakiye</th></tr></thead><tbody>
          ${ev.map(x => `<tr><td>${trDate(x.d)}</td><td>${x.link ? `<a href="${x.link}">${esc(x.src)}</a>` : esc(x.src)}${x.hedef ? ' <span class="badge">hedef</span>' : ''}</td><td class="r ${x.q < 0 ? 'neg' : 'pos'}">${x.q > 0 ? '+' : ''}${fmt(x.q, 2)}</td><td class="r ${x.bal < 0 ? 'neg' : ''}">${fmt(x.bal, 2)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Planlanmış kullanım veya giriş yok.</p>'}</div>
      </div>`;
    };
    /** Bakiye grafiği (bugünden son olaya) */
    const spark = (R, m) => {
      const ev = R.events; if (!ev.length) return '';
      const t0 = today(), t1 = ev[ev.length - 1].d, span = Math.max(1, dayDiff(t0, t1));
      const pts = [[0, R.stok]]; let bal = R.stok;
      ev.forEach(x => { const xi = dayDiff(t0, x.d); pts.push([xi, bal]); bal = x.bal; pts.push([xi, bal]); });
      const kr = num(m.kritikStok), vals = pts.map(p => p[1]).concat([0, kr]);
      const lo = Math.min(...vals), hi = Math.max(...vals), Wd = 560, Hh = 120, pad = 6;
      const X = i => pad + (Wd - 2 * pad) * i / span, Y = v => Hh - pad - (Hh - 2 * pad) * (v - lo) / ((hi - lo) || 1);
      const path = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
      return `<h3>Stok bakiyesi (bugün → ${trDate(t1)})</h3><svg class="spark" viewBox="0 0 ${Wd} ${Hh}" preserveAspectRatio="none">
        <line class="zero" x1="0" x2="${Wd}" y1="${Y(0)}" y2="${Y(0)}"/>${kr ? `<line class="kr" x1="0" x2="${Wd}" y1="${Y(kr)}" y2="${Y(kr)}"/>` : ''}
        <path d="${path}" fill="none" stroke="#1f6feb" stroke-width="2"/></svg>
        <div class="legend"><span><i style="background:#1f6feb"></i>Bakiye</span><span><i style="background:#d4483b"></i>Sıfır</span>${kr ? '<span><i style="background:#b7791f"></i>Kritik seviye</span>' : ''}<span class="muted">en düşük: ${fmt(R.min, 2)} ${esc(m.birim)} (${trDate(R.minD)})</span></div>`;
    };
    const drawMoves = () => {
      const L = [...(S.stock || [])].sort((a, b) => b.tarih.localeCompare(a.tarih)).slice(0, 300);
      const tur = v => STOK_TURLERI.find(x => x.v === v)?.t || v;
      $('#hareket').innerHTML = L.length ? `<div class="tbl-wrap" style="max-height:420px"><table class="grid hover"><thead><tr><th>Tarih</th><th>Hareket</th><th>Malzeme</th><th class="r">Miktar</th><th>Durum</th><th>Tedarikçi</th><th>Not</th></tr></thead><tbody>
        ${L.map(x => { const m = mat(x.malzemeId); return `<tr data-mv="${x.id}"><td>${trDate(x.tarih)}</td><td>${esc(tur(x.tur))}</td><td>${esc(m?.ad || '(silinmiş)')}</td><td class="r">${fmt(x.miktar, 2)} ${esc(m?.birim || '')}</td>
          <td>${x.tur === 'giris' ? (x.durum === 'bekleniyor' ? `<span class="st-badge ${x.tarih < today() ? 'st-bad' : 'st-warn'}">${x.tarih < today() ? 'Gecikti' : 'Bekleniyor'}</span> <button class="btn sm" data-geldi="${x.id}">Teslim alındı</button>` : '<span class="st-badge st-ok">Teslim alındı</span>') : ''}</td>
          <td>${esc(x.tedarikci || '')}</td><td>${esc(x.not || '')}</td></tr>`; }).join('')}</tbody></table></div><p class="hint">Düzenlemek için satıra tıklayın.</p>`
        : '<div class="empty">Henüz stok hareketi yok. Başlamak için her malzeme için bir <b>sayım</b> girin.</div>';
    };

    /** Hareket formu */
    const moveForm = (x, preset = {}) => {
      const isNew = !x;
      const r = x ? clone(x) : { id: uid(), tarih: today(), malzemeId: '', tur: 'giris', miktar: '', durum: 'geldi', tedarikci: '', not: '', ...preset };
      if (!x && preset.malzemeId) r.tedarikci ||= mat(preset.malzemeId)?.tedarikci || '';
      const body = document.createElement('div');
      body.innerHTML = `<div class="form-grid g2">
        <label>Hareket<select data-f="tur">${STOK_TURLERI.map(t => `<option value="${t.v}">${t.t}</option>`).join('')}</select></label>
        <label>Malzeme<select data-f="malzemeId">${opts([...S.params.malzemeler].sort((a, b) => a.ad.localeCompare(b.ad, 'tr')), r.malzemeId, { label: m => `${m.ad} (${m.birim})` })}</select></label>
        <label>Tarih<input type="date" data-f="tarih"><small id="t-hint"></small></label>
        <label>Miktar<input type="number" step="any" min="0" data-f="miktar"><small id="m-hint"></small></label>
        <label class="giris-only">Durum<select data-f="durum"><option value="geldi">Teslim alındı</option><option value="bekleniyor">Sipariş verildi / bekleniyor</option></select></label>
        <label class="giris-only">Tedarikçi<input data-f="tedarikci"></label>
        <label class="full">Not<input data-f="not"></label></div>`;
      const upd = () => {
        $$('.giris-only', body).forEach(e => e.classList.toggle('hidden', r.tur !== 'giris'));
        $('#t-hint', body).textContent = r.tur === 'giris' && r.durum === 'bekleniyor' ? 'Beklenen teslim tarihi' : r.tur === 'sayim' ? 'Sayım, o günün sonundaki stoku belirler' : '';
        const R = proj[r.malzemeId];
        $('#m-hint', body).textContent = R ? `Şu anki hesaplanan stok: ${fmt(R.stok, 2)} ${R.m?.birim || ''}` : '';
      };
      bindForm(body, r, upd); upd();
      const mm = modal(isNew ? 'Stok hareketi ekle' : 'Stok hareketini düzenle', body, {
        onSave: async () => {
          if (!r.malzemeId) { toast('Malzeme seçin', 'err'); return false; }
          if (!r.tarih || r.miktar === '') { toast('Tarih ve miktar girin', 'err'); return false; }
          if (r.tur !== 'giris') delete r.durum;
          const i = S.stock.findIndex(y => y.id === r.id); if (i >= 0) S.stock[i] = r; else S.stock.push(r);
          await saveStock(r); toast('Kaydedildi', 'ok'); draw();
        }
      });
      if (!isNew) {
        const del = document.createElement('button'); del.className = 'btn danger left'; del.textContent = 'Sil';
        del.onclick = async () => { if (!(await confirmBox('Bu stok hareketi silinecek. Emin misiniz?'))) return; S.stock = S.stock.filter(y => y.id !== r.id); await DB.del('stock', r.id); mm.close(); draw(); };
        mm.el.closest('.modal').querySelector('.modal-foot').prepend(del);
      }
    };

    $$('[data-yeni]', el).forEach(b => b.onclick = () => moveForm(null, { tur: b.dataset.yeni }));
    $('#bildirim').onclick = e => {
      const b = e.target.closest('[data-siparis]'); if (!b) return;
      const m = mat(b.dataset.siparis), R = proj[m.id], tg = num(m.tedarikGun);
      moveForm(null, { tur: 'giris', durum: 'bekleniyor', malzemeId: m.id, miktar: +b.dataset.q, tarih: R.eksikD && R.eksikD > today() ? addDays(R.eksikD, -1) : addDays(today(), tg || 3) });
    };
    $('#tbl').onclick = e => {
      if (e.target.closest('input,a,button')) return;
      const tr = e.target.closest('tr.stk-row'); if (!tr) return;
      f.acik = f.acik === tr.dataset.id ? '' : tr.dataset.id; draw();
    };
    $('#tbl').onchange = async e => {
      const k = e.target.dataset.m; if (!k || !f.acik) return;
      const m = mat(f.acik); m[k] = e.target.type === 'number' ? (e.target.value === '' ? '' : num(e.target.value)) : e.target.value;
      await saveParams(); draw();
    };
    $('#hareket').onclick = async e => {
      const g = e.target.closest('[data-geldi]');
      if (g) { const x = S.stock.find(y => y.id === g.dataset.geldi); x.durum = 'geldi'; if (x.tarih > today()) x.tarih = today(); await saveStock(x); toast('Teslim alındı olarak işaretlendi', 'ok'); draw(); return; }
      const tr = e.target.closest('tr[data-mv]'); if (tr) moveForm(S.stock.find(y => y.id === tr.dataset.mv));
    };
    $('#f-tur').onchange = e => { f.tur = e.target.value; draw(); };
    $('#f-ara').oninput = debounce(e => { f.ara = e.target.value; draw(); }, 200);
    $('#f-sorun').onchange = e => { f.sorun = e.target.checked; draw(); };
    $('#f-hedef').onchange = async e => { G.stokHedefDahil = e.target.checked; await saveParams(); draw(); };
    $('#csv').onclick = () => {
      const rows = list().map(({ m, R }) => [m.ad, m.tur, m.birim, +R.stok.toFixed(3), num(m.kritikStok), +R.plan30.toFixed(3), +R.planAll.toFixed(3), +R.bekleyen.toFixed(3), +(R.son ?? R.stok).toFixed(3), status(R)[1], R.eksikD || '', num(m.tedarikGun)]);
      download(`stok_${today()}.csv`, toCSV(['Malzeme', 'Tür', 'Birim', 'Eldeki stok', 'Kritik seviye', '30 gün kullanım', 'Toplam planlanan', 'Bekleyen giriş', 'Plan sonu stok', 'Durum', 'İlk eksik tarihi', 'Tedarik süresi (gün)'], rows), 'text/csv');
    };
    draw();
  };
})();
