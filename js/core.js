/* ===== FRP Üretim Takip – çekirdek: yardımcılar, veritabanı, durum, hesaplar, arayüz bileşenleri ===== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const fmt = (n, d = 2) => (Number(n) || 0).toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: d });
/* ---------- Para birimleri ----------
 * Tüm maliyetler içeride TEMEL para biriminde hesaplanır (kur = 1 birim döviz kaç temel birim eder).
 * Ekranda ve raporlarda seçili GÖSTERİM para birimine çevrilir. */
const curList = () => S.params.dovizler || [];
const baseCode = () => S.params.genel.temelPB || curList()[0]?.kod || 'TRY';
const curOf = kod => curList().find(c => c.kod === kod);
const rateOf = kod => (!kod || kod === baseCode()) ? 1 : num(curOf(kod)?.kur);
const toBase = (amount, kod) => num(amount) * rateOf(kod);
const dispCode = () => { const k = S.params.genel.gosterimPB; return k && rateOf(k) ? k : baseCode(); };
const symOf = kod => curOf(kod)?.sembol || kod;
const conv = nBase => (Number(nBase) || 0) / (rateOf(dispCode()) || 1);
const money = n => fmt(conv(n), 2) + ' ' + symOf(dispCode());
const priceTxt = (v, kod) => v === '' || v == null ? '—' : fmt(v, 2) + ' ' + symOf(kod || baseCode());
/** Kullanımda olup kuru girilmemiş para birimleri */
function missingRates() {
  const P = S.params, used = new Set([P.genel.iscilikPB, P.genel.gosterimPB, ...P.malzemeler.map(m => m.pb), ...P.tezgahlar.map(t => t.pb), ...P.personel.map(p => p.pb)].filter(Boolean));
  return [...used].filter(k => k !== baseCode() && !num(curOf(k)?.kur));
}
const curOpts = () => curList().map(c => ({ v: c.kod, t: c.kod }));
const localDate = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const today = () => localDate(new Date());
const trDate = s => s ? s.split('-').reverse().join('.') : '';
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- Sabit listeler ---------- */
const MALZEME_TURLERI = ['Elyaf', 'Reçine', 'Jelkot', 'Katalizör', 'Core', 'Kalıp malzemesi', 'Sarf', 'Diğer'];
const BIRIMLER = ['kg', 'm²', 'lt', 'adet', 'm'];
const KALIP_DURUMLARI = ['Tasarım', 'CNC işlemede', 'El işçiliğinde', 'Hazır', 'Kullanımda', 'Bakımda', 'Hurda'];
const ALAN_KAYNAKLARI = [
  { v: 'elle', t: 'Elle gir' },
  { v: 'stp-yarim', t: 'STP – katı kabuk (yüzeyin yarısı)' },
  { v: 'stp-tam', t: 'STP – tek yüzey (yüzeyin tamamı)' }
];
const PROJE_DURUMLARI = ['Teklif', 'Aktif', 'Beklemede', 'Tamamlandı', 'İptal'];
/** Kalıp yapım yöntemleri: doğrudan MDF'den işlenen kalıp veya MDF model işlenip FRP kalıp alınması */
const KALIP_TIPLERI = [
  { v: 'mdf', t: 'MDF kalıp (doğrudan işleme)', k: 'MDF kalıp' },
  { v: 'model-frp', t: 'MDF model → FRP kalıp', k: 'Model → FRP' },
  { v: 'diger', t: 'Diğer', k: 'Diğer' }
];
const kalipTipAd = (v, short) => { const x = KALIP_TIPLERI.find(y => y.v === v) || KALIP_TIPLERI[0]; return short ? x.k : x.t; };
const ASAMALAR = [{ v: 'model', t: 'Model' }, { v: 'kalip', t: 'FRP kalıp' }];
const ACILAR = ['', '0°', '90°', '0/90°', '±45°', '45°', '-45°', 'Rastgele (mat)', 'UD'];
/* ---------- Üretim planı ----------
 * Plan adımları kalıp kaydında (m.plan) tutulur. Parçalı kalıpların bölümleri m.segmentler içindedir. */
const PLAN_TURLERI = [
  { v: 'cnc', t: 'CNC işleme', c: '#5b8def' },
  { v: 'el', t: 'Yüzey işlemi / el işçiliği', c: '#e8a33d' },
  { v: 'birlesim', t: 'Bölüm birleştirme', c: '#14a3a3' },
  { v: 'kk', t: 'Kalite kontrol', c: '#9b6dd6' },
  { v: 'numune', t: 'Numune parça', c: '#1f9d6b' },
  { v: 'diger', t: 'Diğer', c: '#9aa4b1' }
];
/** Üretim kayıtlarındaki standart işler (Parametreler → İşlem listeleri'nden düzenlenir).
 * gecikme: dökümden kaç iş günü sonra yapıldığı (0 = aynı gün). k: sabit işin anahtarı */
const URETIM_IS_VARSAYILAN = () => [
  { id: uid(), k: 'tamir', ad: 'Kalıp tamiri', gecikme: 0, saat: 0.5, personelId: '', renk: '#8d6e63' },
  { id: uid(), k: 'ayirici', ad: 'Ayırıcı uygulaması', gecikme: 0, saat: 0.25, personelId: '', renk: '#7a9a2e' },
  { id: uid(), k: 'dokum', ad: 'Parça dökümü', gecikme: 0, personelId: '', renk: '#0f6e4a' },
  { id: uid(), k: 'trim', ad: 'Trimleme', gecikme: 0, saat: 1, personelId: '', renk: '#c0612b' }
];
const GUNLER = [{ v: 1, t: 'Pzt' }, { v: 2, t: 'Sal' }, { v: 3, t: 'Çar' }, { v: 4, t: 'Per' }, { v: 5, t: 'Cum' }, { v: 6, t: 'Cmt' }, { v: 0, t: 'Paz' }];
const PLAN_DURUMLARI = ['Planlandı', 'Devam ediyor', 'Tamamlandı', 'Ertelendi'];
const KK_SONUCLARI = ['', 'Uygun', 'Düzeltme gerekli', 'Uygun değil'];
const planTur = v => PLAN_TURLERI.find(x => x.v === v) || PLAN_TURLERI[PLAN_TURLERI.length - 1];
const SEGMENT_DURUMLARI = ['Bekliyor', 'İşlemede', 'İşlendi', 'Birleştirildi'];
const TUR_RENK = { 'Elyaf': '#5b8def', 'Reçine': '#e8a33d', 'Jelkot': '#9b6dd6', 'Katalizör': '#d65b5b', 'Core': '#c9a46a', 'Kalıp malzemesi': '#6b7785', 'Sarf': '#4bb39a', 'Diğer': '#9aa4b1' };

/* ---------- IndexedDB ---------- */
const DB = (() => {
  let db;
  const STORES = ['params', 'projects', 'parts', 'molds', 'productions', 'files', 'stock'];
  function open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('frp_takip', 4);
      r.onupgradeneeded = () => {
        const d = r.result;
        [...STORES, 'meta'].forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); });
      };
      r.onsuccess = () => { db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  }
  function tx(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  }
  /** Her yazma işleminden sonra api.onWrite(store, işlem, değer) çağrılır (veri klasörüne kaydetmek için) */
  const after = (s, op, x) => r => { try { api.onWrite && api.onWrite(s, op, x); } catch (e) { console.error(e); } return r; };
  const api = {
    open,
    getAll: s => tx(s, 'readonly', st => st.getAll()),
    get: (s, id) => tx(s, 'readonly', st => st.get(id)),
    put: (s, o) => tx(s, 'readwrite', st => st.put(o)).then(after(s, 'put', o)),
    del: (s, id) => tx(s, 'readwrite', st => st.delete(id)).then(after(s, 'del', id)),
    clear: s => tx(s, 'readwrite', st => st.clear()).then(after(s, 'clear')),
    /** Program ayarları (veri klasörü bağlantısı vb.); yedeğe girmez, "Tüm veriyi sil" ile silinmez */
    getMeta: id => tx('meta', 'readonly', st => st.get(id)),
    putMeta: o => tx('meta', 'readwrite', st => st.put(o)),
    onWrite: null,
    STORES
  };
  return api;
})();

