/* ===== Parametreler sayfası ===== */
(window.Pages || (window.Pages = {})).parametreler = (el) => {
  const P = S.params;
  const save = debounce(async () => { await saveParams(); $('#firma-adi').textContent = P.genel.firma || ''; flash(); }, 250);
  const flash = () => { const s = $('#save-state'); if (s) { s.textContent = 'Kaydedildi ✓'; s.classList.add('ok'); clearTimeout(flash.t); flash.t = setTimeout(() => { s.textContent = 'Değişiklikler otomatik kaydedilir'; s.classList.remove('ok'); }, 1500); } };

  const missingPrice = P.malzemeler.filter(m => !num(m.fiyat)).length;

  el.innerHTML = pageHead('Parametreler', 'Tüm hesaplarda kullanılan sabitler, listeler ve birim fiyatlar', `<span id="save-state" class="save-state">Değişiklikler otomatik kaydedilir</span>`) + `
  <div class="tabs" id="ptabs">
    <button data-t="genel" class="on">Genel</button>
    <button data-t="pb">Para birimleri</button>
    <button data-t="malz">Hammaddeler</button>
    <button data-t="tezgah">CNC tezgahları</button>
    <button data-t="pers">Personel</button>
    <button data-t="liste">İşlem listeleri</button>
    <button data-t="veri">Veri / Yedek</button>
  </div>

  <section class="card tab" data-tab="genel">
    <h2>Genel ayarlar</h2>
    <div class="form-grid">
      <label>Firma adı<input data-f="firma"></label>
      <label>Varsayılan işçilik saat ücreti<span class="inp-btn"><input type="number" step="any" data-f="iscilikUcreti"><select data-f="iscilikPB" class="pb-sel" style="width:90px"></select></span><small>Personele özel ücret yoksa kullanılır</small></label>
      <label>Varsayılan fire oranı (%)<input type="number" step="any" data-f="fireOrani"><small>Elyaf/jelkot kesim ve taşma payı</small></label>
      <label>Yedek reçine / elyaf oranı<input type="number" step="any" data-f="recineOrani"><small>Yöntemde ve elyafta oran yoksa kullanılır</small></label>
      <label>Katalizör oranı (reçinenin %'si)<input type="number" step="any" data-f="katalizorOrani"></label>
      <label>Jelkot sarfiyatı (g/m²)<input type="number" step="any" data-f="jelkotGm2"></label>
      <label>Kalıp başına günlük üretim (adet/gün)<input type="number" step="any" min="0" data-f="gunlukUretim"><small>Parçada ayrıca girilmemişse kullanılır; kullanılan kalıp sayısıyla çarpılır</small></label>
    </div>
    <p class="hint">Bu değerler parça kartında ayrıca belirtilmediği sürece varsayılan olarak kullanılır.</p>
  </section>

  <section class="card tab hidden" data-tab="pb">
    <h2>Para birimleri ve kurlar</h2>
    <div id="pb-warn"></div>
    <div class="form-grid">
      <label>Temel para birimi<select id="temel-pb"></select><small>Tüm maliyetler içeride bu birimde toplanır</small></label>
      <label>Gösterim para birimi<select id="gos-pb"></select><small>Ekranda ve raporlarda gösterilecek birim (sol menüden de değiştirilebilir)</small></label>
    </div>
    <p class="hint"><b>Kur</b>: 1 birim dövizin kaç temel para birimi ettiği (ör. 1 EUR = 48,50 TRY). Kurlar elle girilir; kuru güncellediğinizde tüm maliyetler yeni kurla hesaplanır.</p>
    <div id="ed-pb"></div>
  </section>

  <section class="card tab hidden" data-tab="malz">
    <h2>Hammaddeler ve birim fiyatlar</h2>
    ${missingPrice ? `<div class="warn">${missingPrice} malzemenin birim fiyatı girilmemiş — maliyet raporları eksik çıkar.</div>` : ''}
    <p class="hint">Parça yüzey alanından otomatik hesap için: <b>Alan ağırlığı</b> (g/m²) elyafta m² → kg dönüşümü, core'da ağırlık için; <b>Yoğunluk</b> (g/cm³) laminat kalınlığı hesabı için (cam ≈ 2,55 · karbon ≈ 1,78 · reçine ≈ 1,1–1,2);
    <b>Reçine oranı</b> elyafın el yatırmasında ihtiyaç duyduğu reçine/elyaf ağırlık oranıdır (mat ≈ 2,3 · dokuma ≈ 1,0). <b>Kalınlık</b> sadece core gibi sabit kalınlıklı malzemelerde girilir; elyafta boş bırakılırsa otomatik hesaplanır. Fiyat, seçilen birim başınadır.</p>
    <div id="ed-malz"></div>
  </section>

  <section class="card tab hidden" data-tab="tezgah">
    <h2>CNC tezgahları</h2>
    <p class="hint">Saat ücreti; enerji, amortisman, takım ve operatör dahil tezgah saat maliyetidir.</p>
    <div id="ed-tezgah"></div>
  </section>

  <section class="card tab hidden" data-tab="pers">
    <h2>Personel</h2>
    <div id="ed-pers"></div>
  </section>

  <section class="card tab hidden" data-tab="liste">
    <div class="cols3">
      <div><h2>CNC işlem türleri</h2><div id="ed-cnc"></div></div>
      <div><h2>Kalıp el işçiliği türleri</h2><div id="ed-el"></div></div>
      <div><h2>Üretim yöntemleri</h2><p class="hint">Reçine/elyaf oranı girilen yöntemlerde (infüzyon, RTM…) bu oran tüm elyaflara uygulanır; boş bırakılırsa (el yatırması) her elyafın kendi oranı kullanılır.</p><div id="ed-yon"></div></div>
    </div>
    <h2 style="margin-top:22px">Üretim kayıtlarındaki standart işler</h2>
    <p class="hint">Her üretim kaydına bu işler eklenir ve Üretim Planı'nda personele göre paralel gösterilir. İşler her döküm partisinde bu sırayla yapılır (önceki iş bitmeden sonraki başlamaz). <b>Süre</b>: adet başına saat (parça kartında parçaya özel değiştirilebilir; döküm süresi parça kartından gelir). Dökümden sonraki işler kür bitince başlar. <b>Gecikme</b>: dökümden en az kaç iş günü sonra yapılacağı (0 = beklemeden). <b>Varsayılan personel</b> yeni kayıtlarda otomatik seçilir. “Parça dökümü” işinin personeli kaydın operatörüdür.</p>
    <div id="ed-uis"></div>
  </section>

  <section class="card tab hidden" data-tab="veri">
    <h2>Veri yönetimi</h2>
    <div class="stat-row">
      <div class="stat"><b>${S.projects.length}</b><span>Proje</span></div>
      <div class="stat"><b>${S.parts.length}</b><span>Parça</span></div>
      <div class="stat"><b>${S.molds.length}</b><span>Kalıp</span></div>
      <div class="stat"><b>${S.prods.length}</b><span>Üretim kaydı</span></div>
    </div>
    <div class="btn-row">
      <button class="btn primary" id="b-yedek">⬇ Yedek al (JSON)</button>
      <label class="btn"><input type="file" id="f-yedek" accept=".json" hidden>⬆ Yedekten geri yükle</label>
      <button class="btn" id="b-ornek">Örnek veri yükle</button>
      <button class="btn danger" id="b-sil">Tüm veriyi sil</button>
    </div>
    <label class="chk"><input type="checkbox" id="c-stp" checked> Yedeğe STP dosyalarını da ekle (dosya boyutu büyür)</label>
    <p class="hint">Veriler bu tarayıcının yerel veritabanında tutulur. Başka bilgisayara taşımak veya güvenceye almak için düzenli yedek alın. Geri yükleme mevcut verinin yerine geçer.</p>
  </section>`;

  // sekmeler
  $('#ptabs').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#ptabs button').forEach(x => x.classList.toggle('on', x === b));
    $$('.tab', el).forEach(s => s.classList.toggle('hidden', s.dataset.tab !== b.dataset.t));
    S.ui.paramTab = b.dataset.t;
  };
  if (S.ui.paramTab) $(`#ptabs [data-t="${S.ui.paramTab}"]`)?.click();

  const fillPbSelects = () => {
    $$('.pb-sel', el).forEach(s => { s.innerHTML = optsStr(curList().map(c => c.kod), P.genel[s.dataset.f]); });
    $('#temel-pb').innerHTML = optsStr(curList().map(c => c.kod), baseCode());
    $('#gos-pb').innerHTML = optsStr(curList().map(c => c.kod), dispCode());
    const miss = missingRates();
    $('#pb-warn').innerHTML = miss.length ? `<div class="warn">Kullanımda olan ancak kuru girilmemiş para birimleri: <b>${esc(miss.join(', '))}</b> — bu birimlerdeki tutarlar 0 hesaplanır.</div>` : '';
  };
  fillPbSelects();
  bindForm($('[data-tab="genel"]', el), P.genel, save);
  $('#gos-pb').onchange = e => { P.genel.gosterimPB = e.target.value; save(); syncCurSwitch(); eds.forEach(x => x.render()); };
  $('#temel-pb').onchange = e => {
    const nb = e.target.value, f = rateOf(nb), ob = baseCode();
    if (!f) { toast(nb + ' için önce kur girin', 'err'); e.target.value = ob; return; }
    // kurları yeni temel birime göre yeniden hesapla
    curList().forEach(c => { const old = c.kod === ob ? 1 : num(c.kur); c.kur = c.kod === nb ? 1 : (old ? +(old / f).toFixed(6) : ''); });
    P.genel.temelPB = nb; save(); pbEd.render(); fillPbSelects(); syncCurSwitch(); eds.forEach(x => x.render());
  };

  const pbField = { key: 'pb', label: 'Para b.', type: 'select', options: () => curOpts(), w: '84px' };
  const eds = [];
  const pbEd = rowEditor($('#ed-pb'), {
    rows: P.dovizler, addLabel: 'Para birimi ekle',
    onChange: () => { save(); fillPbSelects(); eds.forEach(x => x.render()); syncCurSwitch(); },
    newRow: () => ({ id: uid(), kod: '', sembol: '', kur: '', tarih: today() }),
    fields: [
      { key: 'kod', label: 'Kod', w: '90px', ph: 'GBP' },
      { key: 'sembol', label: 'Sembol', w: '80px', ph: '£' },
      { key: 'kur', label: 'Kur (temel birim)', type: 'number' },
      { key: 'acik', label: 'Anlamı', type: 'calc', calc: r => r.kod === baseCode() ? 'Temel birim' : (num(r.kur) ? `1 ${esc(r.kod)} = ${fmt(r.kur, 4)} ${esc(baseCode())}` : '<span class="neg">kur girilmedi</span>') },
      { key: 'tarih', label: 'Kur tarihi', type: 'date', w: '150px' }
    ]
  });

  eds.push(rowEditor($('#ed-malz'), {
    rows: P.malzemeler, onChange: save, addLabel: 'Hammadde ekle',
    newRow: () => ({ id: uid(), ad: '', tur: 'Elyaf', birim: 'kg', fiyat: 0, pb: baseCode(), alanAgirligi: '', kalinlik: '' }),
    fields: [
      { key: 'ad', label: 'Malzeme adı', w: '28%' },
      { key: 'tur', label: 'Tür', type: 'select', options: MALZEME_TURLERI },
      { key: 'birim', label: 'Birim', type: 'select', options: BIRIMLER, w: '80px' },
      { key: 'fiyat', label: 'Birim fiyat', type: 'number' },
      pbField,
      { key: 'gos', label: 'Gösterim', type: 'calc', calc: r => money(toBase(r.fiyat, r.pb)) },
      { key: 'alanAgirligi', label: 'Alan ağ. (g/m²)', type: 'number' },
      { key: 'yogunluk', label: 'Yoğunluk (g/cm³)', type: 'number' },
      { key: 'recineOrani', label: 'Reçine oranı', type: 'number' },
      { key: 'kalinlik', label: 'Kalınlık (mm/kat)', type: 'number', ph: 'otomatik' },
      { key: 'tedarikci', label: 'Tedarikçi' }
    ]
  }));
  eds.push(rowEditor($('#ed-tezgah'), {
    rows: P.tezgahlar, onChange: save, addLabel: 'Tezgah ekle', newRow: () => ({ id: uid(), ad: '', saatUcreti: 0, pb: baseCode(), not: '' }),
    fields: [{ key: 'ad', label: 'Tezgah', w: '35%' }, { key: 'saatUcreti', label: 'Saat ücreti', type: 'number' }, pbField, { key: 'gos', label: 'Gösterim', type: 'calc', calc: r => money(toBase(r.saatUcreti, r.pb)) }, { key: 'not', label: 'Not' }]
  }));
  eds.push(rowEditor($('#ed-pers'), {
    rows: P.personel, onChange: save, addLabel: 'Personel ekle', newRow: () => ({ id: uid(), ad: '', gorev: '', saatUcreti: '', pb: baseCode() }),
    fields: [{ key: 'ad', label: 'Ad soyad', w: '35%' }, { key: 'gorev', label: 'Görev' }, { key: 'saatUcreti', label: 'Saat ücreti', type: 'number', ph: 'varsayılan' }, pbField, { key: 'gos', label: 'Gösterim', type: 'calc', calc: r => num(r.saatUcreti) ? money(toBase(r.saatUcreti, r.pb)) : '—' }]
  }));
  const simple = (id, rows, label) => rowEditor($(id), { rows, onChange: save, addLabel: label, newRow: () => ({ id: uid(), ad: '' }), fields: [{ key: 'ad', label: 'Ad' }] });
  simple('#ed-cnc', P.cncIslemleri, 'İşlem ekle');
  simple('#ed-el', P.elIscilikTurleri, 'Tür ekle');
  P.uretimIsleri ||= URETIM_IS_VARSAYILAN();
  eds.push(rowEditor($('#ed-uis'), {
    rows: P.uretimIsleri, onChange: save, addLabel: 'İş ekle', reorder: true,
    newRow: () => ({ id: uid(), ad: '', gecikme: 0, saat: 0.5, personelId: '', renk: '#607d8b' }),
    fields: [
      { key: 'renk', label: 'Renk', type: 'color', w: '50px' },
      { key: 'ad', label: 'İş', ph: 'ör. Parça astarlama' },
      { key: 'saat', label: 'Süre (saat/adet)', type: 'number', w: '110px', hide: r => r.k === 'dokum' },
      { key: 'gecikme', label: 'Gecikme (iş günü)', type: 'number', w: '120px' },
      { key: 'personelId', label: 'Varsayılan personel', type: 'select', options: () => [{ v: '', t: '— atanmadı —' }, ...P.personel.map(x => ({ v: x.id, t: x.ad }))] },
      { key: 'k', label: '', type: 'calc', calc: r => r.k === 'dokum' ? '<span class="badge">operatör = kayıttaki operatör · süre = parçanın döküm süresi</span>' : '' }
    ]
  }));
  rowEditor($('#ed-yon'), {
    rows: P.yontemler, onChange: save, addLabel: 'Yöntem ekle', newRow: () => ({ id: uid(), ad: '', recineOrani: '' }),
    fields: [{ key: 'ad', label: 'Ad' }, { key: 'recineOrani', label: 'Reçine/elyaf', type: 'number', ph: 'elyafa göre', w: '110px' }]
  });

  // yedek
  $('#b-yedek').onclick = async () => {
    const data = { app: 'frp-takip', surum: 2, tarih: new Date().toISOString(), params: S.params, projects: S.projects, parts: S.parts, molds: S.molds, prods: S.prods, stock: S.stock || [], files: [] };
    if ($('#c-stp').checked) {
      const files = await DB.getAll('files');
      data.files = files.map(f => ({ ...f, data: abToB64(f.data) }));
    }
    download(`frp-takip-yedek-${today()}.json`, JSON.stringify(data), 'application/json');
    toast('Yedek dosyası indirildi');
  };
  $('#f-yedek').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.app !== 'frp-takip') throw new Error('Bu dosya FRP Takip yedeği değil');
      if (!(await confirmBox('Mevcut tüm veriler silinip yedekteki veriler yüklenecek. Devam edilsin mi?'))) return;
      for (const s of DB.STORES) await DB.clear(s);
      await DB.put('params', data.params);
      for (const p of data.projects || []) await DB.put('projects', p);
      for (const p of data.parts || []) await DB.put('parts', p);
      for (const m of data.molds || []) await DB.put('molds', m);
      for (const p of data.prods || []) await DB.put('productions', p);
      for (const x of data.stock || []) await DB.put('stock', x);
      for (const f of data.files || []) await DB.put('files', { ...f, data: b64ToAb(f.data) });
      await loadState(); toast('Yedek geri yüklendi', 'ok'); route();
    } catch (err) { toast('Geri yükleme başarısız: ' + err.message, 'err'); }
  };
  $('#b-ornek').onclick = async () => {
    if (S.prods.length && !(await confirmBox('Örnek veriler mevcut verilerin yanına eklenecek. Devam edilsin mi?'))) return;
    await loadDemo(); toast('Örnek veriler yüklendi', 'ok'); location.hash = '#rapor';
  };
  $('#b-sil').onclick = async () => {
    if (!(await confirmBox('Tüm projeler, parçalar, kalıplar, üretim kayıtları, STP dosyaları ve parametreler kalıcı olarak silinecek. Bu işlem geri alınamaz. Emin misiniz?'))) return;
    for (const s of DB.STORES) await DB.clear(s);
    await loadState(); toast('Tüm veriler silindi'); route();
  };
};

