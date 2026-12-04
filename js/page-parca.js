/* ===== Parçalar: liste, detay (STP, katman dizilimi), teknik föy ===== */
(() => {
  const Pg = window.Pages || (window.Pages = {});

  Pg.parcalar = (el) => {
    const q = S.ui.parcaAra || '';
    el.innerHTML = pageHead('Parçalar', 'Parça kartları, 3D model, katman dizilimi ve planlanan hammadde', `<select id="f-proje" style="width:220px">${opts(S.projects, S.ui.parcaProje, { empty: 'Tüm projeler', label: projLabel })}</select><input class="search" id="ara" placeholder="Ara: kod, ad, proje" value="${esc(q)}"><button class="btn primary" id="yeni">+ Yeni parça</button>`) + `<div class="part-grid" id="grid"></div>`;
    const draw = () => {
      const s = ($('#ara').value || '').toLocaleLowerCase('tr');
      S.ui.parcaAra = $('#ara').value; S.ui.parcaProje = $('#f-proje').value;
      const list = S.parts.filter(p => (!S.ui.parcaProje || p.projeId === S.ui.parcaProje) && (!s || [p.kod, p.ad, projCode(p.projeId), project(p.projeId)?.ad].join(' ').toLocaleLowerCase('tr').includes(s))).sort((a, b) => (a.kod || '').localeCompare(b.kod || '', 'tr'));
      $('#grid').innerHTML = list.length ? list.map(p => {
        const pl = partPlan(p);
        const adet = S.prods.filter(x => x.parcaId === p.id).reduce((t, x) => t + num(x.adet), 0);
        return `<a class="part-card" href="#parca/${p.id}">
          <div class="thumb">${p.gorsel ? `<img src="${p.gorsel}" alt="">` : `<span>${p.stpAd ? 'Görsel yok' : 'STP yok'}</span>`}</div>
          <div class="pc-body"><div class="pc-kod">${esc(p.kod || '—')} ${p.projeId ? `<span class="proj-tag">${esc(projCode(p.projeId))}</span>` : ''}${isAssembly(p) ? ` <span class="badge mnt-b">Montaj · ${partComps(p).length} bileşen</span>` : ''}</div><div class="pc-ad">${esc(p.ad || 'İsimsiz parça')}</div>
          <div class="pc-meta"><span>${isAssembly(p) ? esc(partComps(p).map(b => (part(b.parcaId).kod || part(b.parcaId).ad) + (compQty(b) > 1 ? ' ×' + compQty(b) : '')).join(' + ')) : esc(nameOf(S.params.yontemler, p.yontemId, ''))}</span><span>${pl.agirlik ? '≈ ' + fmt(pl.agirlik, 2) + ' kg' : ''}</span></div>
          <div class="pc-nums"><span><b>${fmt(p.alan)}</b> m²</span><span><b>${(p.katmanlar || []).length}</b> katman</span><span><b>${fmt(adet, 0)}</b> üretildi</span><span><b>${money(pl.cost)}</b>/adet</span></div></div></a>`;
      }).join('') : `<div class="empty big">Henüz parça yok. “Yeni parça” ile başlayın.</div>`;
    };
    $('#ara').oninput = draw; $('#f-proje').onchange = draw; draw();
    $('#yeni').onclick = async () => {
      const pj = project(S.ui.parcaProje);
      const p = { id: uid(), projeId: pj?.id || '', kod: '', ad: 'Yeni parça', yontemId: '', alan: '', fire: '', recineId: '', recineOrani: '', katalizorId: '', katalizorOrani: '', jelkotId: '', jelkotGm2: '', sure: '', katmanlar: [], sarf: [], not: '', olusturma: today() };
      S.parts.push(p); await savePart(p); location.hash = '#parca/' + p.id;
    };
  };

  Pg.parca = (el, id) => {
    const p = part(id);
    if (!p) { el.innerHTML = pageHead('Parça bulunamadı') + '<a href="#parcalar">← Parçalara dön</a>'; return; }
    let viewer = null, disposed = false;
    p.alanKaynagi ||= 'elle';
    const save = debounce(() => savePart(p), 250);
    const P = S.params;
    const byTur = t => P.malzemeler.filter(m => m.tur === t);

    el.innerHTML = `<a class="back" href="#parcalar">← Parçalar</a>` + pageHead(`<span id="h-ad">${esc(partLabel(p))}</span>`, 'Parça kartı', `<a class="btn" href="#foy/${p.id}">🖨 Teknik föy</a><button class="btn danger" id="sil">Sil</button>`) + `
    <div class="layout-2">
      <section class="card">
        <h2>Genel bilgiler</h2>
        <div class="form-grid g2">
          <label>Parça türü<select data-f="montaj" id="tur-sel"><option value="">Tekil parça (kalıptan döküm)</option><option value="1">Montaj parçası (birden çok parçanın birleşimi)</option></select></label>
          <span class="only-montaj hint" style="align-self:end">Montaj parçasının kalıbı ve laminasyonu yoktur; bileşenleri aşağıda tanımlanır.</span>
          <label>Proje<span class="inp-btn"><select data-f="projeId">${opts(S.projects, null, { empty: '— proje seçilmedi —', label: projLabel })}</select><a class="btn sm" id="proje-git" title="Projeye git">→</a></span></label>
          <label>Parça kodu<input data-f="kod"></label>
          <label>Parça adı<input data-f="ad"></label>
          <label class="only-tekil">Üretim yöntemi<select data-f="yontemId">${opts(P.yontemler)}</select></label>
          <label class="only-tekil">Alan kaynağı<select data-f="alanKaynagi">${ALAN_KAYNAKLARI.map(x => `<option value="${x.v}">${esc(x.t)}</option>`).join('')}</select></label>
          <label class="only-tekil">Laminasyon alanı (m²)<input type="number" step="any" data-f="alan" id="alan-in"><small id="alan-not"></small></label>
          <label class="only-tekil">Fire oranı (%)<input type="number" step="any" data-f="fire" placeholder="varsayılan: ${fmt(P.genel.fireOrani)}"></label>
          <label class="only-tekil">Laminasyon süresi (saat/adet)<input type="number" step="any" data-f="sure"></label>
          <label class="only-tekil">Döküm süresi (saat/adet)<input type="number" step="any" min="0" data-f="dokumSaat" id="dokum-in"><small>Üretim planında parça üretiminin kaç saat süreceği; kalıp tamiri ve ayırıcı uygulaması bu sürenin içindedir (operatör bu sürede başka iş yapmaz)</small></label>
          <label class="only-tekil">Kür / kalıpta bekleme (saat)<input type="number" step="any" min="0" data-f="kurSaat" placeholder="boş: ertesi iş günü"><small>Dökümden sonra kalıptan çıkarma, trimleme ve kalıbın tekrar kullanımı için bekleme</small></label>
          <label class="only-tekil">Kalıp başına günlük üretim (adet/gün)<input type="number" step="any" min="0" data-f="gunlukAdet" id="gun-in"><small id="gun-not"></small></label>
          <label class="only-tekil">Ağırlık hedefi (kg)<input type="number" step="any" data-f="hedefKg"></label>
        </div>
        <h3 class="only-tekil">Reçine sistemi ve jelkot</h3>
        <div class="form-grid g2 only-tekil">
          <label>Reçine<select data-f="recineId">${opts(byTur('Reçine'), null, { empty: '— yok —' })}</select></label>
          <label>Reçine / elyaf oranı<input type="number" step="any" data-f="recineOrani" placeholder="otomatik (yönteme / elyafa göre)"><small>Boş bırakın: oran yönteme veya elyaf türüne göre otomatik seçilir</small></label>
          <label>Katalizör / sertleştirici<select data-f="katalizorId">${opts(byTur('Katalizör'), null, { empty: '— yok —' })}</select></label>
          <label>Katalizör oranı (%)<input type="number" step="any" data-f="katalizorOrani" placeholder="varsayılan: ${fmt(P.genel.katalizorOrani)}"></label>
          <label>Jelkot<select data-f="jelkotId">${opts(byTur('Jelkot'), null, { empty: '— yok —' })}</select></label>
          <label>Jelkot (g/m²)<input type="number" step="any" data-f="jelkotGm2" placeholder="varsayılan: ${fmt(P.genel.jelkotGm2)}"></label>
        </div>
        <label class="full">Notlar<textarea data-f="not" rows="2"></textarea></label>
      </section>

      <section class="card">
        <div class="card-head"><h2>3D model (STP)</h2>
          <div class="actions"><label class="btn sm primary"><input type="file" id="stp-in" accept=".stp,.step,.STP,.STEP" hidden>${p.stpAd ? 'Değiştir' : 'STP yükle'}</label></div></div>
        <div class="viewer-wrap">
          <div class="viewer" id="viewer">${p.gorsel ? `<img class="poster" src="${p.gorsel}" alt="">` : ''}<div class="v-msg" id="v-msg">${p.stpAd ? 'Model yükleniyor…' : 'STP / STEP dosyası yükleyin.<br><small>Dosya bu bilgisayarda saklanır.</small>'}</div></div>
          <div class="v-tools hidden" id="v-tools">
            <div class="seg" id="views"><button data-v="iso">İzometrik</button><button data-v="on">Ön</button><button data-v="ust">Üst</button><button data-v="sag">Sağ</button><button data-v="sol">Sol</button><button data-v="arka">Arka</button></div>
            <label class="chk"><input type="checkbox" id="t-edge" checked> Kenarlar</label>
            <label class="chk"><input type="checkbox" id="t-zup" checked> Z yukarı</label>
            <label class="chk"><input type="checkbox" id="t-single"> Tek renk <input type="color" id="t-color" value="#b9c3cf"></label>
            <span class="grow"></span>
            <button class="btn sm primary" id="snap">📷 Görseli parçaya kaydet</button>
            <button class="btn sm" id="png">⬇ PNG indir</button>
          </div>
        </div>
        <div class="metrics" id="metrics">${p.stpMeta ? metricsHtml(p.stpMeta, p.stpAd) : ''}</div>
      </section>
    </div>

    <section class="card only-montaj">
      <div class="card-head"><h2>Montaj bileşenleri</h2><span class="hint">Bu montajı oluşturan parçalar ve bir montaj için gereken adet. Montajın üretim kaydı girildiğinde her bileşenin üretim kaydı (döküm, trimleme ve kendi ek adımlarıyla) otomatik oluşturulur.</span></div>
      <div id="ed-bil"></div>
    </section>

    <section class="card">
      <div class="card-head only-tekil"><h2>Katman dizilimi</h2><span class="hint">1. katman kalıp yüzeyine (jelkot üzerine) gelir. Kapsam %: lokal takviyeler için alanın yüzdesi.</span></div>
      <div class="layup only-tekil">
        <div id="ed-kat"></div>
        <div class="stack" id="stack"></div>
      </div>
      <h3>Ek sarf malzemeleri (adet başına)</h3><p class="hint only-montaj">Montajda kullanılan cıvata, somun, yapıştırıcı, braket vb.</p>
      <div id="ed-sarf"></div>
    </section>

    <section class="card">
      <div class="card-head"><h2 id="ek-baslik">Ek üretim adımları</h2><span class="hint" id="ek-hint"></span></div>
      <div id="is-sure" class="only-tekil"></div>
      <div id="ed-ek"></div>
      <datalist id="ek-oneri">${EK_IS_ONERI.map(x => `<option>${esc(x)}</option>`).join('')}</datalist>
      <div id="ek-kontrol"></div>
    </section>

    <section class="card calc-card only-tekil"><div class="card-head"><h2>Otomatik malzeme hesabı (1 adet)</h2><span class="hint">Yüzey alanı × katman dizilimi → elyaf, reçine ve öngörülen parça ağırlığı</span></div><div id="hesap"></div></section>

    <div class="layout-2">
      <section class="card"><h2>Planlanan tüketim ve maliyet (1 adet, fire dahil)</h2><div id="plan"></div></section>
      <section class="card"><h2>Kalıplar ve üretim</h2><div id="iliski"></div></section>
    </div>`;

    let katEd = null;
    const refresh = () => { syncArea(); katEd?.refreshAll(); drawStack(); drawCalc(); drawPlan(); $('#h-ad').textContent = partLabel(p); };
    /** Alan kaynağı STP ise alanı modelden otomatik al */
    function syncArea() {
      const k = p.alanKaynagi || 'elle', mt = p.stpMeta, inp = $('#alan-in'), note = $('#alan-not');
      if (k !== 'elle' && mt) { const a = +(k === 'stp-yarim' ? mt.alanM2 / 2 : mt.alanM2).toFixed(4); if (num(p.alan) !== a) { p.alan = a; save(); } }
      inp.value = p.alan ?? '';
      inp.readOnly = k !== 'elle';
      note.textContent = k === 'elle' ? '' : (mt ? `STP toplam yüzey ${fmt(mt.alanM2, 3)} m²${k === 'stp-yarim' ? ' ÷ 2' : ''}` : 'STP modeli yüklenince otomatik dolar');
    }
    const projLink = () => { const a = $('#proje-git'); a.href = p.projeId ? '#proje/' + p.projeId : '#projeler'; };
    const setKind = () => { el.classList.toggle('is-montaj', isAssembly(p)); el.classList.toggle('is-tekil', !isAssembly(p)); };
    bindForm(el, p, k => {
      if (k === 'projeId') projLink();
      if (k === 'sure' || k === 'dokumSaat' || k === 'gunlukAdet') drawSure();
      if (k === 'montaj') {
        p.montaj = !!p.montaj; p.bilesenler ||= [];
        // tekil parçada birleştirme adımı olmaz
        if (!p.montaj && p.ekIsler.some(e => e.tur === 'birlesim')) { p.ekIsler = p.ekIsler.filter(e => e.tur !== 'birlesim'); toast('Birleştirme adımları kaldırıldı (yalnızca montaj parçalarında olur)'); }
        setKind(); drawEk(); drawRel();
      }
      save(); refresh();
    });
    $('#tur-sel').value = p.montaj ? '1' : '';
    setKind();
    projLink();

    const layerOf = r => partPlan(p).layers.find(l => l.L === r);
    const matOpts = () => [{ v: '', t: '— seçiniz —' }, ...P.malzemeler.filter(m => ['Elyaf', 'Core', 'Diğer', 'Sarf'].includes(m.tur)).map(m => ({ v: m.id, t: m.ad }))];
    katEd = rowEditor($('#ed-kat'), {
      rows: p.katmanlar, reorder: true, addLabel: 'Katman ekle', onChange: () => { save(); refresh(); },
      newRow: () => ({ id: uid(), malzemeId: '', kat: 1, aci: '', kapsam: 100, not: '' }),
      fields: [
        { key: 'malzemeId', label: 'Malzeme', type: 'select', options: matOpts, w: '30%' },
        { key: 'kat', label: 'Kat', type: 'number', w: '64px' },
        { key: 'aci', label: 'Yönelim', type: 'select', options: ACILAR },
        { key: 'kapsam', label: 'Kapsam %', type: 'number', w: '80px' },
        { key: 'm2', label: 'm²', type: 'calc', calc: r => { const l = layerOf(r); return l ? fmt(l.m2Net, 3) : '—'; } },
        { key: 'kg', label: 'Elyaf kg', type: 'calc', calc: r => { const l = layerOf(r); return l && l.kgNet ? fmt(l.kgNet, 3) : '—'; } },
        { key: 'rk', label: 'Reçine kg', type: 'calc', calc: r => { const l = layerOf(r); return l && l.resinNet ? fmt(l.resinNet, 3) : '—'; } },
        { key: 'tt', label: 'mm', type: 'calc', calc: r => { const l = layerOf(r); return l && l.t ? fmt(l.t, 2) : '—'; } },
        { key: 'not', label: 'Not' }
      ]
    });
    rowEditor($('#ed-sarf'), {
      rows: p.sarf, addLabel: 'Sarf ekle', onChange: () => { save(); refresh(); },
      newRow: () => ({ id: uid(), malzemeId: '', miktar: '' }),
      fields: [
        { key: 'malzemeId', label: 'Malzeme', type: 'select', options: () => [{ v: '', t: '— seçiniz —' }, ...P.malzemeler.map(m => ({ v: m.id, t: m.ad }))], w: '45%' },
        { key: 'miktar', label: 'Miktar', type: 'number' },
        { key: 'birim', label: 'Birim', type: 'calc', calc: r => esc(mat(r.malzemeId)?.birim || '') },
        { key: 'mal', label: 'Maliyet', type: 'calc', calc: r => money(num(r.miktar) * matPrice(r.malzemeId)) }
      ]
    });

    p.ekIsler ||= [];
    p.bilesenler ||= [];
    const trimG = num((S.params.uretimIsleri || []).find(x => x.k === 'trim')?.gecikme);
    const compOpts = () => [{ v: '', t: '— seçiniz —' }, ...S.parts.filter(x => x.id !== p.id && !isAssembly(x)).sort((a, b) => (a.kod || '').localeCompare(b.kod || '', 'tr')).map(x => ({ v: x.id, t: [x.projeId ? projCode(x.projeId) + ' ·' : '', partLabel(x)].filter(Boolean).join(' ') }))];
    rowEditor($('#ed-bil'), {
      rows: p.bilesenler, addLabel: 'Bileşen ekle', reorder: true, onChange: () => { save(); drawEk(); drawEkCheck(); },
      newRow: () => ({ id: uid(), parcaId: '', adet: 1 }),
      fields: [
        { key: 'parcaId', label: 'Parça', type: 'select', options: compOpts, w: '38%', rerender: true },
        { key: 'adet', label: 'Montaj başına adet', type: 'number', w: '110px' },
        { key: 'kalip', label: 'Kalıp', type: 'calc', calc: r => { const ms = S.molds.filter(m => m.parcaId === r.parcaId); return ms.length ? ms.map(m => `<a href="#kalip/${m.id}">${esc(m.kod || m.ad)}</a>${moldCopies(m) > 1 ? ` <span class="muted">(${moldCopies(m)} kalıp)</span>` : ''}`).join(', ') : r.parcaId ? '<span class="neg">kalıp yok</span>' : ''; } },
        { key: 'kap', label: 'Günlük üretim', type: 'calc', calc: r => r.parcaId ? fmt(partDailyCap(part(r.parcaId)) * moldCopies(S.molds.find(m => m.parcaId === r.parcaId)), 2) + ' /gün' : '' },
        { key: 'mal', label: 'Plan. birim maliyet', type: 'calc', calc: r => { const c = part(r.parcaId); return c ? money(partPlan(c).cost * compQty(r)) : ''; } }
      ],
      footer: rows => { const t = rows.reduce((s, r) => { const c = part(r.parcaId); return s + (c ? partPlan(c).cost * compQty(r) : 0); }, 0); return t ? `<tr><td colspan="5">Bileşenlerin planlanan hammaddesi (1 montaj)</td><td class="r">${money(t)}</td><td></td></tr>` : ''; }
    });
    const drawEkCheck = () => {
      const ch = isAssembly(p) ? assemblyCheck(p) : [];
      const used = usedInAssemblies(p.id);
      $('#ek-kontrol').innerHTML = (ch.length && S.prods.some(r => r.parcaId === p.id) ? `<h3>Bileşen durumu</h3><table class="grid"><thead><tr><th>Bileşen</th><th class="r">Montaj başına</th><th class="r">Gereken</th><th class="r">Üretilen / planlanan</th><th></th></tr></thead><tbody>
        ${ch.map(c => `<tr><td><a href="#parca/${c.comp.id}">${esc(partLabel(c.comp))}</a></td><td class="r">${fmt(compQty(c.b), 0)}</td><td class="r">${fmt(c.need, 0)}</td><td class="r">${fmt(c.have, 0)}</td><td>${c.ok ? '<span class="pos">✓ yeterli</span>' : `<span class="neg">${fmt(c.need - c.have, 0)} adet eksik</span>`}</td></tr>`).join('')}
        </tbody></table><p class="hint">Gereken = montaj kayıtlarındaki adet (sağlam + fire) × montaj başına adet. Üretilen / planlanan = bileşenin tüm üretim kayıtlarındaki sağlam adet.</p>` : '')
        + (used.length ? `<p class="hint">Bu parça şu montajlarda kullanılıyor: ${used.map(a => `<a href="#parca/${a.id}">${esc(partLabel(a))}</a>`).join(', ')}</p>` : '');
    };
    /** Standart işlerin bu parçadaki süreleri (saat/adet) */
    const drawSure = () => {
      p.isSure ||= {};
      const L = (S.params.uretimIsleri || []).filter(is => !inDokum(is));
      $('#dokum-in').placeholder = num(p.sure) ? `boş: laminasyon süresi (${fmt(p.sure, 2)})` : 'ör. 3';
      const ds = taskHours({ k: 'dokum' }, p), au = autoDailyCap(p);
      $('#gun-in').placeholder = `otomatik: ${fmt(au, 0)}`;
      $('#gun-not').innerHTML = `Boş bırakılırsa günlük mesai ÷ döküm süresi: ${fmt(gunlukSaat(), 2)} sa ÷ ${fmt(ds, 2)} sa = <b>${fmt(au, 0)} adet/gün</b>${num(p.gunlukAdet) ? ` · <span class="neg">elle ${fmt(p.gunlukAdet, 2)} girilmiş, otomatik hesap kullanılmıyor</span>` : ''}. Birden çok kalıpla üretimde kalıp sayısıyla çarpılır, ama günlük mesaiye sığan döküm sayısını aşmaz.`;
      $('#is-sure').innerHTML = `<h3 style="margin-top:0">Standart iş süreleri (saat/adet)</h3><div class="form-grid g4">${L.map(is => is.k === 'dokum'
        ? `<label>${esc(is.ad)}<input type="number" disabled value="${fmt(taskHours(is, p), 2)}"><small>yukarıdaki döküm süresi</small></label>`
        : `<label>${esc(is.ad)}<input type="number" step="any" min="0" data-is="${is.id}" value="${esc(p.isSure[is.id] ?? '')}" placeholder="varsayılan: ${fmt(num(is.saat) || 0.5, 2)}"></label>`).join('')}</div>
        <p class="hint">Üretim planı bu süreleri adet ile çarpar; işler sırayla ve atanan kişinin mesaisine göre yerleşir. Boş bırakılanlar Parametreler → İşlem listeleri'ndeki varsayılanı kullanır.</p><h3>Parçaya özel ek adımlar</h3>`;
    };
    $('#is-sure').onchange = e => { const k = e.target.dataset.is; if (!k) return; if (e.target.value === '') delete p.isSure[k]; else p.isSure[k] = num(e.target.value); save(); };
    drawSure();
    function drawEk() {
      const mnt = isAssembly(p);
      $('#ek-baslik').textContent = mnt ? 'Montaj adımları' : 'Ek üretim adımları';
      $('#ek-hint').textContent = mnt
        ? 'Bileşenler hazır olduktan sonra yapılan işler: birleştirme (cıvatalı / yapıştırma), braket yapıştırma, kontrol vb. Montajın her üretim kaydına otomatik eklenir ve Üretim Planı\'nda personele göre gösterilir.'
        : 'Döküm ve trimlemeden sonra bu parçaya özel yapılan işler: braket yapıştırma, insert, delik delme vb. Her üretim kaydına otomatik eklenir. Parçaları birleştirmek için ayrı bir montaj parçası tanımlayın (Parça türü: Montaj parçası).';
      const compSel = () => [{ v: '', t: 'Tüm bileşenler' }, ...partComps(p).map(b => ({ v: b.parcaId, t: partLabel(part(b.parcaId)) + (compQty(b) > 1 ? ' × ' + compQty(b) : '') }))];
      const isB = r => r.tur === 'birlesim';
      rowEditor($('#ed-ek'), {
        rows: p.ekIsler, addLabel: mnt ? 'Montaj adımı ekle' : 'Adım ekle', reorder: true, onChange: () => { save(); drawEkCheck(); refresh(); },
        newRow: () => mnt ? { id: uid(), tur: 'birlesim', sekil: 'civata', ad: '', bilesenId: '', gecikme: 0, personelId: '', sureAdet: '', renk: BIRLESIM_RENK, not: '' } : { id: uid(), tur: 'diger', ad: '', gecikme: 0, personelId: '', sureAdet: '', renk: EK_RENK, not: '' },
        fields: [
          { key: 'renk', label: 'Renk', type: 'color', w: '50px' },
          ...(mnt ? [{ key: 'tur', label: 'Tür', type: 'select', rerender: true, w: '130px', options: [{ v: 'birlesim', t: 'Birleştirme' }, { v: 'diger', t: 'Diğer iş' }], onSet: r => { r.renk = isB(r) ? BIRLESIM_RENK : EK_RENK; if (isB(r) && !r.sekil) r.sekil = 'civata'; } },
            { key: 'sekil', label: 'Birleştirme şekli', type: 'select', w: '130px', hide: r => !isB(r), options: BIRLESIM_SEKILLERI },
            { key: 'bilesenId', label: 'Birleştirilen', type: 'select', hide: r => !isB(r), options: compSel }] : []),
          { key: 'ad', label: 'Adım adı', ph: mnt ? 'boş: Birleştirme (şekil)' : 'ör. Braket yapıştırma', list: 'ek-oneri' },
          { key: 'gecikme', label: mnt ? 'Bileşenler hazır olduktan en az (iş günü)' : 'Dökümden en az (iş günü)', type: 'number', w: '120px' },
          { key: 'personelId', label: 'Varsayılan personel', type: 'select', options: () => [{ v: '', t: '— atanmadı —' }, ...S.params.personel.map(x => ({ v: x.id, t: x.ad }))] },
          { key: 'sureAdet', label: 'Süre (saat/adet)', type: 'number', w: '90px', ph: '0,5' },
          { key: 'not', label: 'Not' }
        ]
      });
      drawEkCheck();
    }
    drawEk();

    function drawStack() { $('#stack').innerHTML = stackSvg(p); }
    function drawPlan() {
      const pl = partPlan(p);
      const rows = Object.entries(pl.usage).map(([mid, q]) => { const m = mat(mid); return `<tr><td><i class="dot" style="background:${TUR_RENK[m?.tur] || '#999'}"></i>${esc(m?.ad || '(silinmiş)')}</td><td>${esc(m?.tur || '')}</td><td class="r">${fmt(q, 3)} ${esc(m?.birim || '')}</td><td class="r">${money(q * matPrice(mid))}</td></tr>`; }).join('');
      const lab = num(p.sure) * defaultRate();
      $('#plan').innerHTML = `<div class="tbl-wrap"><table class="grid"><thead><tr><th>Malzeme</th><th>Tür</th><th class="r">Miktar</th><th class="r">Maliyet</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="4" class="empty">${isAssembly(p) ? 'Montaj sarfı (cıvata, yapıştırıcı vb.) girilmemiş. Bileşenlerin hammaddesi kendi üretim kayıtlarında hesaplanır.' : 'Alan, katman ve reçine bilgisi girin'}</td></tr>`}</tbody>
        <tfoot><tr><td colspan="3">Hammadde maliyeti</td><td class="r">${money(pl.cost)}</td></tr>
        ${lab ? `<tr><td colspan="3">İşçilik (${fmt(p.sure)} sa × varsayılan ücret)</td><td class="r">${money(lab)}</td></tr><tr><td colspan="3"><b>Tahmini birim maliyet</b></td><td class="r"><b>${money(pl.cost + lab)}</b></td></tr>` : ''}</tfoot></table></div>
        <p class="hint">Fire payı %${fmt(pl.fire * 100)} dahildir. Üretim kaydında “Plana göre doldur” bu miktarları adetle çarparak getirir.</p>`;
    }
    function drawCalc() {
      const pl = partPlan(p), hedef = num(p.hedefKg);
      const warn = [];
      if (!num(p.alan)) warn.push('Laminasyon alanı yok — STP yükleyin veya alanı girin.');
      if (!pl.layers.length) warn.push('Katman dizilimi boş — aşağıdan katman ekleyin.');
      pl.layers.forEach((l, i) => { if (l.m && l.m.tur === 'Elyaf' && !num(l.m.alanAgirligi)) warn.push(`${i + 1}. katman (${l.m.ad}) için Parametreler'de alan ağırlığı (g/m²) girilmemiş.`); });
      if (pl.fiberNet && !p.recineId) warn.push('Reçine malzemesi seçilmedi — reçine miktarı hesaplanıyor ama maliyete eklenmiyor.');
      const ros = [...new Set(pl.layers.filter(l => l.ro != null).map(l => `${fmt(l.ro, 2)} (${l.roSrc})`))];
      $('#hesap').innerHTML = `${warn.length ? `<div class="warn">${warn.map(esc).join('<br>')}</div>` : ''}
        <div class="calc-grid">
          <div class="cg"><span>Laminasyon alanı</span><b>${fmt(pl.alan, 3)} m²</b></div>
          <div class="cg"><span>Elyaf</span><b>${fmt(pl.fiberNet, 3)} kg</b></div>
          <div class="cg"><span>Reçine</span><b>${fmt(pl.resinNet, 3)} kg</b></div>
          <div class="cg"><span>Katalizör</span><b>${fmt(pl.catNet, 3)} kg</b></div>
          <div class="cg"><span>Jelkot</span><b>${fmt(pl.jelNet, 3)} kg</b></div>
          ${pl.coreNet ? `<div class="cg"><span>Core / diğer</span><b>${fmt(pl.coreNet, 3)} kg</b></div>` : ''}
          <div class="cg"><span>Laminat kalınlığı</span><b>≈ ${fmt(pl.thick, 2)} mm</b></div>
          <div class="cg"><span>Elyaf ağırlık oranı</span><b>%${fmt(pl.wf * 100, 0)}</b></div>
          <div class="cg big"><span>Öngörülen parça ağırlığı</span><b>${fmt(pl.agirlik, 2)} kg</b>${hedef ? `<small class="${pl.agirlik > hedef ? 'neg' : 'pos'}">hedef ${fmt(hedef, 2)} kg · ${pl.agirlik >= hedef ? '+' : ''}${fmt((pl.agirlik / hedef - 1) * 100, 1)}%</small>` : ''}</div>
        </div>
        <div class="tbl-wrap"><table class="grid"><thead><tr><th>#</th><th>Malzeme</th><th class="r">Kat</th><th class="r">Alan m²</th><th class="r">Elyaf kg</th><th class="r">Reçine oranı</th><th class="r">Reçine kg</th><th class="r">Kalınlık mm</th></tr></thead>
        <tbody>${pl.layers.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.m?.ad || '—')}</td><td class="r">${fmt(l.kat)}</td><td class="r">${fmt(l.m2Net, 3)}</td><td class="r">${l.kgNet ? fmt(l.kgNet, 3) : '—'}</td><td class="r">${l.ro != null ? fmt(l.ro, 2) : '—'}</td><td class="r">${l.resinNet ? fmt(l.resinNet, 3) : '—'}</td><td class="r">${l.t ? fmt(l.t, 2) : '—'}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">Katman yok</td></tr>'}</tbody>
        <tfoot><tr><td colspan="4">Toplam (net, fire hariç)</td><td class="r">${fmt(pl.fiberNet, 3)}</td><td></td><td class="r">${fmt(pl.resinNet, 3)}</td><td class="r">${fmt(pl.thick, 2)}</td></tr></tfoot></table></div>
        <p class="hint">Elyaf = alan × kapsam × kat × alan ağırlığı · Reçine = elyaf × reçine/elyaf oranı${ros.length ? ' (kullanılan: ' + esc(ros.join(', ')) + ')' : ''} · Katalizör = reçine × %${fmt(pick(p.katalizorOrani, S.params.genel.katalizorOrani), 1)} · Jelkot = alan × ${fmt(pick(p.jelkotGm2, S.params.genel.jelkotGm2), 0)} g/m².
        Öngörülen ağırlık fire hariç, parçada kalan malzemedir; kalınlık jelkot ve lokal takviyeler dahil en kalın bölge için, boşluksuz laminat kabulüyle hesaplanır.</p>`;
    }
    function drawRel() {
      const ms = S.molds.filter(m => m.parcaId === p.id);
      const ps = S.prods.filter(x => x.parcaId === p.id);
      const adet = ps.reduce((s, x) => s + num(x.adet), 0), fire = ps.reduce((s, x) => s + num(x.fireAdet), 0);
      const son = ps.map(x => x.tarih).sort().pop();
      if (isAssembly(p)) {
        const sch = prodSchedule(p.id), nx = sch.find(x => x.bit >= today());
        $('#iliski').innerHTML = `<div class="stat-row"><div class="stat"><b>${fmt(adet, 0)}</b><span>Sağlam montaj</span></div><div class="stat"><b>${fmt(fire, 0)}</b><span>Fire</span></div><div class="stat"><b>${ps.length}</b><span>Üretim kaydı</span></div><div class="stat"><b>${son ? trDate(son) : '—'}</b><span>Son üretim</span></div></div>
          <h3>Bileşenler</h3>${partComps(p).length ? `<ul class="links">${partComps(p).map(b => { const c = part(b.parcaId); return `<li><a href="#parca/${c.id}">${esc(partLabel(c))}</a> × ${fmt(compQty(b), 0)} ${S.molds.filter(m => m.parcaId === c.id).map(m => `<span class="muted">· ${esc(m.kod || m.ad)}</span>`).join(' ')}</li>`; }).join('')}</ul>` : '<p class="muted">Henüz bileşen eklenmedi.</p>'}
          ${nx ? `<p>Planlı montaj: <b>${trDate(nx.bas)} – ${trDate(sch[sch.length - 1].bit)}</b></p>` : ''}`;
        return;
      }
      $('#iliski').innerHTML = `<div class="stat-row"><div class="stat"><b>${fmt(adet, 0)}</b><span>Sağlam adet</span></div><div class="stat"><b>${fmt(fire, 0)}</b><span>Fire adet</span></div><div class="stat"><b>${ps.length}</b><span>Üretim kaydı</span></div><div class="stat"><b>${son ? trDate(son) : '—'}</b><span>Son üretim</span></div></div>
      <h3>Kalıplar</h3>${ms.length ? `<ul class="links">${ms.map(m => `<li><a href="#kalip/${m.id}">${esc(moldLabel(m))}</a> <span class="badge">${esc(m.durum || '')}</span> <span class="muted">${fmt(moldUse(m.id), 0)} kullanım</span>${(m.plan || []).length ? ' ' + qcBadge(m) : ''}</li>`).join('')}</ul>${(() => { const u = partSample(p.id), sch = prodSchedule(p.id), nx = sch.find(x => x.bit >= today());
          return (u ? `<p>Numune parça: <b>${trDate(u.bas)}</b>${stepDone(u) ? ' <span class="pos">✓</span>' : ''}</p>` : '') + (nx ? `<p>Planlı üretim: <b>${trDate(nx.bas)} – ${trDate(sch[sch.length - 1].bit)}</b> <span class="muted">(${fmt(sch.filter(x => x.bit >= today()).reduce((t, x) => t + x.qty, 0), 0)} adet)</span></p>` : ''); })()}` : '<p class="muted">Bu parçaya bağlı kalıp yok.</p>'}
      <button class="btn sm" id="yeni-kalip">+ Bu parça için kalıp oluştur</button>`;
      $('#yeni-kalip').onclick = async () => { const m = newMold(p.id); S.molds.push(m); await saveMold(m); location.hash = '#kalip/' + m.id; };
    }
    refresh(); drawRel();

    $('#sil').onclick = async () => {
      if (!(await confirmBox(`"${partLabel(p)}" parçası ve STP dosyası silinecek. Üretim kayıtları silinmez. Emin misiniz?`))) return;
      S.parts = S.parts.filter(x => x.id !== p.id); await DB.del('parts', p.id); await DB.del('files', p.id);
      toast('Parça silindi'); location.hash = '#parcalar';
    };

    /* ---- STP ---- */
    const msg = (t, err) => { const m = $('#v-msg'); if (m) { m.innerHTML = t; m.classList.toggle('err', !!err); m.classList.toggle('hidden', !t); } };
    async function showModel(buffer) {
      try {
        msg('3D kütüphaneler yükleniyor…');
        if (!viewer) { viewer = await STP.createViewer($('#viewer')); if (disposed) { viewer.dispose(); return; } }
        msg('Model işleniyor… (büyük dosyalarda biraz sürebilir)');
        await new Promise(r => setTimeout(r, 30));
        const res = await STP.parse(buffer);
        if (disposed) return;
        const mt = viewer.build(res);
        $('.poster', el)?.remove();
        msg('');
        $('#v-tools').classList.remove('hidden');
        p.stpMeta = mt; save();
        $('#metrics').innerHTML = metricsHtml(mt, p.stpAd);
        refresh();
        return mt;
      } catch (e) { console.error(e); msg('⚠ ' + esc(e.message || e), true); }
    }
    $('#stp-in').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const buf = await f.arrayBuffer();
      p.stpAd = f.name; p.stpBoyut = f.size;
      await DB.put('files', { id: p.id, name: f.name, size: f.size, data: buf });
      await savePart(p);
      const mt = await showModel(buf.slice(0));
      if (mt) {
        p.gorsel = viewer.snapshot(800, 600, 'image/jpeg', 0.88); await savePart(p);
        toast('Model yüklendi, görsel parçaya kaydedildi', 'ok');
        if ((!p.alanKaynagi || p.alanKaynagi === 'elle') && !num(p.alan)) {
          p.alanKaynagi = 'stp-yarim'; $('[data-f="alanKaynagi"]', el).value = 'stp-yarim'; refresh(); await savePart(p);
          toast('Laminasyon alanı modelden alındı (toplam yüzeyin yarısı). Model tek yüzeyse “Alan kaynağı”nı değiştirin.');
        }
      }
      e.target.value = '';
    };
    $('#views').onclick = e => { const b = e.target.closest('[data-v]'); if (b) viewer?.view(b.dataset.v); };
    $('#t-edge').onchange = e => viewer?.setEdges(e.target.checked);
    $('#t-zup').onchange = e => viewer?.setZUp(e.target.checked);
    $('#t-single').onchange = e => viewer?.setSingleColor(e.target.checked, $('#t-color').value);
    $('#t-color').oninput = e => { $('#t-single').checked = true; viewer?.setSingleColor(true, e.target.value); };
    $('#snap').onclick = async () => { p.gorsel = viewer.snapshot(800, 600, 'image/jpeg', 0.88); await savePart(p); toast('Görünüm parça görseli olarak kaydedildi', 'ok'); };
    $('#png').onclick = () => { const u = viewer.snapshot(1920, 1440, 'image/png'); fetch(u).then(r => r.blob()).then(b => download(`${p.kod || 'parca'}_gorsel.png`, b)); };

    if (p.stpAd) DB.get('files', p.id).then(f => { if (f && !disposed) showModel(f.data); else if (!f) msg('STP dosyası bulunamadı, yeniden yükleyin.', true); });

    return () => { disposed = true; viewer?.dispose(); el.classList.remove('is-montaj', 'is-tekil'); };
  };

  function metricsHtml(m, ad) {
    return `<div class="mgrid">
      <div><span>Dosya</span><b title="${esc(ad || '')}">${esc(ad || '—')}</b></div>
      <div><span>Boyutlar (X × Y × Z)</span><b>${fmt(m.x, 1)} × ${fmt(m.y, 1)} × ${fmt(m.z, 1)} mm</b></div>
      <div><span>Toplam yüzey alanı</span><b>${fmt(m.alanM2, 3)} m²</b></div>
      <div><span>Hacim (kapalı katıysa)</span><b>${fmt(m.hacimCm3, 1)} cm³</b></div>
      <div><span>Gövde / üçgen</span><b>${fmt(m.govde, 0)} / ${fmt(m.ucgen, 0)}</b></div>
    </div>`;
  }

  /** Katman dizilimi kesit görseli */
  function stackSvg(p) {
    const pl = partPlan(p);
    const items = [];
    if (p.jelkotId) items.push({ label: `Jelkot · ${fmt(num(p.jelkotGm2 || S.params.genel.jelkotGm2), 0)} g/m²`, color: TUR_RENK.Jelkot, h: 16 });
    pl.layers.forEach((l, i) => {
      if (!l.m) return;
      const angle = l.L.aci ? ' · ' + l.L.aci : '';
      const kap = num(l.L.kapsam === '' || l.L.kapsam == null ? 100 : l.L.kapsam);
      for (let k = 0; k < Math.max(1, Math.min(l.kat, 12)); k++)
        items.push({ label: k === 0 ? `${i + 1}. ${l.m.ad}${l.kat > 1 ? ' ×' + fmt(l.kat, 0) : ''}${angle}${kap < 100 ? ' · %' + fmt(kap) + ' alan' : ''}` : '', color: TUR_RENK[l.m.tur] || '#999', h: l.m.tur === 'Core' ? 34 : Math.max(16, Math.min(24, (l.t / Math.max(1, l.kat)) * 14 || 16)), partial: kap < 100, angle: l.L.aci, group: i });
    });
    if (!items.length) return '<div class="empty">Katman eklendikçe kesit burada görünür</div>';
    const W = 420; let y = 30; let g = `<text x="10" y="18" class="ax">Kalıp yüzeyi ▼</text><rect x="10" y="22" width="150" height="6" fill="#6b7785" rx="1"/>`;
    items.forEach((it, idx) => {
      const w = it.partial ? 90 : 150;
      const pat = /45/.test(it.angle || '') ? 'url(#p45)' : /90/.test(it.angle || '') ? 'url(#p90)' : '';
      g += `<rect x="10" y="${y}" width="${w}" height="${it.h - 1.5}" fill="${it.color}" rx="1.5" opacity="${0.75 + 0.25 * ((idx % 2))}"/>`;
      if (pat) g += `<rect x="10" y="${y}" width="${w}" height="${it.h - 1.5}" fill="${pat}" rx="1.5"/>`;
      if (it.label) g += `<text x="172" y="${y + Math.min(it.h, 14) - 2}" class="lbl">${esc(it.label)}</text>`;
      y += it.h;
    });
    g += `<text x="10" y="${y + 16}" class="ax">Toplam kalınlık ≈ ${fmt(pl.thick, 2)} mm · Öngörülen ağırlık ≈ ${fmt(pl.agirlik, 2)} kg</text>`;
    return `<svg viewBox="0 0 ${W} ${y + 26}" width="100%" style="max-width:${W}px"><defs>
      <pattern id="p45" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,.45)" stroke-width="1.5"/></pattern>
      <pattern id="p90" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 3h6M3 0v6" stroke="rgba(255,255,255,.4)" stroke-width="1"/></pattern></defs>${g}</svg>`;
  }
  window.stackSvg = stackSvg;

  /* ---- Teknik föy (yazdırma) ---- */
  Pg.foy = (el, id) => {
    const p = part(id);
    if (!p) { el.innerHTML = pageHead('Parça bulunamadı'); return; }
    const P = S.params, pl = partPlan(p);
    const ms = S.molds.filter(m => m.parcaId === p.id);
    el.innerHTML = `<div class="no-print btn-row"><a class="btn" href="#parca/${p.id}">← Parça kartına dön</a><button class="btn primary" onclick="window.print()">🖨 Yazdır / PDF</button></div>
    <article class="sheet">
      <header class="sheet-head"><div><div class="muted">${esc(P.genel.firma || '')}</div><h1>Parça Teknik Föyü</h1></div><div class="r"><div><b>${esc(p.kod || '')}</b></div><div>${trDate(today())}</div></div></header>
      <div class="sheet-top">
        <div class="sheet-img">${p.gorsel ? `<img src="${p.gorsel}" alt="">` : '<div class="empty">Görsel yok</div>'}</div>
        <table class="kv">
          <tr><th>Proje</th><td>${esc(projLabel(project(p.projeId)))}</td></tr>
          <tr><th>Parça</th><td>${esc(partLabel(p))}</td></tr>
          <tr><th>Yöntem</th><td>${esc(nameOf(P.yontemler, p.yontemId))}</td></tr>
          <tr><th>Laminasyon alanı</th><td>${fmt(p.alan, 3)} m²</td></tr>
          ${p.stpMeta ? `<tr><th>Boyutlar</th><td>${fmt(p.stpMeta.x, 0)} × ${fmt(p.stpMeta.y, 0)} × ${fmt(p.stpMeta.z, 0)} mm</td></tr>` : ''}
          <tr><th>Reçine</th><td>${esc(nameOf(P.malzemeler, p.recineId))} · oran ${fmt(num(p.recineOrani === '' ? P.genel.recineOrani : p.recineOrani))}</td></tr>
          <tr><th>Jelkot</th><td>${esc(nameOf(P.malzemeler, p.jelkotId))}</td></tr>
          <tr><th>Elyaf / reçine</th><td>${fmt(pl.fiberNet, 2)} kg / ${fmt(pl.resinNet, 2)} kg</td></tr>
          <tr><th>Kalınlık</th><td>≈ ${fmt(pl.thick, 2)} mm</td></tr>
          <tr><th>Öngörülen ağırlık</th><td><b>${fmt(pl.agirlik, 2)} kg</b>${num(p.hedefKg) ? ` (hedef ${fmt(p.hedefKg, 2)} kg)` : ''}</td></tr>
          <tr><th>Kalıplar</th><td>${ms.map(m => esc(moldLabel(m))).join(', ') || '—'}</td></tr>
        </table>
      </div>
      <h2>Katman dizilimi</h2>
      <div class="sheet-layup">
        <table class="grid"><thead><tr><th>#</th><th>Malzeme</th><th class="r">Kat</th><th>Yönelim</th><th class="r">Kapsam</th><th class="r">m²</th><th class="r">kg</th><th>Not</th></tr></thead>
        <tbody>${pl.layers.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.m?.ad || '—')}</td><td class="r">${fmt(l.kat)}</td><td>${esc(l.L.aci || '')}</td><td class="r">%${fmt(l.L.kapsam === '' || l.L.kapsam == null ? 100 : l.L.kapsam)}</td><td class="r">${fmt(l.m2, 3)}</td><td class="r">${l.kg ? fmt(l.kg, 3) : '—'}</td><td>${esc(l.L.not || '')}</td></tr>`).join('')}</tbody></table>
        <div>${stackSvg(p)}</div>
      </div>
      <h2>Planlanan hammadde (1 adet, fire %${fmt(pl.fire * 100)} dahil)</h2>
      <table class="grid"><thead><tr><th>Malzeme</th><th>Tür</th><th class="r">Miktar</th></tr></thead>
      <tbody>${Object.entries(pl.usage).map(([mid, q]) => `<tr><td>${esc(mat(mid)?.ad || '')}</td><td>${esc(mat(mid)?.tur || '')}</td><td class="r">${fmt(q, 3)} ${esc(mat(mid)?.birim || '')}</td></tr>`).join('')}</tbody></table>
      ${p.not ? `<h2>Notlar</h2><p>${esc(p.not)}</p>` : ''}
      <footer class="sign"><div>Hazırlayan</div><div>Kontrol</div><div>Onay</div></footer>
    </article>`;
  };
})();

function newMold(parcaId = '') {
  return { id: uid(), kod: '', ad: 'Yeni kalıp', parcaId, projeId: '', tip: 'mdf', durum: 'Tasarım', malzemeTanim: '', baslangic: today(), omur: '', not: '', malzeme: [], plan: [], parcali: false, segmentler: [] };
}