/** Tüm veriyi yedek / veri dosyası biçiminde döndürür. withFiles: STP dosyaları base64 olarak eklenir */
async function exportData(withFiles = false) {
  const data = {
    app: 'frp-takip', surum: 2, tarih: new Date().toISOString(),
    params: await DB.get('params', 'main'), projects: await DB.getAll('projects'), parts: await DB.getAll('parts'),
    molds: await DB.getAll('molds'), prods: await DB.getAll('productions'), stock: await DB.getAll('stock'), files: []
  };
  if (withFiles) data.files = (await DB.getAll('files')).map(f => ({ ...f, data: abToB64(f.data) }));
  return data;
}
/** Mevcut verinin yerine data'yı yazar. files: { id, name, size, data: ArrayBuffer } listesi (verilmezse data.files base64'ten çözülür) */
async function importData(data, files) {
  if (!data || data.app !== 'frp-takip') throw new Error('Bu dosya FRP Takip verisi değil');
  for (const s of DB.STORES) await DB.clear(s);
  if (data.params) await DB.put('params', data.params);
  for (const p of data.projects || []) await DB.put('projects', p);
  for (const p of data.parts || []) await DB.put('parts', p);
  for (const m of data.molds || []) await DB.put('molds', m);
  for (const p of data.prods || []) await DB.put('productions', p);
  for (const x of data.stock || []) await DB.put('stock', x);
  for (const f of files || (data.files || []).map(f => ({ ...f, data: b64ToAb(f.data) }))) await DB.put('files', f);
}
function abToB64(ab) {
  const u = new Uint8Array(ab); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
function b64ToAb(b) { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }

/* ---------- Durum ---------- */
const S = { params: null, projects: [], parts: [], molds: [], prods: [], stock: [], ui: {} };

const defaultCurrencies = () => [
  { id: uid(), kod: 'TRY', sembol: '₺', kur: 1, tarih: '' },
  { id: uid(), kod: 'EUR', sembol: '€', kur: '', tarih: '' },
  { id: uid(), kod: 'USD', sembol: '$', kur: '', tarih: '' }
];
const MOLD_MATERIAL_DEFAULTS = () => {
  const m = (ad, birim) => ({ id: uid(), ad, tur: 'Kalıp malzemesi', birim, fiyat: 0, pb: 'TRY', alanAgirligi: '', kalinlik: '' });
  return [m('MDF levha 18 mm', 'm²'), m('MDF levha 30 mm', 'm²'), m('Tooling board', 'kg'), m('MDF tutkalı', 'kg'), m('Model astarı / dolgu', 'kg'), m('Kalıp jelkotu (tooling gelcoat)', 'kg'), m('Kalıp reçinesi', 'kg'), m('Kalıp cam elyafı', 'kg'), m('Kalıp ayırıcı / wax', 'lt'), m('Çelik konstrüksiyon', 'kg')];
};

/** Varsayılan malzemelerin fiziksel değerleri.
 * aw: alan ağırlığı g/m² · rho: yoğunluk g/cm³ · ro: el yatırmasında reçine/elyaf ağırlık oranı · t: sabit kalınlık mm (core) */
const MATERIAL_PHYS = {
  'Cam elyaf mat CSM 300': { tur: 'Elyaf', birim: 'kg', aw: 300, rho: 2.55, ro: 2.3 },
  'Cam elyaf mat CSM 450': { tur: 'Elyaf', birim: 'kg', aw: 450, rho: 2.55, ro: 2.3 },
  'Woven roving 600': { tur: 'Elyaf', birim: 'kg', aw: 600, rho: 2.55, ro: 1.0 },
  'Biaxial ±45° 800': { tur: 'Elyaf', birim: 'kg', aw: 800, rho: 2.55, ro: 1.0 },
  'Karbon twill 200': { tur: 'Elyaf', birim: 'kg', aw: 200, rho: 1.78, ro: 1.0 },
  'Polyester reçine': { tur: 'Reçine', birim: 'kg', rho: 1.2 },
  'Vinilester reçine': { tur: 'Reçine', birim: 'kg', rho: 1.12 },
  'Epoksi reçine': { tur: 'Reçine', birim: 'kg', rho: 1.15 },
  'Jelkot': { tur: 'Jelkot', birim: 'kg', rho: 1.4 },
  'MEKP katalizör': { tur: 'Katalizör', birim: 'kg' },
  'PVC köpük 10 mm': { tur: 'Core', birim: 'm²', aw: 800, t: 10 }
};
/** Yönteme göre reçine/elyaf oranı (boşsa elyafın kendi oranı kullanılır) */
const METHOD_RATIO = { 'El yatırması': '', 'Vakum infüzyon': 0.6, 'RTM': 0.6, 'Light RTM': 0.65, 'Püskürtme': 2.5, 'Prepreg': '' };

function defaultParams() {
  const m = (ad, tur, birim, extra = {}) => ({ id: uid(), ad, tur, birim, fiyat: 0, pb: 'TRY', alanAgirligi: '', kalinlik: '', ...extra });
  return {
    id: 'main',
    surum: 5,
    dovizler: defaultCurrencies(),
    genel: { firma: '', temelPB: 'TRY', gosterimPB: 'TRY', iscilikUcreti: 0, iscilikPB: 'TRY', fireOrani: 10, recineOrani: 1.2, katalizorOrani: 1.5, jelkotGm2: 500, gunlukUretim: 1, calismaGunleri: [1, 2, 3, 4, 5], mesaiBas: '08:00', gunlukSaat: 9 },
    takvim: {},
    uretimIsleri: URETIM_IS_VARSAYILAN(),
    malzemeler: [
      ...Object.entries(MATERIAL_PHYS).map(([ad, x]) => m(ad, x.tur, x.birim, { alanAgirligi: x.aw ?? '', yogunluk: x.rho ?? '', recineOrani: x.ro ?? '', kalinlik: x.t ?? '' })),
      m('Kalıp ayırıcı', 'Sarf', 'lt'),
      m('Vakum torbası filmi', 'Sarf', 'm²'),
      m('Peel ply', 'Sarf', 'm²'),
      ...MOLD_MATERIAL_DEFAULTS()
    ],
    tezgahlar: [{ id: uid(), ad: 'CNC 5 Eksen', saatUcreti: 0, pb: 'TRY', not: '' }, { id: uid(), ad: 'CNC 3 Eksen', saatUcreti: 0, pb: 'TRY', not: '' }],
    personel: [],
    cncIslemleri: ['Kaba frezeleme', 'Yarı ince frezeleme', 'İnce frezeleme', 'Kontur / kesim', 'Delik delme'].map(ad => ({ id: uid(), ad })),
    elIscilikTurleri: ['Zımparalama', 'Macunlama', 'Astar / boya', 'Polisaj', 'Kalıp ayırıcı uygulama', 'FRP kalıp laminasyonu', 'Flanş / montaj', 'Tamir'].map(ad => ({ id: uid(), ad })),
    yontemler: Object.entries(METHOD_RATIO).map(([ad, ro]) => ({ id: uid(), ad, recineOrani: ro }))
  };
}

async function loadState() {
  let p = await DB.get('params', 'main');
  if (!p) { p = defaultParams(); await DB.put('params', p); }
  const d = defaultParams();
  const oldVersion = p.surum || 1;
  for (const k of Object.keys(d)) if (p[k] === undefined) p[k] = d[k];
  p.surum = oldVersion;
  p.genel = { ...d.genel, ...p.genel };
  // v1 → v2 geçişi: para birimi alanları ve kalıp malzemeleri
  if (!p.surum || p.surum < 2) {
    const base = p.genel.temelPB || 'TRY';
    if (p.genel.paraBirimi && p.genel.paraBirimi !== '₺') { const c = p.dovizler.find(x => x.kod === base); if (c) c.sembol = p.genel.paraBirimi; }
    delete p.genel.paraBirimi;
    [...p.malzemeler, ...p.tezgahlar].forEach(x => { if (!x.pb) x.pb = base; });
    const names = new Set(p.malzemeler.map(x => x.ad.toLocaleLowerCase('tr')));
    MOLD_MATERIAL_DEFAULTS().forEach(x => { if (!names.has(x.ad.toLocaleLowerCase('tr'))) p.malzemeler.push({ ...x, pb: base }); });
    if (!p.elIscilikTurleri.some(x => x.ad === 'FRP kalıp laminasyonu')) p.elIscilikTurleri.push({ id: uid(), ad: 'FRP kalıp laminasyonu' });
    p.surum = 2;
    await DB.put('params', p);
  }
  // v2 → v3 geçişi: yoğunluk, reçine oranları; elyaf kalınlığı artık hesaplanıyor
  if (p.surum < 3) {
    const OLD_T = { 'Cam elyaf mat CSM 300': 0.7, 'Cam elyaf mat CSM 450': 1.0, 'Woven roving 600': 0.6, 'Biaxial ±45° 800': 0.75, 'Karbon twill 200': 0.25 };
    p.malzemeler.forEach(m => {
      const x = MATERIAL_PHYS[m.ad];
      if (m.yogunluk == null) m.yogunluk = x?.rho ?? '';
      if (m.recineOrani == null) m.recineOrani = x?.ro ?? '';
      if (x && !num(m.alanAgirligi) && x.aw) m.alanAgirligi = x.aw;
      if (OLD_T[m.ad] != null && num(m.kalinlik) === OLD_T[m.ad]) m.kalinlik = '';
    });
    p.yontemler.forEach(y => { if (y.recineOrani == null) y.recineOrani = METHOD_RATIO[y.ad] ?? ''; });
    p.surum = 3;
    await DB.put('params', p);
  }
  // v3 → v4: çalışma takvimi ve üretim işleri
  if (p.surum < 4) {
    p.uretimIsleri ||= URETIM_IS_VARSAYILAN();
    p.takvim ||= {};
    p.genel.calismaGunleri ||= [1, 2, 3, 4, 5];
    p.surum = 4;
    await DB.put('params', p);
  }
  // v4 → v5: saatlik plan (iş süreleri); trimleme artık kürden sonra yapılır (gecikme yerine kür)
  if (p.surum < 5) {
    const def = { tamir: 0.5, ayirici: 0.25, trim: 1 };
    (p.uretimIsleri || []).forEach(x => { if (x.saat == null && def[x.k] != null) x.saat = def[x.k]; if (x.k === 'trim' && num(x.gecikme) === 1) x.gecikme = 0; });
    p.surum = 5;
    await DB.put('params', p);
  }
  S.params = p;
  S.projects = await DB.getAll('projects');
  S.parts = await DB.getAll('parts');
  S.molds = await DB.getAll('molds');
  for (const m of S.molds) if (migrateMold(m)) await DB.put('molds', m);
  S.prods = await DB.getAll('productions');
  S.stock = await DB.getAll('stock');
  invalidatePlan();
}

const saveParams = () => (invalidatePlan(), DB.put('params', S.params));
const saveProject = p => DB.put('projects', p);
const savePart = p => (invalidatePlan(), DB.put('parts', p));
const saveMold = m => (invalidatePlan(), DB.put('molds', m));
const saveProd = p => (invalidatePlan(), DB.put('productions', p));
const saveStock = x => DB.put('stock', x);

/* ---------- Bulucular ---------- */
const byId = (list, id) => (list || []).find(x => x.id === id);
const mat = id => byId(S.params.malzemeler, id);
const person = id => byId(S.params.personel, id);
const machine = id => byId(S.params.tezgahlar, id);
const part = id => byId(S.parts, id);
const mold = id => byId(S.molds, id);
const nameOf = (list, id, empty = '—') => { if (!id) return empty; const x = byId(list, id); return x ? x.ad : '(silinmiş)'; };
const partLabel = p => p ? [p.kod, p.ad].filter(Boolean).join(' – ') : '—';
const moldLabel = m => m ? [m.kod, m.ad].filter(Boolean).join(' – ') : '—';
const project = id => byId(S.projects, id);
const projLabel = p => p ? [p.kod, p.ad].filter(Boolean).join(' – ') : '—';
const projCode = id => { if (!id) return ''; const p = project(id); return p ? (p.kod || p.ad) : '(silinmiş)'; };
/** Üretim kaydının projesi: kayıtta yoksa parçanın projesi */
const prodProjectId = pr => pr.projeId || part(pr.parcaId)?.projeId || '';
/** Kalıbın projesi: kalıpta yoksa parçanın projesi */
const moldProjectId = m => m.projeId || part(m.parcaId)?.projeId || '';

/* ---------- Hesaplar (tümü temel para biriminde) ---------- */
const defaultRate = () => toBase(S.params.genel.iscilikUcreti, S.params.genel.iscilikPB);
const personRate = id => { const p = person(id); return (p && num(p.saatUcreti)) ? toBase(p.saatUcreti, p.pb) : defaultRate(); };
const machineRate = id => { const t = machine(id); return t ? toBase(t.saatUcreti, t.pb) : 0; };
const matPrice = id => { const m = mat(id); return m ? toBase(m.fiyat, m.pb) : 0; };

const isBlank = v => v === '' || v == null;
const pick = (...vals) => { for (const v of vals) if (!isBlank(v)) return num(v); return 0; };

/** Bir elyaf katmanı için reçine/elyaf oranı ve kaynağı.
 * Öncelik: parçaya özel oran → üretim yönteminin oranı → elyafın kendi oranı → genel varsayılan */
function resinRatio(p, m) {
  if (!isBlank(p.recineOrani)) return { ro: num(p.recineOrani), src: 'parça' };
  const y = byId(S.params.yontemler, p.yontemId);
  if (y && !isBlank(y.recineOrani)) return { ro: num(y.recineOrani), src: 'yöntem: ' + y.ad };
  if (m && !isBlank(m.recineOrani)) return { ro: num(m.recineOrani), src: 'elyaf' };
  return { ro: num(S.params.genel.recineOrani), src: 'genel' };
}

/**
 * 1 adet parça için otomatik malzeme hesabı.
 * Net değerler (…Net) parçanın içinde kalan miktardır → öngörülen ağırlık.
 * Tüketim değerleri fire payı eklenmiş miktardır → planlanan hammadde ve maliyet.
 */
function partPlan(p) {
  const usage = {};
  const add = (id, q) => { if (id && q > 0) usage[id] = (usage[id] || 0) + q; };
  const alan = num(p.alan);
  const fire = pick(p.fire, S.params.genel.fireOrani) / 100;
  const resinMat = mat(p.recineId);
  const rhoR = num(resinMat?.yogunluk) || 1.2;
  let fiberNet = 0, resinNet = 0, coreNet = 0, coreM2 = 0, thick = 0;
  const layers = (p.katmanlar || []).map(L => {
    const m = mat(L.malzemeId);
    const kat = pick(L.kat, 1);
    const kapsam = pick(L.kapsam, 100);
    const m2Net = alan * kapsam / 100 * kat;
    const m2 = m2Net * (1 + fire);
    const out = { L, m, kat, m2Net, m2, q: 0, kg: 0, kgNet: 0, resinNet: 0, resinKg: 0, t: 0, ro: null, roSrc: '' };
    if (!m) return out;
    const aw = num(m.alanAgirligi);
    if (m.tur === 'Elyaf' && aw) {
      const { ro, src } = resinRatio(p, m);
      out.ro = ro; out.roSrc = src;
      out.kgNet = m2Net * aw / 1000; out.kg = out.kgNet * (1 + fire);
      out.resinNet = out.kgNet * ro; out.resinKg = out.resinNet * (1 + fire);
      fiberNet += out.kgNet; resinNet += out.resinNet;
      // kalınlık: elle girilmişse o, yoksa elyaf + reçine hacminden (boşluksuz kabul)
      out.t = !isBlank(m.kalinlik) ? kat * num(m.kalinlik) : (num(m.yogunluk) ? kat * (aw / num(m.yogunluk) + aw * ro / rhoR) / 1000 : 0);
    } else {
      if (m.birim === 'm²') { out.kgNet = aw ? m2Net * aw / 1000 : 0; coreNet += out.kgNet; if (m.tur === 'Core') coreM2 += m2; }
      else if (m.birim === 'kg' && aw) { out.kgNet = m2Net * aw / 1000; out.kg = out.kgNet * (1 + fire); coreNet += out.kgNet; }
      out.t = kat * num(m.kalinlik);
    }
    out.q = m.birim === 'm²' ? m2 : out.kg;
    add(m.id, out.q);
    // lokal takviyeler (kapsam < %100) toplam kalınlığa tam katılmaz; en kalın bölgeyi göstermek için hepsi eklenir
    thick += out.t;
    return out;
  });
  const fiberKg = fiberNet * (1 + fire);
  const resinKg = p.recineId || resinNet ? resinNet * (1 + fire) : 0;
  add(p.recineId, resinKg);
  const katOr = pick(p.katalizorOrani, S.params.genel.katalizorOrani);
  const catNet = p.katalizorId ? resinNet * katOr / 100 : 0;
  const catKg = catNet * (1 + fire);
  add(p.katalizorId, catKg);
  const gm2 = pick(p.jelkotGm2, S.params.genel.jelkotGm2);
  const jelNet = p.jelkotId ? alan * gm2 / 1000 : 0;
  const jelKg = jelNet * (1 + fire);
  add(p.jelkotId, jelKg);
  if (p.jelkotId) thick += gm2 / (num(mat(p.jelkotId)?.yogunluk) || 1.4) / 1000;
  (p.sarf || []).forEach(r => add(r.malzemeId, num(r.miktar)));
  const cost = Object.entries(usage).reduce((s, [id, q]) => s + q * matPrice(id), 0);
  const agirlik = fiberNet + resinNet + catNet + jelNet + coreNet;
  const wf = fiberNet + resinNet ? fiberNet / (fiberNet + resinNet) : 0;
  return { usage, layers, fiberNet, resinNet, catNet, jelNet, coreNet, fiberKg, resinKg, catKg, jelKg, coreM2, thick, agirlik, laminateKg: agirlik, wf, cost, fire, alan };
}

function usageCost(rows) { return (rows || []).reduce((s, r) => s + num(r.miktar) * matPrice(r.malzemeId), 0); }

function prodCost(pr) {
  const malz = usageCost(pr.kullanim);
  const isc = num(pr.sure) * personRate(pr.personelId);
  return { malz, isc, top: malz + isc };
}

const inRange = (d, f) => (!f || !f.bas || d >= f.bas) && (!f || !f.bit || d <= f.bit);

const cncCost = r => num(r.sure) * machineRate(r.tezgahId);
const elCost = r => num(r.sure) * personRate(r.personelId);
const matRowCost = r => num(r.miktar) * matPrice(r.malzemeId);
/** Plan adımının gerçekleşen maliyeti: CNC → tezgah saat ücreti, diğerleri → personel saat ücreti */
const stepCost = s => s.tur === 'cnc' ? cncCost(s) : elCost(s);

/** Kalıp maliyetleri (plan adımlarındaki gerçekleşen saatlerden); model→FRP kalıplarda "model" ve "kalip" aşamalarına ayrılır.
 * cnc / el dizileri raporlarla uyum için kayıt biçiminde döner. */
function moldCosts(m, f) {
  const steps = (m.plan || []).filter(s => num(s.sure) && inRange(stepEnd(s) || '', f));
  const asRow = s => ({ ...s, tarih: stepEnd(s), turId: s.tur === 'el' ? s.islemId : '' });
  const cnc = steps.filter(s => s.tur === 'cnc').map(asRow);
  const el = steps.filter(s => s.tur !== 'cnc').map(asRow);
  const mal = (m.malzeme || []).filter(r => inRange(r.tarih || '', f));
  const sum = (rows, fn) => rows.reduce((t, r) => t + fn(r), 0);
  const cncSaat = sum(cnc, r => num(r.sure)), cncMal = sum(cnc, cncCost);
  const elSaat = sum(el, r => num(r.sure)), elMal = sum(el, elCost);
  const malMal = sum(mal, matRowCost);
  const stage = {};
  for (const a of ASAMALAR.map(x => x.v)) {
    const isA = r => (r.asama || 'model') === a;
    stage[a] = {
      cncSaat: sum(cnc.filter(isA), r => num(r.sure)), cncMal: sum(cnc.filter(isA), cncCost),
      elSaat: sum(el.filter(isA), r => num(r.sure)), elMal: sum(el.filter(isA), elCost),
      malMal: sum(mal.filter(isA), matRowCost)
    };
    stage[a].top = stage[a].cncMal + stage[a].elMal + stage[a].malMal;
  }
  return { cnc, el, mal, cncSaat, cncMal, elSaat, elMal, malMal, top: cncMal + elMal + malMal, stage };
}

/**
 * Eski kalıp kayıtlarını yeni yapıya taşır (birden çok kez çalıştırılabilir):
 * ayrı tutulan CNC ve el işçiliği kayıtları tamamlanmış plan adımı olur; eski "parça üretimi / trim / astar" adımları dönüştürülür.
 * Değişiklik olduysa true döner.
 */
function migrateMold(m) {
  let ch = false;
  m.plan ||= [];
  const conv = [
    ...(m.cnc || []).map(r => ({ id: r.id || uid(), tur: 'cnc', islemId: r.islemId || '', ad: '', segmentId: r.segmentId || '', asama: r.asama || '', bas: r.tarih || '', bit: r.tarih || '', personelId: r.personelId || '', tezgahId: r.tezgahId || '', takim: r.takim || '', sure: r.sure ?? '', durum: 'Tamamlandı', sonuc: '', not: r.not || '' })),
    ...(m.el || []).map(r => ({ id: r.id || uid(), tur: 'el', islemId: r.turId || '', ad: '', segmentId: '', asama: r.asama || '', bas: r.tarih || '', bit: r.tarih || '', personelId: r.personelId || '', tezgahId: '', takim: '', sure: r.sure ?? '', durum: 'Tamamlandı', sonuc: '', not: r.not || '' }))
  ];
  if (conv.length) {
    // tarih sırasına göre mevcut planın arasına yerleştir
    conv.sort((a, b) => (a.bas || '').localeCompare(b.bas || ''));
    conv.forEach(c => { const i = m.plan.findIndex(x => x.bas && c.bas && x.bas > c.bas); if (i < 0) m.plan.push(c); else m.plan.splice(i, 0, c); });
    ch = true;
  }
  if (m.cnc || m.el) { delete m.cnc; delete m.el; ch = true; }
  m.plan.forEach(x => {
    if (x.tur === 'uretim') { x.tur = 'numune'; if (!x.ad) x.ad = ''; x.bit = x.bas; ch = true; }
    if (x.tur === 'trim' || x.tur === 'pastar') { x.ad ||= x.tur === 'trim' ? 'Numune trimleme' : 'Numune astarlama'; x.tur = 'el'; ch = true; }
  });
  return ch;
}

/* ---------- Tarih ve çalışma takvimi ----------
 * Haftalık çalışma günleri: genel.calismaGunleri (0 = pazar). İstisnalar params.takvim[tarih]:
 * { tum: true/false } tüm atölye için, { p: { personelId: true/false } } kişiye özel. Kişiye özel ayar önce gelir. */
const dParse = s => Date.parse(s + 'T00:00:00Z');
const addDays = (s, n) => { const d = new Date(dParse(s)); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dayDiff = (a, b) => Math.round((dParse(b) - dParse(a)) / 864e5);
const weekDay = s => new Date(dParse(s)).getUTCDay();
const workWeek = () => S.params.genel.calismaGunleri || [1, 2, 3, 4, 5];
/** Atölyenin o gün için ayarı (kişi dikkate alınmadan) */
function shopWorks(d) { const t = S.params.takvim?.[d]; return t && t.tum !== undefined ? !!t.tum : workWeek().includes(weekDay(d)); }
/** Kişi (boşsa atölye) o gün çalışıyor mu? */
function isWorkday(d, pid) {
  const t = S.params.takvim?.[d];
  if (pid && t?.p && t.p[pid] !== undefined) return !!t.p[pid];
  return shopWorks(d);
}
/** d veya sonrasındaki ilk çalışma günü */
function nextWorkday(d, pid) { let x = d; for (let i = 0; i < 400; i++) { if (isWorkday(x, pid)) return x; x = addDays(x, 1); } return d; }
function prevWorkday(d, pid) { let x = d; for (let i = 0; i < 400; i++) { if (isWorkday(x, pid)) return x; x = addDays(x, -1); } return d; }
/** start'tan itibaren n iş günü süren işin son günü */
function addWorkDays(start, n, pid) { let x = nextWorkday(start, pid); for (let i = 1; i < Math.max(1, n); i++) x = nextWorkday(addDays(x, 1), pid); return x; }
/** Tarihi n iş günü ileri (n < 0 ise geri) kaydırır */
function shiftWork(d, n, pid) {
  let x = n >= 0 ? nextWorkday(d, pid) : prevWorkday(d, pid);
  for (let i = 0; i < Math.abs(n); i++) x = n > 0 ? nextWorkday(addDays(x, 1), pid) : prevWorkday(addDays(x, -1), pid);
  return x;
}
function countWorkDays(a, b, pid) { let c = 0; for (let x = a, i = 0; x <= b && i < 800; x = addDays(x, 1), i++) if (isWorkday(x, pid)) c++; return c; }

/* ---------- Plan hesapları ---------- */
const stepEnd = s => s.bit && s.bit >= s.bas ? s.bit : s.bas;
/** Adımın süresi (sorumlu kişinin iş günü olarak) */
const stepDays = s => s.bas ? Math.max(1, countWorkDays(s.bas, stepEnd(s), s.personelId)) : 0;
const stepDone = s => s.durum === 'Tamamlandı';
/** Bitiş tarihi geçmiş ama tamamlanmamış adım */
const stepLate = s => !stepDone(s) && s.durum !== 'Ertelendi' && !!s.bas && stepEnd(s) < today();
const segOf = (m, sid) => sid ? byId(m.segmentler, sid) : null;
const segLabel = g => g ? (g.kod || g.ad || 'Bölüm') : '';
/** Adımın kısa adı: işlem adı (varsa) yoksa tür adı; parçalı kalıplarda bölüm kodu eklenir */
function stepName(m, s, withSeg = true) {
  const P = S.params;
  const isl = s.tur === 'cnc' ? byId(P.cncIslemleri, s.islemId) : s.tur === 'el' ? byId(P.elIscilikTurleri, s.islemId) : null;
  let n = isl ? isl.ad : planTur(s.tur).t;
  if (s.tur === 'cnc' && isl) n = 'CNC · ' + n;
  if (s.ad) n = s.ad;
  const g = withSeg && segOf(m, s.segmentId);
  return g ? `${n} [${segLabel(g)}]` : n;
}
const sortSteps = list => [...list].sort((a, b) => (a.bas || '9999').localeCompare(b.bas || '9999') || (stepEnd(a) || '').localeCompare(stepEnd(b) || ''));
/** Kalıbın kalite kontrol özeti */
function moldQC(m) {
  const kk = sortSteps((m.plan || []).filter(s => s.tur === 'kk'));
  if (!kk.length) return { cls: 'qc-none', txt: 'Planlanmadı' };
  const done = kk.filter(stepDone);
  const last = done[done.length - 1];
  const open = kk.find(s => !stepDone(s));
  if (last && (!open || last.sonuc === 'Uygun')) {
    const ok = last.sonuc === 'Uygun' || !last.sonuc;
    return { cls: ok ? 'qc-ok' : 'qc-bad', txt: `${last.sonuc || 'Yapıldı'} · ${trDate(stepEnd(last))}`, step: last };
  }
  if (open) return { cls: stepLate(open) ? 'qc-late' : 'qc-plan', txt: `${stepLate(open) ? 'Gecikti' : 'Planlı'} · ${trDate(open.bas)}`, step: open };
  return { cls: 'qc-none', txt: '—' };
}
/** Sıradaki (tamamlanmamış) plan adımı */
const moldNextStep = m => sortSteps((m.plan || []).filter(s => !stepDone(s) && s.bas))[0] || null;
/** Parçanın numune adımı (kalıp planlarından) */
function partSample(partId) {
  const st = S.molds.filter(m => m.parcaId === partId).flatMap(m => (m.plan || []).filter(s => s.tur === 'numune' && s.bas));
  return sortSteps(st)[0] || null;
}
/** Parçalı kalıpta bir bölümün durumu: plandaki adımlarından türetilir */
function segStatus(m, g) {
  if (g.durum) return g.durum;
  const st = (m.plan || []).filter(s => s.segmentId === g.id);
  const join = (m.plan || []).filter(s => s.tur === 'birlesim' && (!s.segmentId || s.segmentId === g.id));
  if (join.length && join.every(stepDone)) return 'Birleştirildi';
  if (st.length && st.every(stepDone)) return 'İşlendi';
  if (st.some(s => s.durum === 'Devam ediyor' || stepDone(s)) || st.some(s => num(s.sure))) return 'İşlemede';
  return 'Bekliyor';
}

/** Parçanın günlük üretim kapasitesi (adet/gün): parçaya özel değer → genel varsayılan → 1 */
/** Döküm süresine göre otomatik günlük üretim: günlük mesai (ör. 9 sa) ÷ döküm süresi, aşağı yuvarlanır, en az 1 (ör. 9 ÷ 4 = 2 adet) */
const autoDailyCap = p => Math.max(1, Math.floor(gunlukSaat() / Math.max(0.05, taskHours({ k: 'dokum' }, p)) + 1e-6));
/** Kalıp başına günlük üretim: parçada elle girilmişse o, yoksa döküm süresinden otomatik */
const partDailyCap = p => num(p?.gunlukAdet) || autoDailyCap(p);
/** Kalıp adedi: MDF model → FRP kalıp yönteminde modelden alınan FRP kalıp sayısı, diğerlerinde 1 */
const moldCopies = m => m && m.tip === 'model-frp' ? Math.max(1, Math.round(num(m.kopyaAdedi)) || 1) : 1;
/** Üretim kaydında aynı anda kullanılan kalıp sayısı (eski kayıtlarda 1) */
const recMolds = r => Math.max(1, Math.round(num(r.kalipSayisi)) || 1);
/** Kaydın günlük kapasitesi = kalıp başına günlük üretim × kullanılan kalıp sayısı; ancak bir günde mesaiye sığan döküm sayısını aşmaz */
const recCap = r => { const p = part(r.parcaId); return Math.min(partDailyCap(p) * recMolds(r), Math.max(partDailyCap(p), autoDailyCap(p))); };
/** Kalıbın toplam ömrü (baskı): tek kalıp ömrü × kalıp adedi */
const moldLife = m => num(m.omur) * moldCopies(m);
/* ---------- Montaj parçaları ve parçaya özel ek üretim adımları ----------
 * Montaj parçası (p.montaj): kendi kalıbı / dökümü yoktur, p.bilesenler: [{ id, parcaId, adet }] parçalarından oluşur.
 * Montaj parçasının üretim kaydı girilince her bileşen için bağlı üretim kaydı (montajKayitId) otomatik oluşturulur.
 * p.ekIsler: [{ id, tur ('birlesim' | 'diger'), ad, sekil ('civata' | 'yapistirma'), bilesenId, gecikme, personelId, sureAdet (saat/adet), renk, not }]
 * Birleştirme adımları yalnızca montaj parçalarında vardır; braket yapıştırma vb. her parçada olabilir.
 * Tekil parçada gecikme dökümden, montaj parçasında bileşenlerin hazır olmasından sonraki iş günüdür. */
const EK_RENK = '#5c6bc0', BIRLESIM_RENK = '#00897b';
const BIRLESIM_SEKILLERI = [{ v: 'civata', t: 'Cıvatalı' }, { v: 'yapistirma', t: 'Yapıştırma' }];
const EK_IS_ONERI = ['Braket yapıştırma', 'Bağlantı elemanı / insert', 'Delik delme / kesim', 'Astarlama', 'Boya', 'Paketleme'];
const isAssembly = p => !!(p && p.montaj);
/** Montaj parçasının geçerli bileşenleri */
const partComps = p => isAssembly(p) ? (p.bilesenler || []).filter(b => b.parcaId && part(b.parcaId) && b.parcaId !== p.id) : [];
const compQty = b => Math.max(1, num(b.adet) || 1);
/** Bir parçanın kullanıldığı montaj parçaları */
const usedInAssemblies = id => S.parts.filter(a => partComps(a).some(b => b.parcaId === id));
const sekilTxt = v => BIRLESIM_SEKILLERI.find(x => x.v === v)?.t || '';
/** Ek adımın adı ve açıklaması */
function ekDef(e, p) {
  const b = e.tur === 'birlesim';
  const comp = b && e.bilesenId ? part(e.bilesenId) : null;
  const ad = e.ad || (b ? `Birleştirme${e.sekil ? ' (' + sekilTxt(e.sekil).toLocaleLowerCase('tr') + ')' : ''}` : 'Ek adım');
  const detay = b ? [sekilTxt(e.sekil) || 'şekil seçilmedi', comp ? `${comp.kod || comp.ad} × ${fmt(compQty(partComps(p).find(x => x.parcaId === comp.id) || {}), 0)}` : 'tüm bileşenler'].join(' · ') : '';
  return { ...e, ad, detay, ek: true, birlesim: b, renk: e.renk || (b ? BIRLESIM_RENK : EK_RENK) };
}
/** Parçanın tüm üretim işleri: tekil parçada standart işler + ek adımlar, montaj parçasında yalnızca montaj adımları */
const taskDefs = p => isAssembly(p) ? (p.ekIsler || []).map(e => ekDef(e, p))
  : [...(S.params.uretimIsleri || []), ...((p && p.ekIsler) || []).filter(e => e.tur !== 'birlesim').map(e => ekDef(e, p))];
/** Montaj bileşen kontrolü: her bileşen için gereken ve üretilen/planlanan adet. extra: kaydedilmemiş kaydın adedi, haric: hariç tutulacak kayıt */
function assemblyCheck(p, { extra = 0, haric = '' } = {}) {
  const sum = pid => S.prods.filter(r => r.parcaId === pid && r.id !== haric && r.montajKayitId !== haric).reduce((t, r) => t + num(r.adet), 0);
  const own = S.prods.filter(r => r.parcaId === p.id && r.id !== haric).reduce((t, r) => t + num(r.adet) + num(r.fireAdet), 0) + num(extra);
  return partComps(p).map(b => {
    const need = own * compQty(b), have = sum(b.parcaId) + (haric ? num(extra) * compQty(b) : 0);
    return { b, comp: part(b.parcaId), need, have, ok: have >= need };
  });
}
/** Plana göre hammadde satırları ve işçilik saati (n adet) */
const planUsage = (p, n) => Object.entries(partPlan(p).usage).map(([mid, q]) => ({ id: uid(), malzemeId: mid, miktar: +(q * n).toFixed(3) }));
const planHours = (p, n) => +(((isAssembly(p) ? 0 : num(p.sure)) + (p.ekIsler || []).filter(e => isAssembly(p) || e.tur !== 'birlesim').reduce((t, e) => t + num(e.sureAdet), 0)) * n).toFixed(2);
/**
 * Montaj kaydının bileşen kayıtlarını oluşturur / günceller. Dönüş: { save: [kayıtlar], del: [kayıtlar] } (S.prods'a dokunmaz).
 * Bileşen kaydı elle düzenlenmemişse (oto) hammadde ve süre de plana göre yenilenir.
 */
function assemblyChildren(r) {
  const p = part(r.parcaId), n = num(r.adet) + num(r.fireAdet);
  const old = S.prods.filter(c => c.montajKayitId === r.id);
  const comps = partComps(p);
  const save = comps.map(b => {
    const cp = part(b.parcaId), qty = n * compQty(b);
    const ex = old.find(c => c.parcaId === b.parcaId);
    const c = ex ? clone(ex) : { id: uid(), parcaId: b.parcaId, fireAdet: 0, personelId: (S.params.uretimIsleri || []).find(x => x.k === 'dokum')?.personelId || '', fireNedeni: '', not: '', oto: true, montajKayitId: r.id };
    if (!ex) { const m = S.molds.find(m => m.parcaId === b.parcaId); c.kalipId = m?.id || ''; c.kalipSayisi = moldCopies(m); }
    Object.assign(c, { tarih: r.tarih, projeId: cp.projeId || r.projeId || '', adet: qty, lot: r.lot || c.lot || '' });
    if (c.oto) { c.kullanim = planUsage(cp, qty + num(c.fireAdet)); c.sure = planHours(cp, qty + num(c.fireAdet)); }
    return c;
  });
  return { save, del: old.filter(c => !comps.some(b => b.parcaId === c.parcaId)) };
}
/** Kaydın işleri: parçanın iş tanımları; kayıtta kapatılan (kapali) işler çıkarılır. */
/** Kalıp tamiri ve ayırıcı uygulaması parça üretiminin (dökümün) içindedir: ayrı süre / ayrı çubuk yoktur */
const DOKUM_DAHIL = ['tamir', 'ayirici'];
const inDokum = is => DOKUM_DAHIL.includes(is?.k);
/** Dökümün içinde yapılan işlerin adları (kayıtta kapatılmamış olanlar) */
const dokumIncluded = r => (S.params.uretimIsleri || []).filter(is => {
  if (!inDokum(is)) return false;
  if (!r?.isler) return true;
  const x = r.isler.find(y => y.isId === is.id);
  return x ? !x.kapali : false; // eski kayıtlarda listede olmayan standart iş kapalıdır
}).map(is => is.ad);
/** Dökümün içindeki işlerin kısa metni: "kalıp tamiri + ayırıcı uygulaması dahil" */
const dokumIncludedTxt = r => { const l = dokumIncluded(r); return l.length ? l.map(x => x.toLocaleLowerCase('tr')).join(' + ') + ' dahil' : ''; };
function recTasks(r) {
  const defs = taskDefs(part(r.parcaId)).filter(is => !inDokum(is));
  const list = defs.map(is => {
    const x = r.isler ? r.isler.find(y => y.isId === is.id) : null;
    if (r.isler && (x ? x.kapali : !is.ek)) return null; // eski kayıtlarda listede olmayan standart iş kapalıdır
    return { isId: is.id, personelId: x ? x.personelId : is.personelId || '', is };
  }).filter(Boolean);
  // döküm işinin personeli kaydın operatörüdür
  list.forEach(x => { if (x.is.k === 'dokum') x.personelId = r.personelId || x.personelId; });
  return list;
}
/** Bir işin günleri: her baz günden gecikme kadar iş günü sonra, personelin çalıştığı ilk gün */
const taskDay = (d, g, pid) => g ? shiftWork(addDays(d, 1), g - 1, pid) : nextWorkday(d, pid);

/* ---------- Saatlik üretim planı ----------
 * Zaman, mutlak saat olarak tutulur: T = gün numarası × 24 + saat (ör. 08:30 → 8,5).
 * Mesai: genel.mesaiBas (ör. "08:00") ve genel.gunlukSaat (ör. 9). Her kişi aynı anda tek iş yapar.
 * Her kaydın dökümleri partiler hâlinde yapılır (parti = günlük kapasite = kalıp başına günlük üretim × kalıp sayısı).
 * Bir günde bitebilecek işler bölünmeden tek seferde yapılır (ör. döküm akşam başlayıp ertesi güne taşmaz); daha uzun işler günlere bölünür.
 * Bir partinin işleri sırayla yapılır: kalıp tamiri → ayırıcı → döküm → (kür) → trimleme → ek adımlar.
 * Bir iş, önceki iş bitmeden ve kendi personelinin boş / çalışır olduğu saate kadar başlamaz; böylece bir kişinin izni
 * veya yoğunluğu sonraki işleri de kaydırır. Kayıtta bir iş için "en erken başlangıç" tarihi verilirse sonrakiler ona göre kayar. */
const mesaiBas = () => { const [h, m] = String(S.params.genel.mesaiBas || '08:00').split(':').map(Number); return (h || 0) + (m || 0) / 60; };
const gunlukSaat = () => Math.min(24, Math.max(1, num(S.params.genel.gunlukSaat) || 9));
const dayNum = d => Math.round(dParse(d) / 864e5);
const dateOfT = T => new Date(Math.floor(T / 24) * 864e5).toISOString().slice(0, 10);
const hourOfT = T => T - Math.floor(T / 24) * 24;
const dayStartT = (d, pid) => { const x = nextWorkday(d, pid); return dayNum(x) * 24 + mesaiBas(); };
const hm = h => { const t = Math.round(h * 60); return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
const fmtH = h => fmt(h, 2) + ' sa';
/** Bir işin adet başına süresi (saat) */
function taskHours(is, p) {
  if (is.k === 'dokum') return num(p?.dokumSaat) || num(p?.sure) || 1;
  if (is.ek) return num(is.sureAdet) || 0.5;
  return num(p?.isSure?.[is.id]) || num(is.saat) || 0.5;
}
/** Kür: dökümden sonra kalıptan çıkarma ve sonraki işler için bekleme. Boşsa ertesi iş gününe kadar. */
const kurReady = (p, dokumEnd) => num(p?.kurSaat) ? dokumEnd + num(p.kurSaat) : dayStartT(addDays(dateOfT(dokumEnd), 1));

let PLAN_VER = 0, PLAN_CACHE = null;
const invalidatePlan = () => { PLAN_VER++; };
/** Tüm üretim kayıtlarının saatlik planı (önbellekli) */
function planAll() {
  if (PLAN_CACHE && PLAN_CACHE.ver === PLAN_VER && PLAN_CACHE.prods === S.prods && PLAN_CACHE.n === S.prods.length) return PLAN_CACHE.res;
  const res = computePlan();
  PLAN_CACHE = { ver: PLAN_VER, prods: S.prods, n: S.prods.length, res };
  return res;
}
function computePlan() {
  const WS = mesaiBas(), WE = WS + gunlukSaat();
  const busy = {};
  /** pid'in readyT'den itibaren dur saatlik işi: boş mesai saatlerine yerleştirir (gerekirse günlere böler) */
  const place = (pid, readyT, dur) => {
    const segs = []; let left = Math.max(0.05, dur), t = readyT, d = dateOfT(readyT);
    const B = pid ? (busy[pid] ||= []) : [];
    // bir günde bitebilecek iş bölünmez: aynı gün içinde kesintisiz boşluk aranır
    if (left <= WE - WS + 1e-6) {
      for (let i = 0; i < 1000; i++) {
        if (isWorkday(d, pid)) {
          const base = dayNum(d) * 24, we = base + WE;
          let cur = Math.max(t, base + WS);
          for (const x of B) {
            if (x[1] <= cur + 1e-6 || x[0] >= we) continue;
            if (x[0] >= cur + left - 1e-6) break;
            cur = Math.max(cur, x[1]);
          }
          if (cur + left <= we + 1e-6) { segs.push([cur, cur + left]); break; }
        }
        d = addDays(d, 1); t = dayNum(d) * 24;
      }
      if (pid) { B.push(...segs.map(x => [x[0], x[1]])); B.sort((a, b) => a[0] - b[0]); }
      return segs;
    }
    for (let i = 0; i < 1000 && left > 1e-6; i++) {
      if (isWorkday(d, pid)) {
        const base = dayNum(d) * 24, we = base + WE;
        let cur = Math.max(t, base + WS);
        while (cur < we - 1e-6 && left > 1e-6) {
          const bi = B.find(x => x[1] > cur + 1e-6 && x[0] < we - 1e-6);
          if (bi && bi[0] <= cur + 1e-6) { cur = bi[1]; continue; }
          const lim = bi ? Math.min(we, bi[0]) : we, take = Math.min(left, lim - cur);
          if (take <= 1e-6) break;
          const last = segs[segs.length - 1];
          if (last && Math.abs(last[1] - cur) < 1e-6) last[1] += take; else segs.push([cur, cur + take]);
          left -= take; cur += take;
        }
      }
      d = addDays(d, 1); t = dayNum(d) * 24;
    }
    if (pid) { B.push(...segs.map(x => [x[0], x[1]])); B.sort((a, b) => a[0] - b[0]); }
    return segs;
  };
  const entries = {};
  const mkEntry = (r, p, extra) => ({ r, p, qty: num(r.adet) + num(r.fireAdet), batches: [], tasks: recTasks(r).map(t => ({ ...t, segs: [], hours: 0, over: r.isler?.find(y => y.isId === t.isId)?.bas || '' })), ...extra });
  /** Bir partinin işlerini sırayla yerleştirir */
  const runBatch = (e, q, readyT, opts = {}) => {
    let prev = readyT, dokumEnd = null, dokumDay = null, firstT = null;
    const p = e.p;
    e.tasks.forEach(t => {
      let rd = prev;
      if (t.over) rd = Math.max(rd, dayStartT(t.over, t.personelId));
      const g = num(t.is.gecikme);
      if (opts.montaj) { if (g) rd = Math.max(rd, dayStartT(shiftWork(addDays(dateOfT(readyT), 1), g - 1, t.personelId), t.personelId)); }
      else if (dokumEnd != null) {
        rd = Math.max(rd, kurReady(p, dokumEnd));
        if (g) rd = Math.max(rd, dayStartT(shiftWork(addDays(dokumDay, 1), g - 1, t.personelId), t.personelId));
      }
      const segs = place(t.personelId, rd, taskHours(t.is, p) * q);
      if (!segs.length) return;
      segs.forEach(x => t.segs.push({ d: dateOfT(x[0]), a: hourOfT(x[0]), b: hourOfT(x[0]) + (x[1] - x[0]), q, bi: e.batches.length }));
      t.hours += segs.reduce((s, x) => s + x[1] - x[0], 0);
      if (firstT == null) firstT = segs[0][0];
      prev = segs[segs.length - 1][1];
      if (t.is.k === 'dokum') { dokumEnd = prev; dokumDay = dateOfT(segs[0][0]); }
    });
    const b = { q, d: dokumDay || dateOfT(firstT ?? readyT), startT: firstT ?? readyT, endT: prev, endD: dateOfT(prev - 1e-6), dokumEnd };
    e.batches.push(b);
    return b;
  };
  // 1) tekil parça kayıtları: partiler, en erken hazır olandan başlayarak sırayla (aynı kalıbın kayıtları art arda)
  const valid = S.prods.filter(r => r.tarih && num(r.adet) + num(r.fireAdet) > 0 && part(r.parcaId));
  const singles = valid.filter(r => !isAssembly(part(r.parcaId))).sort((a, b) => a.tarih.localeCompare(b.tarih) || String(a.id).localeCompare(String(b.id)));
  const queue = {};
  singles.forEach(r => { const k = r.kalipId || 'p:' + r.parcaId; (queue[k] ||= []).push(r); });
  const active = Object.values(queue).map(list => ({ list, i: 0, e: null, left: 0, ready: 0, moldFree: -Infinity }));
  const startRec = a => {
    const r = a.list[a.i], p = part(r.parcaId);
    a.e = entries[r.id] = mkEntry(r, p, { cap: recCap(r), molds: recMolds(r) });
    a.left = a.e.qty; a.ready = Math.max(dayStartT(r.tarih), a.moldFree);
  };
  active.forEach(startRec);
  for (let guard = 0; guard < 20000; guard++) {
    const live = active.filter(a => a.e);
    if (!live.length) break;
    const a = live.reduce((m, x) => x.ready < m.ready ? x : m);
    const q = Math.min(a.e.cap, a.left);
    const b = runBatch(a.e, q, a.ready);
    a.left -= q;
    const free = b.dokumEnd != null ? kurReady(a.e.p, b.dokumEnd) : dayStartT(addDays(b.d, 1));
    a.ready = free; a.moldFree = free;
    if (a.left <= 1e-9) { a.i++; a.e = null; if (a.i < a.list.length) startRec(a); }
  }
  // 2) montaj kayıtları: her montaj, bileşenlerinin işleri bitince yapılır
  valid.filter(r => isAssembly(part(r.parcaId))).sort((a, b) => a.tarih.localeCompare(b.tarih)).forEach(r => {
    const p = part(r.parcaId), e = entries[r.id] = mkEntry(r, p, { montaj: true, molds: 1, eksik: 0 });
    const qty = e.qty, start = dayStartT(r.tarih);
    const unit = new Array(qty).fill(start);
    partComps(p).forEach(b => {
      const ch = S.prods.find(c => c.montajKayitId === r.id && c.parcaId === b.parcaId);
      const ce = ch && entries[ch.id];
      const list = ce ? ce.batches.flatMap(x => Array(Math.max(0, Math.round(x.q))).fill(x.endT)) : [];
      const k = compQty(b);
      for (let u = 0; u < qty; u++) {
        const T = list[(u + 1) * k - 1];
        if (T == null) e.eksik = Math.max(e.eksik, qty - u);
        const v = T ?? list[list.length - 1];
        if (v != null && v > unit[u]) unit[u] = v;
      }
    });
    const groups = {};
    unit.forEach(T => groups[T] = (groups[T] || 0) + 1);
    Object.keys(groups).map(Number).sort((a, b) => a - b).forEach(T => runBatch(e, groups[T], T, { montaj: true }));
    e.cap = Math.max(1, ...Object.values(groups));
  });
  // özet alanlar
  Object.values(entries).forEach(e => {
    e.tasks.forEach(t => { t.days = [...new Set(t.segs.map(x => x.d))].sort(); });
    const all = e.tasks.flatMap(t => t.days).sort();
    e.days = [...new Set(e.batches.map(b => b.d))].sort();
    e.n = e.batches.length;
    e.bas = all[0] || e.days[0]; e.bit = all[all.length - 1] || e.bas;
    e.ready = e.batches.map(b => ({ d: b.endD, q: b.q, T: b.endT }));
  });
  const byPart = {};
  Object.values(entries).forEach(e => (byPart[e.r.parcaId] ||= []).push(e));
  Object.values(byPart).forEach(l => l.sort((a, b) => a.r.tarih.localeCompare(b.r.tarih)));
  return { entries, byPart, busy };
}
/** Bir parçanın üretim kayıtlarının planı */
const prodSchedule = partId => planAll().byPart[partId] || [];
/** Bir kaydın planı */
const recPlan = id => planAll().entries[id] || null;
/* ---------- Malzeme stoku ve planlanan kullanım ----------
 * S.stock: [{ id, tarih, malzemeId, tur ('giris' | 'cikis' | 'sayim'), miktar, durum ('geldi' | 'bekleniyor'), tedarikci, not }]
 * Sayım: o günün sonundaki stok miktarı. Üretim kayıtlarının malzemesi her partinin döküm gününde tüketilir
 * (kayıttaki hammadde satırları, yoksa parça planı); kalıp malzemeleri satır tarihinde tüketilir.
 * Malzemede kritikStok (alt sınır) ve tedarikGun (tedarik süresi) tutulur.
 * Hiç hareketi (sayım / giriş) olmayan malzemenin stoku takip edilmez: planlanan ihtiyacı gösterilir, bildirim üretilmez. */
const STOK_TURLERI = [{ v: 'giris', t: 'Giriş / tedarik' }, { v: 'cikis', t: 'Çıkış (elle)' }, { v: 'sayim', t: 'Sayım (gün sonu stok)' }];
/** Tüm tüketim olayları: { d, malzemeId, q, src, link } */
function consumptionEvents() {
  const out = [];
  Object.values(planAll().entries).forEach(e => {
    const r = e.r, p = e.p, qty = e.qty || 1;
    const per = (r.kullanim || []).filter(x => x.malzemeId && num(x.miktar)).length
      ? (r.kullanim || []).filter(x => x.malzemeId).map(x => [x.malzemeId, num(x.miktar) / qty])
      : Object.entries(partPlan(p).usage);
    const src = `${partLabel(p)}${r.lot ? ' · ' + r.lot : ''} (${trDate(r.tarih)})`;
    e.batches.forEach(b => per.forEach(([mid, u]) => { if (u > 0) out.push({ d: b.d, malzemeId: mid, q: u * b.q, src, link: '#uretim', rid: r.id }); }));
  });
  S.molds.forEach(m => (m.malzeme || []).forEach(x => { if (x.malzemeId && num(x.miktar) && x.tarih) out.push({ d: x.tarih, malzemeId: x.malzemeId, q: num(x.miktar), src: moldLabel(m) + ' (kalıp)', link: '#kalip/' + m.id }); }));
  return out;
}
/** Proje hedeflerinden henüz üretim kaydı girilmemiş adetlerin malzemesi (termin gününde) */
function targetEvents() {
  const out = [];
  S.projects.filter(pr => !['Tamamlandı', 'İptal'].includes(pr.durum)).forEach(pr => Object.entries(pr.hedefler || {}).forEach(([pid, h]) => {
    const p = part(pid); if (!p) return;
    const done = S.prods.filter(r => r.parcaId === pid).reduce((t, r) => t + num(r.adet), 0), rest = num(h) - done;
    if (rest <= 0) return;
    const d = pr.termin && pr.termin > today() ? pr.termin : addDays(today(), 1);
    const add = (pp, n) => { Object.entries(partPlan(pp).usage).forEach(([mid, u]) => out.push({ d, malzemeId: mid, q: u * n, src: `${projCode(pr.id)} hedefi: ${partLabel(pp)} × ${fmt(n, 0)}`, link: '#proje/' + pr.id, hedef: true })); partComps(pp).forEach(b => add(part(b.parcaId), n * compQty(b))); };
    add(p, rest);
  }));
  return out;
}
/**
 * Malzeme bazında stok projeksiyonu.
 * Dönüş: { [malzemeId]: { m, stok, plan30, planAll, bekleyen, min, minD, eksikD, eksik, kritikD, events, son } }
 */
function stockProjection({ hedef = !!S.params.genel.stokHedefDahil } = {}) {
  const t = today(), t30 = addDays(t, 30);
  const cons = consumptionEvents().concat(hedef ? targetEvents() : []);
  const res = {};
  const get = id => res[id] ||= { m: mat(id), stok: 0, plan30: 0, planAll: 0, bekleyen: 0, gecikenTedarik: 0, events: [] };
  S.params.malzemeler.forEach(m => get(m.id));
  const byMat = {};
  (S.stock || []).forEach(x => (byMat[x.malzemeId] ||= { mv: [], cons: [] }).mv.push(x));
  cons.forEach(x => (byMat[x.malzemeId] ||= { mv: [], cons: [] }).cons.push(x));
  Object.entries(byMat).forEach(([id, { mv, cons }]) => {
    const R = get(id);
    // stok takibi ilk hareketle (tercihen sayım) başlar; öncesindeki tüketim dikkate alınmaz
    R.takip = mv.length > 0;
    const sayim = mv.filter(x => x.tur === 'sayim' && x.tarih <= t).sort((a, b) => a.tarih.localeCompare(b.tarih)).pop();
    const first = mv.map(x => x.tarih).sort()[0];
    const from = sayim ? sayim.tarih : first ? addDays(first, -1) : t;
    let stok = sayim ? num(sayim.miktar) : 0;
    mv.forEach(x => {
      if (x === sayim || x.tur === 'sayim' || x.tarih <= from) return;
      if (x.tur === 'giris') { if (x.durum === 'bekleniyor') return; if (x.tarih <= t) stok += num(x.miktar); }
      if (x.tur === 'cikis' && x.tarih <= t) stok -= num(x.miktar);
    });
    cons.forEach(x => { if (x.d > from && x.d <= t) stok -= x.q; });
    R.stok = stok;
    // gelecek olaylar
    const ev = [];
    mv.forEach(x => {
      if (x.tur === 'giris' && x.durum === 'bekleniyor') { const d = x.tarih > t ? x.tarih : addDays(t, 1); ev.push({ d, q: num(x.miktar), src: `Beklenen tedarik${x.tedarikci ? ' · ' + x.tedarikci : ''}${x.tarih <= t ? ' (gecikti)' : ''}`, mv: x }); R.bekleyen += num(x.miktar); if (x.tarih < t) R.gecikenTedarik++; }
      else if (x.tur === 'giris' && x.tarih > t) { ev.push({ d: x.tarih, q: num(x.miktar), src: 'Giriş', mv: x }); R.bekleyen += num(x.miktar); }
      else if (x.tur === 'cikis' && x.tarih > t) ev.push({ d: x.tarih, q: -num(x.miktar), src: 'Çıkış', mv: x });
    });
    cons.forEach(x => { if (x.d > t) { ev.push({ d: x.d, q: -x.q, src: x.src, link: x.link, hedef: x.hedef }); R.planAll += x.q; if (x.d <= t30) R.plan30 += x.q; } });
    ev.sort((a, b) => a.d.localeCompare(b.d) || b.q - a.q);
    let bal = stok, min = stok, minD = t;
    const kritik = num(R.m?.kritikStok);
    ev.forEach(x => { bal += x.q; x.bal = bal; if (bal < min - 1e-9) { min = bal; minD = x.d; } if (bal < -1e-6 && !R.eksikD) R.eksikD = x.d; if (kritik && bal < kritik && !R.kritikD) R.kritikD = x.d; });
    if (kritik && stok < kritik && !R.kritikD) R.kritikD = t;
    R.events = ev; R.son = bal; R.min = min; R.minD = minD; R.eksik = min < -1e-6 ? -min : 0;
    if (stok < -1e-6) { R.eksikD ||= t; }
  });
  return res;
}
/** Tedarik bildirimleri: eksik (stok yetmiyor), kritik seviye, gecikmiş tedarik */
function stockAlerts(proj = stockProjection()) {
  const out = [];
  Object.entries(proj).forEach(([id, R]) => {
    if (!R.m || !R.takip) return;
    const tg = num(R.m.tedarikGun);
    if (R.eksik > 1e-6 || R.stok < -1e-6) {
      const orderBy = tg && R.eksikD ? addDays(R.eksikD, -tg) : '';
      out.push({ lvl: 'bad', id, m: R.m, d: R.eksikD, txt: `${R.eksikD <= today() ? 'Stok şu an yetersiz' : trDate(R.eksikD) + ' tarihinde stok bitiyor'} · toplam ${fmt(Math.max(R.eksik, -R.stok), 2)} ${R.m.birim} ek tedarik gerekli${orderBy ? ` · tedarik süresi ${fmt(tg, 0)} gün → ${orderBy <= today() ? '<b>hemen sipariş verin</b>' : 'en geç ' + trDate(orderBy) + ' sipariş verin'}` : ''}`, miktar: Math.max(R.eksik, -R.stok) });
    } else if (R.kritikD) out.push({ lvl: 'warn', id, m: R.m, d: R.kritikD, txt: `${R.kritikD <= today() ? 'Stok kritik seviyenin altında' : trDate(R.kritikD) + ' tarihinde kritik seviyenin altına iniyor'} (kritik: ${fmt(R.m.kritikStok, 2)} ${R.m.birim})` });
    if (R.gecikenTedarik) out.push({ lvl: 'warn', id, m: R.m, d: today(), txt: `${R.gecikenTedarik} beklenen tedarik gecikti (tarihi geçti, teslim alınmadı)` });
  });
  return out.sort((a, b) => (a.lvl === 'bad' ? 0 : 1) - (b.lvl === 'bad' ? 0 : 1) || (a.d || '').localeCompare(b.d || ''));
}
/** Sol menüdeki bildirim rozetini günceller */
function refreshAlerts() {
  const el = $('#stok-badge'); if (!el) return;
  try {
    const a = stockAlerts(), bad = a.filter(x => x.lvl === 'bad').length;
    el.textContent = a.length || ''; el.className = 'nav-badge' + (bad ? ' bad' : a.length ? ' warn' : '');
    el.title = a.length ? `${bad} malzeme için tedarik gerekli, ${a.length - bad} uyarı` : '';
  } catch (e) { console.error(e); }
}

/** Ardışık günleri parçalara ayırır: ['01','02','04'] → [['01','02'],['04']] */
function dayRuns(days) {
  const out = [];
  days.forEach(d => { const l = out[out.length - 1]; if (l && addDays(l[l.length - 1], 1) === d) l.push(d); else out.push([d]); });
  return out;
}
const moldUse = id => S.prods.filter(p => p.kalipId === id).reduce((s, p) => s + num(p.adet) + num(p.fireAdet), 0);

/* ---------- Arayüz yardımcıları ---------- */
function toast(msg, type = '', ms = 2600) {
  const t = $('#toast');
  const d = document.createElement('div');
  d.className = 'toast ' + type; d.textContent = msg;
  t.appendChild(d);
  setTimeout(() => d.classList.add('out'), ms);
  setTimeout(() => d.remove(), ms + 400);
}

function modal(title, body, { onSave, saveLabel = 'Kaydet', wide = false, onOpen } = {}) {
  const root = $('#modal-root');
  const w = document.createElement('div');
  w.className = 'modal-back';
  w.innerHTML = `<div class="modal ${wide ? 'wide' : ''}">
    <div class="modal-head"><h3>${esc(title)}</h3><button class="icon" data-close title="Kapat">✕</button></div>
    <div class="modal-body"></div>
    <div class="modal-foot"><button class="btn ghost" data-close>Vazgeç</button>${onSave ? `<button class="btn primary" data-save>${esc(saveLabel)}</button>` : ''}</div>
  </div>`;
  const b = $('.modal-body', w);
  if (typeof body === 'string') b.innerHTML = body; else b.appendChild(body);
  root.appendChild(w);
  const close = () => w.remove();
  $$('[data-close]', w).forEach(x => x.onclick = close);
  w.addEventListener('mousedown', e => { if (e.target === w) close(); });
  if (onSave) $('[data-save]', w).onclick = async () => { if ((await onSave(b)) !== false) close(); };
  onOpen && onOpen(b);
  return { el: b, close };
}

function confirmBox(msg) {
  return new Promise(res => {
    const m = modal('Onay', `<p>${esc(msg)}</p>`, { onSave: () => res(true), saveLabel: 'Evet' });
    $$('[data-close]', m.el.closest('.modal')).forEach(x => x.addEventListener('click', () => res(false)));
  });
}

const opts = (list, sel, { empty = '— seçiniz —', label = x => x.ad } = {}) =>
  (empty !== null ? `<option value="">${esc(empty)}</option>` : '') +
  list.map(x => `<option value="${esc(x.id)}" ${x.id === sel ? 'selected' : ''}>${esc(label(x))}</option>`).join('');
const optsStr = (list, sel) => list.map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');

/**
 * Satır düzenleyici: rows dizisini doğrudan düzenler.
 * fields: [{key,label,type:'text'|'number'|'date'|'select'|'calc', options:()=>[{v,t}] , calc:(row)=>html, w}]
 */
function rowEditor(el, cfg) {
  const { rows, fields, onChange, addLabel = 'Satır ekle', newRow = () => ({}), reorder = false, footer } = cfg;
  const optHtml = (f, r) => {
    const list = typeof f.options === 'function' ? f.options(r) : f.options;
    return list.map(o => { const v = typeof o === 'object' ? o.v : o; const t = typeof o === 'object' ? o.t : o; return `<option value="${esc(v)}" ${String(r[f.key] ?? '') === String(v) ? 'selected' : ''}>${esc(t)}</option>`; }).join('');
  };
  const cell = (f, r) => {
    if (f.type === 'calc') return `<span class="calc" data-calc="${f.key}">${f.calc(r)}</span>`;
    if (f.type === 'select' && f.hide && f.hide(r)) return '<span class="muted">—</span>';
    if (f.type === 'select') return `<select data-k="${f.key}">${optHtml(f, r)}</select>`;
    const t = f.type === 'number' ? 'number" step="any' : (f.type || 'text');
    if (f.hide && f.hide(r)) return '';
    return `<input type="${t}" data-k="${f.key}" value="${esc(r[f.key] ?? '')}" ${f.ph ? `placeholder="${esc(f.ph)}"` : ''} ${f.list ? `list="${f.list}"` : ''}>`;
  };
  function render() {
    el.innerHTML = `<div class="tbl-wrap"><table class="grid edit">
      <thead><tr>${reorder ? '<th class="ord-h">#</th>' : ''}${fields.map(f => `<th ${f.w ? `style="width:${f.w}"` : ''} class="${f.type === 'number' || f.type === 'calc' ? 'r' : ''}">${f.label}</th>`).join('')}<th class="act-h"></th></tr></thead>
      <tbody>${rows.length ? rows.map((r, i) => `<tr data-i="${i}">${reorder ? `<td class="ord"><b>${i + 1}</b><span><button class="mini" data-up title="Yukarı">▲</button><button class="mini" data-down title="Aşağı">▼</button></span></td>` : ''}${fields.map(f => `<td class="${f.type === 'number' || f.type === 'calc' ? 'r' : ''}">${cell(f, r)}</td>`).join('')}<td class="act"><button class="icon danger" data-del title="Satırı sil">✕</button></td></tr>`).join('')
        : `<tr><td colspan="${fields.length + 2}" class="empty">Henüz kayıt yok</td></tr>`}</tbody>
      ${footer ? `<tfoot>${footer(rows)}</tfoot>` : ''}
    </table></div>
    <button class="btn sm" data-add>+ ${esc(addLabel)}</button>`;
  }
  function refreshCalc(tr, r) {
    fields.filter(f => f.type === 'calc').forEach(f => { const c = $(`[data-calc="${f.key}"]`, tr); if (c) c.innerHTML = f.calc(r); });
    if (footer) { const tf = $('tfoot', el); if (tf) tf.innerHTML = footer(rows); }
  }
  el.onchange = e => {
    const k = e.target.dataset.k; if (!k) return;
    const tr = e.target.closest('tr'); const r = rows[+tr.dataset.i];
    const f = fields.find(x => x.key === k);
    r[k] = f.type === 'number' ? (e.target.value === '' ? '' : num(e.target.value)) : e.target.value;
    f.onSet && f.onSet(r);
    if (f.rerender) render(); else refreshCalc(tr, r);
    onChange && onChange();
  };
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-add')) { rows.push(newRow()); render(); onChange && onChange(); const last = $$('tbody tr', el).pop(); last && $('input,select', last)?.focus(); return; }
    const tr = b.closest('tr'); if (!tr) return; const i = +tr.dataset.i;
    if (b.hasAttribute('data-del')) rows.splice(i, 1);
    else if (b.hasAttribute('data-up') && i > 0) [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]];
    else if (b.hasAttribute('data-down') && i < rows.length - 1) [rows[i + 1], rows[i]] = [rows[i], rows[i + 1]];
    else return;
    render(); onChange && onChange();
  };
  render();
  /** Tüm satırların hesaplanan hücrelerini (odak kaybetmeden) günceller */
  const refreshAll = () => $$('tbody tr[data-i]', el).forEach(tr => refreshCalc(tr, rows[+tr.dataset.i]));
  return { render, refreshAll };
}

/** Basit form alanlarını bir nesneye bağlar (data-f="anahtar") */
function bindForm(el, obj, onChange) {
  $$('[data-f]', el).forEach(inp => {
    const k = inp.dataset.f;
    if (inp.type === 'checkbox') inp.checked = !!obj[k]; else inp.value = obj[k] ?? '';
    inp.addEventListener('change', () => {
      obj[k] = inp.type === 'checkbox' ? inp.checked : (inp.type === 'number' ? (inp.value === '' ? '' : num(inp.value)) : inp.value);
      onChange && onChange(k);
    });
  });
}

function debounce(fn, ms = 300) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

function download(name, content, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function toCSV(head, rows) {
  const q = v => { const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '﻿' + [head, ...rows].map(r => r.map(q).join(';')).join('\r\n');
}

/** Basit sütun grafiği (SVG) – series: [{key,label,color}] yığılmış */
function barChart(data, series, { h = 220, unit = '' } = {}) {
  if (!data.length) return '<div class="empty">Veri yok</div>';
  const W = Math.max(520, data.length * 34), pad = { l: 44, r: 10, t: 14, b: 40 };
  const max = Math.max(1, ...data.map(d => series.reduce((s, x) => s + (d[x.key] || 0), 0)));
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); const n = max / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; })();
  const ih = h - pad.t - pad.b, iw = W - pad.l - pad.r, bw = iw / data.length;
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const v = nice * i / 4, y = pad.t + ih - ih * v / nice;
    g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" class="gl"/><text x="${pad.l - 6}" y="${y + 4}" text-anchor="end" class="ax">${fmt(v, 1)}</text>`;
  }
  data.forEach((d, i) => {
    let y = pad.t + ih; const x = pad.l + i * bw + bw * 0.15, w = bw * 0.7;
    series.forEach(s => {
      const v = d[s.key] || 0; if (!v) return;
      const hh = ih * v / nice; y -= hh;
      g += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${s.color}" rx="2"><title>${esc(d.label)} · ${esc(s.label)}: ${fmt(v)} ${unit}</title></rect>`;
    });
    const step = Math.ceil(data.length / 20);
    if (i % step === 0) g += `<text x="${x + w / 2}" y="${h - pad.b + 16}" text-anchor="middle" class="ax">${esc(d.label)}</text>`;
  });
  const legend = series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.label)}</span>`).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" style="min-width:${Math.min(W, 520)}px">${g}</svg><div class="legend">${legend}</div></div>`;
}