function abToB64(ab) {
  const u = new Uint8Array(ab); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
function b64ToAb(b) { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }

/** Deneme amaçlı örnek veri (fiyatlar örnektir) */
async function loadDemo() {
  const P = S.params;
  const find = ad => P.malzemeler.find(m => m.ad === ad);
  // örnek kurlar (gerçek kur değildir)
  P.dovizler.forEach(c => { if (c.kod === 'EUR' && !num(c.kur)) { c.kur = 48; c.tarih = today(); } if (c.kod === 'USD' && !num(c.kur)) { c.kur = 42; c.tarih = today(); } });
  // [fiyat, para birimi]
  const prices = { 'Cam elyaf mat CSM 300': [95], 'Cam elyaf mat CSM 450': [92], 'Woven roving 600': [110], 'Biaxial ±45° 800': [3.4, 'EUR'], 'Karbon twill 200': [30, 'EUR'], 'Polyester reçine': [135], 'Vinilester reçine': [5, 'EUR'], 'Epoksi reçine': [13, 'EUR'], 'Jelkot': [210], 'MEKP katalizör': [380], 'PVC köpük 10 mm': [19, 'EUR'], 'Kalıp ayırıcı': [1100], 'Vakum torbası filmi': [45], 'Peel ply': [60],
    'MDF levha 18 mm': [420], 'MDF levha 30 mm': [690], 'Tooling board': [10, 'EUR'], 'MDF tutkalı': [160], 'Model astarı / dolgu': [520], 'Kalıp jelkotu (tooling gelcoat)': [9, 'EUR'], 'Kalıp reçinesi': [7, 'EUR'], 'Kalıp cam elyafı': [100], 'Kalıp ayırıcı / wax': [1200], 'Çelik konstrüksiyon': [65] };
  P.malzemeler.forEach(m => { const x = prices[m.ad]; if (!num(m.fiyat) && x) { m.fiyat = x[0]; m.pb = x[1] || 'TRY'; } });
  if (!num(P.genel.iscilikUcreti)) P.genel.iscilikUcreti = 250;
  P.tezgahlar.forEach((t, i) => { if (!num(t.saatUcreti)) { t.saatUcreti = i ? 900 : 35; t.pb = i ? 'TRY' : 'EUR'; } });
  if (!P.personel.length) P.personel.push(
    { id: uid(), ad: 'Ahmet Usta', gorev: 'Laminasyon', saatUcreti: 280 },
    { id: uid(), ad: 'Mehmet Y.', gorev: 'Laminasyon', saatUcreti: 240 },
    { id: uid(), ad: 'Ayşe K.', gorev: 'Kalıp hazırlık', saatUcreti: 260 },
    { id: uid(), ad: 'Can D.', gorev: 'CNC operatörü', saatUcreti: 300 });
  if (!P.genel.firma) P.genel.firma = 'Örnek Kompozit A.Ş.';
  await saveParams();
  const id = n => find(n)?.id;
  const yon = n => P.yontemler.find(y => y.ad === n)?.id;
  const d0 = n => { const x = new Date(); x.setDate(x.getDate() - n); return localDate(x); };
  const prA = { id: uid(), kod: 'PRJ-2026-01', ad: 'İş makinesi kaporta seti', durum: 'Aktif', baslangic: d0(75), termin: d0(-30), butce: 60000, butcePB: 'EUR', hedefler: {}, not: '' };
  const prB = { id: uid(), kod: 'PRJ-2026-02', ad: 'Tekne iç donanım panelleri', durum: 'Aktif', baslangic: d0(55), termin: d0(-60), butce: 1500000, butcePB: 'TRY', hedefler: {}, not: '' };
  for (const x of [prA, prB]) { S.projects.push(x); await saveProject(x); }
  const pA = { id: uid(), projeId: prA.id, kod: 'KP-101', ad: 'Motor kaputu', yontemId: yon('El yatırması'), alan: 2.4, fire: '', recineId: id('Polyester reçine'), recineOrani: '', hedefKg: 14, katalizorId: id('MEKP katalizör'), katalizorOrani: 1.5, jelkotId: id('Jelkot'), jelkotGm2: 550, sure: 3.5,
    katmanlar: [
      { id: uid(), malzemeId: id('Cam elyaf mat CSM 300'), kat: 1, aci: 'Rastgele (mat)', kapsam: 100, not: 'Jelkot arkası' },
      { id: uid(), malzemeId: id('Cam elyaf mat CSM 450'), kat: 2, aci: 'Rastgele (mat)', kapsam: 100, not: '' },
      { id: uid(), malzemeId: id('Woven roving 600'), kat: 1, aci: '0/90°', kapsam: 100, not: '' },
      { id: uid(), malzemeId: id('Cam elyaf mat CSM 450'), kat: 1, aci: 'Rastgele (mat)', kapsam: 30, not: 'Bağlantı bölgeleri takviye' }],
    sarf: [], not: '' };
  const pB = { id: uid(), projeId: prB.id, kod: 'KP-205', ad: 'Sandviç panel', yontemId: yon('Vakum infüzyon'), alan: 1.6, fire: 8, recineId: id('Vinilester reçine'), recineOrani: '', hedefKg: 10, katalizorId: id('MEKP katalizör'), katalizorOrani: 1.2, jelkotId: id('Jelkot'), jelkotGm2: 500, sure: 5,
    katmanlar: [
      { id: uid(), malzemeId: id('Biaxial ±45° 800'), kat: 2, aci: '±45°', kapsam: 100, not: 'Dış deri' },
      { id: uid(), malzemeId: id('PVC köpük 10 mm'), kat: 1, aci: '', kapsam: 100, not: 'Core' },
      { id: uid(), malzemeId: id('Biaxial ±45° 800'), kat: 2, aci: '±45°', kapsam: 100, not: 'İç deri' }],
    sarf: [{ id: uid(), malzemeId: id('Vakum torbası filmi'), miktar: 2.2 }, { id: uid(), malzemeId: id('Peel ply'), miktar: 1.8 }], not: '' };
  for (const p of [pA, pB]) { S.parts.push(p); await savePart(p); }
  prA.hedefler[pA.id] = 80; prB.hedefler[pB.id] = 40;
  await saveProject(prA); await saveProject(prB);
  const ops = P.cncIslemleri, el = P.elIscilikTurleri, t = P.tezgahlar, pr = P.personel;
  const d = n => { const x = new Date(); x.setDate(x.getDate() - n); return localDate(x); };
  // KL-101: MDF model işlenip FRP kalıp alınmış
  const kA = { id: uid(), kod: 'KL-101', ad: 'Kaput kalıbı', parcaId: pA.id, projeId: prA.id, tip: 'model-frp', kopyaAdedi: 2, durum: 'Kullanımda', malzemeTanim: 'MDF model + 2 adet CTP kalıp', baslangic: d(70), omur: 300, not: '',
    cnc: [
      { id: uid(), asama: 'model', tarih: d(70), tezgahId: t[0].id, islemId: ops[0].id, takim: 'Ø20 düz freze', sure: 7, personelId: pr[3].id, not: '' },
      { id: uid(), asama: 'model', tarih: d(69), tezgahId: t[0].id, islemId: ops[2].id, takim: 'Ø10 küresel', sure: 9, personelId: pr[3].id, not: '' },
      { id: uid(), asama: 'kalip', tarih: d(60), tezgahId: t[1].id, islemId: ops[3].id, takim: 'Ø6 düz', sure: 2, personelId: pr[3].id, not: 'Kalıp flanş kesimi' }],
    el: [
      { id: uid(), asama: 'model', tarih: d(67), personelId: pr[2].id, turId: el[1].id, sure: 8, not: '' },
      { id: uid(), asama: 'model', tarih: d(66), personelId: pr[2].id, turId: el[2].id, sure: 6, not: '' },
      { id: uid(), asama: 'model', tarih: d(65), personelId: pr[2].id, turId: el[3].id, sure: 6, not: '' },
      { id: uid(), asama: 'kalip', tarih: d(63), personelId: pr[0].id, turId: (el.find(x => x.ad === 'FRP kalıp laminasyonu') || el[5]).id, sure: 16, not: '' },
      { id: uid(), asama: 'kalip', tarih: d(61), personelId: pr[2].id, turId: el[0].id, sure: 10, not: '' },
      { id: uid(), asama: 'kalip', tarih: d(60), personelId: pr[2].id, turId: el[3].id, sure: 8, not: '' }],
    malzeme: [
      { id: uid(), asama: 'model', tarih: d(71), malzemeId: id('MDF levha 30 mm'), miktar: 9 },
      { id: uid(), asama: 'model', tarih: d(71), malzemeId: id('MDF tutkalı'), miktar: 4 },
      { id: uid(), asama: 'model', tarih: d(66), malzemeId: id('Model astarı / dolgu'), miktar: 3 },
      { id: uid(), asama: 'kalip', tarih: d(64), malzemeId: id('Kalıp jelkotu (tooling gelcoat)'), miktar: 4 },
      { id: uid(), asama: 'kalip', tarih: d(63), malzemeId: id('Kalıp reçinesi'), miktar: 22 },
      { id: uid(), asama: 'kalip', tarih: d(63), malzemeId: id('Kalıp cam elyafı'), miktar: 14 },
      { id: uid(), asama: 'kalip', tarih: d(62), malzemeId: id('Çelik konstrüksiyon'), miktar: 35 },
      { id: uid(), asama: 'kalip', tarih: d(60), malzemeId: id('Kalıp ayırıcı / wax'), miktar: 0.5 }] };
  // KL-205: doğrudan MDF'den işlenmiş kalıp
  const kB = { id: uid(), kod: 'KL-205', ad: 'Panel kalıbı', parcaId: pB.id, projeId: prB.id, tip: 'mdf', durum: 'Kullanımda', malzemeTanim: 'MDF 30 mm, epoksi kaplama', baslangic: d(50), omur: 60, not: '',
    cnc: [
      { id: uid(), tarih: d(50), tezgahId: t[1].id, islemId: ops[0].id, takim: 'Ø16 düz', sure: 4, personelId: pr[3].id, not: '' },
      { id: uid(), tarih: d(49), tezgahId: t[1].id, islemId: ops[2].id, takim: 'Ø8 küresel', sure: 5.5, personelId: pr[3].id, not: '' },
      { id: uid(), tarih: d(48), tezgahId: t[1].id, islemId: ops[3].id, takim: 'Ø6 düz', sure: 1.5, personelId: pr[3].id, not: '' }],
    el: [{ id: uid(), tarih: d(47), personelId: pr[2].id, turId: el[1].id, sure: 4, not: '' }, { id: uid(), tarih: d(47), personelId: pr[2].id, turId: el[3].id, sure: 5, not: '' }, { id: uid(), tarih: d(46), personelId: pr[2].id, turId: el[4].id, sure: 1.5, not: '' }],
    malzeme: [{ id: uid(), tarih: d(51), malzemeId: id('MDF levha 30 mm'), miktar: 6 }, { id: uid(), tarih: d(51), malzemeId: id('MDF tutkalı'), miktar: 2.5 }, { id: uid(), tarih: d(47), malzemeId: id('Model astarı / dolgu'), miktar: 2 }, { id: uid(), tarih: d(46), malzemeId: id('Kalıp ayırıcı / wax'), miktar: 0.3 }] };
  // üretim planları (d(n): n gün önce, d(-n): n gün sonra)
  const elId = ad => el.find(x => x.ad === ad)?.id || '';
  const st = (tur, bas, bit, extra = {}) => ({ id: uid(), tur, islemId: '', ad: '', segmentId: '', asama: '', bas: d(bas), bit: d(bit), personelId: '', tezgahId: '', durum: 'Tamamlandı', sonuc: '', not: '', ...extra });
  // ayrı CNC / el işçiliği kayıtları migrateMold ile plan adımına dönüşür; burada yalnızca kalite kontrol ve numune eklenir
  kA.plan = [
    st('kk', 59, 59, { asama: 'kalip', sonuc: 'Uygun', personelId: pr[2].id }),
    st('numune', 58, 58, { asama: 'kalip', personelId: pr[0].id })];
  kB.plan = [
    st('kk', 46, 46, { sonuc: 'Uygun', personelId: pr[2].id }),
    st('numune', 45, 45, { personelId: pr[0].id }),
    st('el', 3, 2, { islemId: elId('Polisaj'), personelId: pr[2].id, durum: 'Planlandı', not: 'Periyodik bakım' }),
    st('kk', -1, -1, { durum: 'Planlandı', personelId: pr[2].id, not: 'Bakım sonrası kontrol' })];
  // KL-301: parçalı kalıp – bölümler ayrı işlenip birleştiriliyor
  const pC = { id: uid(), projeId: prA.id, kod: 'KP-110', ad: 'Kabin tavanı', yontemId: yon('El yatırması'), alan: 4.2, fire: '', recineId: id('Polyester reçine'), recineOrani: '', katalizorId: id('MEKP katalizör'), katalizorOrani: 1.5, jelkotId: id('Jelkot'), jelkotGm2: 550, sure: 5,
    katmanlar: [{ id: uid(), malzemeId: id('Cam elyaf mat CSM 450'), kat: 3, aci: 'Rastgele (mat)', kapsam: 100, not: '' }], sarf: [], not: '' };
  S.parts.push(pC); await savePart(pC); prA.hedefler[pC.id] = 40; await saveProject(prA);
  const seg = ['Ön', 'Orta', 'Arka'].map((ad, i) => ({ id: uid(), kod: 'B' + (i + 1), ad, olcu: '1400×900×350 mm', tezgahId: t[i % 2].id, durum: '', not: '' }));
  const kC = { id: uid(), kod: 'KL-301', ad: 'Kabin tavanı kalıbı', parcaId: pC.id, projeId: prA.id, tip: 'mdf', durum: 'CNC işlemede', malzemeTanim: 'MDF 30 mm, 3 bölüm', baslangic: d(5), omur: 80, not: 'Tezgah ölçüsünü aştığı için 3 bölümde işleniyor', parcali: true, segmentler: seg,
    malzeme: [{ id: uid(), tarih: d(5), malzemeId: id('MDF levha 30 mm'), miktar: 14 }],
    plan: [
      st('cnc', 4, 3, { segmentId: seg[0].id, tezgahId: seg[0].tezgahId, personelId: pr[3].id, islemId: ops[0].id, takim: 'Ø20 düz + Ø10 küresel', sure: 14 }),
      st('cnc', 1, -1, { segmentId: seg[1].id, tezgahId: seg[1].tezgahId, personelId: pr[3].id, islemId: ops[0].id, sure: 7, durum: 'Devam ediyor' }),
      st('cnc', -2, -3, { segmentId: seg[2].id, tezgahId: seg[2].tezgahId, personelId: pr[3].id, durum: 'Planlandı', paralel: false }),
      st('birlesim', -4, -4, { durum: 'Planlandı', personelId: pr[2].id, not: 'Pim + tutkal, ek yerleri macunlanacak' }),
      st('el', -5, -6, { islemId: elId('Zımparalama'), personelId: pr[2].id, durum: 'Planlandı' }),
      st('el', -7, -8, { islemId: elId('Macunlama'), personelId: pr[2].id, durum: 'Planlandı' }),
      st('el', -9, -9, { islemId: elId('Astar / boya'), personelId: pr[2].id, durum: 'Planlandı' }),
      st('kk', -10, -10, { durum: 'Planlandı' }),
      st('numune', -11, -11, { durum: 'Planlandı', personelId: pr[0].id })] };
  // KL-301'in açık adımlarını atölye takvimine göre art arda diz (süreler iş günü olarak korunur)
  { let end = '';
    kC.plan.forEach(x => { if (stepDone(x) || x.durum === 'Devam ediyor') { end = stepEnd(x); return; } const g = dayDiff(x.bas, stepEnd(x)) + 1; x.bas = nextWorkday(addDays(end, 1), ''); x.bit = addWorkDays(x.bas, g, ''); end = x.bit; }); }
  // ek üretim adımları: kaputa braket yapıştırma, kabin tavanına iki sandviç panelin birleştirilmesi
  pA.ekIsler = [{ id: uid(), tur: 'diger', ad: 'Braket yapıştırma', gecikme: 2, personelId: pr[2].id, sureAdet: 0.5, renk: EK_RENK, not: '4 adet çelik braket, MMA yapıştırıcı' }];
  pA.dokumSaat = 2; pB.dokumSaat = 2.5; pB.kurSaat = 16; pC.dokumSaat = 4;
  await savePart(pA); await savePart(pB); await savePart(pC);
  // montaj parçası: kabin tavanı + 2 sandviç panel
  const pM = { id: uid(), projeId: prA.id, kod: 'KM-110', ad: 'Kabin tavanı montajı', montaj: true, bilesenler: [{ id: uid(), parcaId: pC.id, adet: 1 }, { id: uid(), parcaId: pB.id, adet: 2 }], katmanlar: [], sarf: [], not: 'Tavanın iç yüzeyine 2 sandviç panel', olusturma: today(),
    ekIsler: [{ id: uid(), tur: 'birlesim', sekil: 'yapistirma', ad: '', bilesenId: pB.id, gecikme: 0, personelId: pr[1].id, sureAdet: 1.5, renk: BIRLESIM_RENK, not: 'MMA yapıştırıcı, 24 saat kür' },
      { id: uid(), tur: 'birlesim', sekil: 'civata', ad: 'Bağlantı braketlerinin cıvatalanması', bilesenId: '', gecikme: 1, personelId: pr[2].id, sureAdet: 0.5, renk: '#26a69a', not: 'M8 cıvata, 6 adet' },
      { id: uid(), tur: 'diger', ad: 'Son kontrol ve paketleme', gecikme: 1, personelId: pr[2].id, sureAdet: 0.25, renk: EK_RENK, not: '' }] };
  S.parts.push(pM); await savePart(pM);
  for (const m of [kA, kB, kC]) { migrateMold(m); S.molds.push(m); await saveMold(m); }
  // standart üretim işlerinin varsayılan personeli ve örnek takvim istisnaları
  const ui = k => P.uretimIsleri.find(x => x.k === k);
  if (ui('tamir') && !ui('tamir').personelId) ui('tamir').personelId = pr[2].id;
  if (ui('ayirici') && !ui('ayirici').personelId) ui('ayirici').personelId = pr[1].id;
  if (ui('dokum') && !ui('dokum').personelId) ui('dokum').personelId = pr[0].id;
  if (ui('trim') && !ui('trim').personelId) ui('trim').personelId = pr[1].id;
  const sat = (() => { let x = today(); while (weekDay(x) !== 6) x = addDays(x, 1); return addDays(x, 7); })();
  P.takvim[sat] = { tum: true }; // gelecek haftanın cumartesisi mesai
  P.takvim[addDays(sat, -2)] = { p: { [pr[1].id]: false } }; // Mehmet o perşembe izinli
  await saveParams();
  { const rec = { id: uid(), tarih: d(-12), projeId: prA.id, parcaId: pC.id, kalipId: kC.id, adet: 10, fireAdet: 0, personelId: pr[0].id, sure: 50, lot: '', fireNedeni: '', not: 'Planlanan ilk parti', kullanim: [], isler: P.uretimIsleri.map(x => ({ isId: x.id, personelId: x.personelId })) };
    S.prods.push(rec); await saveProd(rec); }
  { const rec = { id: uid(), tarih: d(2), projeId: prA.id, parcaId: pM.id, kalipId: '', adet: 6, fireAdet: 0, personelId: '', sure: planHours(pM, 6), lot: 'M-01', fireNedeni: '', not: 'Montajlı sevkiyat', kullanim: planUsage(pM, 6) };
    S.prods.push(rec); await saveProd(rec);
    for (const c of assemblyChildren(rec).save) { S.prods.push(c); await saveProd(c); } }
  // iki FRP kalıpla paralel üretim: KL-101 #1 Ahmet, KL-101 #2 ikinci operatör döker (günde 2 adet)
  { const ks = P.uretimIsleri.map(x => ({ isId: x.id, personelId: x.k === 'dokum' ? pr[0].id : x.personelId || '', ...(x.k === 'dokum' ? { kisiler: ['', pr[1].id] } : x.k === 'trim' ? { kisiler: ['', pr[2].id] } : {}) }));
    const rec = { id: uid(), tarih: d(-21), projeId: pA.projeId, parcaId: pA.id, kalipId: kA.id, kaliplar: [kA.id + '#0', kA.id + '#1'], kalipSayisi: 2, adet: 6, fireAdet: 0, personelId: pr[0].id, sure: +(num(pA.sure) * 6).toFixed(1), lot: 'K-2K', fireNedeni: '', not: 'İki kalıpla paralel döküm, iki operatör', kullanim: [], isler: [...ks, ...(pA.ekIsler || []).map(e => ({ isId: e.id, personelId: e.personelId }))] };
    S.prods.push(rec); await saveProd(rec); }
  for (let i = 45; i >= 0; i -= 3) {
    for (const [p, k, op] of [[pA, kA, pr[0]], [pB, kB, pr[1]]]) {
      if (p === pB && i % 2) continue;
      const adet = 2 + Math.floor(Math.random() * 4), fireAdet = Math.random() < 0.3 ? 1 : 0;
      const plan = partPlan(p).usage;
      const kullanim = Object.entries(plan).map(([mid, q]) => ({ id: uid(), malzemeId: mid, miktar: +(q * (adet + fireAdet) * (0.95 + Math.random() * 0.15)).toFixed(2) }));
      const rec = { id: uid(), tarih: d(i), projeId: p.projeId, parcaId: p.id, kalipId: k.id, kalipSayisi: moldCopies(k), adet, fireAdet, personelId: op.id, sure: +(num(p.sure) * (adet + fireAdet)).toFixed(1), lot: 'L' + d(i).replace(/-/g, '').slice(2), fireNedeni: fireAdet ? 'Hava kabarcığı' : '', not: '', kullanim };
      S.prods.push(rec); await saveProd(rec);
    }
  }
  // örnek stok: 7 gün önce sayım, girişler ve bekleyen sipariş (bazı malzemelerde tedarik gerekecek)
  invalidatePlan();
  const sd = d(7), ev = consumptionEvents();
  const used = id => ev.filter(x => x.malzemeId === id && x.d > sd && x.d <= today()).reduce((t, x) => t + x.q, 0);
  const fut = id => ev.filter(x => x.malzemeId === id && x.d > today()).reduce((t, x) => t + x.q, 0);
  const rule = { 'Polyester reçine': [0.55, 40, 7, 'Kimya A.Ş.'], 'Jelkot': [1.05, 30, 10, 'Kimya A.Ş.'], 'Vinilester reçine': [0.6, 0, 14, 'Kompozit Ltd.'], 'MEKP katalizör': [2, 2, 5, ''] };
  for (const m of P.malzemeler) {
    const f = fut(m.id), u = used(m.id);
    if (!f && !u) continue;
    const [k, kr, tg, td] = rule[m.ad] || [1.4, 0, 7, ''];
    const rnd = v => m.birim === 'adet' ? Math.ceil(v) : Math.round(v * 10) / 10;
    const mv = { id: uid(), tarih: sd, malzemeId: m.id, tur: 'sayim', miktar: rnd(f * k + u), not: 'Açılış sayımı' };
    S.stock.push(mv); await saveStock(mv);
    if (kr) m.kritikStok = kr; m.tedarikGun = tg; if (td) m.tedarikci = td;
    if (m.ad === 'Vinilester reçine') { const o = { id: uid(), tarih: d(-5), malzemeId: m.id, tur: 'giris', miktar: rnd(f * 0.5), durum: 'bekleniyor', tedarikci: td, not: 'Sipariş no 2026-118' }; S.stock.push(o); await saveStock(o); }
  }
  const pvc = find('PVC köpük 10 mm');
  if (pvc) { const g = { id: uid(), tarih: d(3), malzemeId: pvc.id, tur: 'giris', miktar: 20, durum: 'geldi', tedarikci: 'Core Market', not: 'İrsaliye 4471' }; S.stock.push(g); await saveStock(g); }
  await saveParams();
}
