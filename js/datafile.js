/* ===== Veri klasörü: tüm veriler seçilen klasörde JSON dosyası olarak tutulur =====
 * frp-veri.json          parametreler, projeler, parçalar, kalıplar, üretim kayıtları, stok (yedek dosyasıyla aynı biçim)
 * stp/<parça id>.stp     parçaların STP dosyaları
 * yedek/frp-veri-<tarih>.json  her günün ilk kaydından önceki hâli (son 30 gün)
 * Tarayıcı veritabanı çalışma kopyası olarak kalır; her değişiklik kısa süre sonra dosyaya yazılır.
 * Klasöre erişim izni tarayıcı tarafından verilir; izin hatırlanmıyorsa her açılışta "Bağlan" ile bir tık gerekir. */
const DataDir = (() => {
  const FILE = 'frp-veri.json', KEEP = 30, DELAY = 800;
  let dir = null, timer = null, busy = null, again = false, seq = 0, dirty = false;
  let stpOps = new Map(), stpClear = false, muted = 0, wipe = false;
  const st = { state: 'none', name: '', at: '', err: '' }; // none | locked | ok | saving | error | unsupported
  const supported = () => typeof window.showDirectoryPicker === 'function';

  const meta = async () => (await DB.getMeta('datadir')) || { id: 'datadir' };
  const setMeta = async patch => DB.putMeta({ ...(await meta()), ...patch });

  /* ---------- dosya yardımcıları ---------- */
  async function readText(d, name) {
    try { return await (await (await d.getFileHandle(name)).getFile()).text(); }
    catch (e) { if (e.name === 'NotFoundError') return null; throw e; }
  }
  async function writeFile(d, name, content) {
    const w = await (await d.getFileHandle(name, { create: true })).createWritable();
    await w.write(content); await w.close();
  }
  async function removeFile(d, name) { try { await d.removeEntry(name); } catch (e) { if (e.name !== 'NotFoundError') throw e; } }
  const sub = (name, create = true) => dir.getDirectoryHandle(name, { create });
  const stpName = id => `${id}.stp`;

  /* ---------- durum göstergesi ---------- */
  const hm = iso => iso ? new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : '';
  function setStatus(state, extra = {}) { Object.assign(st, { state, err: '' }, extra); render(); }
  function render() {
    const el = document.getElementById('veri-durum'); if (!el) return;
    const n = esc(st.name || 'klasör');
    const pend = dirty ? '<div class="vd-warn">Kaydedilmemiş değişiklik var.</div>' : '';
    el.className = 'side-foot vd vd-' + st.state;
    el.innerHTML = {
      unsupported: 'Bu tarayıcı klasöre kaydetmeyi desteklemiyor (Chrome veya Edge kullanın). Veriler yalnızca tarayıcıda; düzenli yedek alın.',
      none: `<div class="vd-warn">⚠ Veriler yalnızca tarayıcıda.</div><button class="vd-btn" data-vd="choose">📁 Veri klasörü seç</button>`,
      locked: `🔒 Veri klasörü: <b>${n}</b>${pend}<button class="vd-btn" data-vd="unlock">Bağlan</button>`,
      saving: `💾 <b>${n}</b> · kaydediliyor…`,
      ok: `✔ <b>${n}</b>/${FILE}${st.at ? `<br>${hm(st.at)}'de kaydedildi` : ''}`,
      error: `<div class="vd-warn">⚠ Kaydedilemedi: ${esc(st.err)}</div><button class="vd-btn" data-vd="retry">Tekrar dene</button>`
    }[st.state] || '';
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-vd]'); if (!b) return;
    ({ choose, unlock, retry: () => dir ? save() : unlock() })[b.dataset.vd]();
  });

  /* ---------- değişiklikleri izleme ---------- */
  DB.onWrite = (s, op, x) => {
    if (muted) return;
    if (s === 'params' && op === 'clear') wipe = true; // tüm veri silindi / yedekten geri yükleniyor: önce dosyanın kopyası alınır
    if (s === 'files') {
      if (op === 'clear') { stpClear = true; stpOps.clear(); }
      else stpOps.set(op === 'put' ? x.id : x, op === 'put' ? x : null);
    }
    seq++;
    if (!dirty) { dirty = true; setMeta({ dirty: true }); }
    if (dir) { clearTimeout(timer); timer = setTimeout(() => { timer = null; save(); }, DELAY); }
    else render();
  };

  /* ---------- kaydetme ---------- */
  /** Günün ilk kaydından önce mevcut dosyayı yedek/ klasörüne kopyalar, eski yedekleri siler */
  async function dailyBackup(force = false) {
    const m = await meta();
    if (!force && m.backupDay === today()) return;
    const cur = await readText(dir, FILE);
    if (cur) {
      const y = await sub('yedek');
      await writeFile(y, force ? `frp-veri-${today()}-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.json` : `frp-veri-${today()}.json`, cur);
      const names = []; for await (const [k] of y.entries()) if (/^frp-veri-.*\.json$/.test(k)) names.push(k);
      for (const k of names.sort().slice(0, Math.max(0, names.length - KEEP))) await removeFile(y, k);
    }
    if (!force) await setMeta({ backupDay: today() });
  }
  async function flushStp() {
    if (!stpClear && !stpOps.size) return;
    const d = await sub('stp');
    if (stpClear) { const ks = []; for await (const [k] of d.entries()) ks.push(k); for (const k of ks) await removeFile(d, k); stpClear = false; }
    const ops = stpOps; stpOps = new Map();
    for (const [id, f] of ops) f ? await writeFile(d, stpName(id), f.data) : await removeFile(d, stpName(id));
  }
  async function save() {
    if (!dir) return;
    if (busy) { again = true; return busy; }
    busy = (async () => {
      const s0 = seq;
      setStatus('saving');
      try {
        if (wipe) { wipe = false; await dailyBackup(true); }
        await flushStp();
        await dailyBackup();
        const data = await exportData(false);
        await writeFile(dir, FILE, JSON.stringify(data, null, 1));
        if (seq === s0) { dirty = false; await setMeta({ dirty: false, last: data.tarih }); }
        else await setMeta({ last: data.tarih });
        setStatus('ok', { at: data.tarih });
      } catch (e) { console.error(e); setStatus('error', { err: e.message || String(e) }); }
    })();
    await busy; busy = null;
    if (again) { again = false; return save(); }
  }
  /** Klasördeki STP dosyalarını tarayıcıdakiyle eşitler (eksikleri yazar, artıkları siler) */
  async function syncStpOut() {
    const d = await sub('stp'), have = new Set();
    for await (const [k] of d.entries()) have.add(k);
    const files = await DB.getAll('files'), want = new Set(files.map(f => stpName(f.id)));
    for (const f of files) if (!have.has(stpName(f.id))) await writeFile(d, stpName(f.id), f.data);
    for (const k of have) if (!want.has(k)) await removeFile(d, k);
    stpOps.clear(); stpClear = false;
  }
  async function fullSave() { await syncStpOut(); seq++; dirty = true; await save(); }

  /* ---------- klasördeki veriyi yükleme ---------- */
  async function loadFromFolder(data) {
    const keep = new Map((await DB.getAll('files')).map(f => [f.id, f]));
    let d = null; try { d = await sub('stp', false); } catch (e) { /* stp klasörü yok */ }
    const files = [];
    for (const p of data.parts || []) {
      if (!p.stpAd) continue;
      let f = null;
      if (d) try { const x = await (await d.getFileHandle(stpName(p.id))).getFile(); f = { id: p.id, name: p.stpAd, size: x.size, data: await x.arrayBuffer() }; } catch (e) { /* dosya yok */ }
      files.push(f || keep.get(p.id)); // klasörde yoksa tarayıcıdaki kopya korunur
    }
    muted++;
    try { await importData(data, files.filter(Boolean)); await loadState(); }
    finally { muted--; }
    dirty = false; stpOps.clear(); stpClear = false;
    await setMeta({ dirty: false, last: data.tarih });
    syncCurSwitch(); route(); refreshAlerts();
  }
  const hasLocalData = () => S.projects.length || S.parts.length || S.molds.length || S.prods.length || S.stock.length;

  /** Klasör ile tarayıcıdaki veri farklıysa hangisinin geçerli olacağını sorar: 'file' | 'local' | null */
  function ask(data) {
    return new Promise(res => {
      const t = new Date(data.tarih).toLocaleString('tr-TR');
      const m = modal('Veri klasörü', `<p>Seçilen klasördeki <b>${FILE}</b> (${esc(t)} tarihli, ${(data.projects || []).length} proje, ${(data.parts || []).length} parça, ${(data.prods || []).length} üretim kaydı) programdaki verilerden farklı.</p>
        <p>Hangisi kullanılsın? Diğerinin bir kopyası kaybolmaması için saklanır.</p>
        <div class="btn-row"><button class="btn primary" data-k="file">📄 Klasördeki dosyayı yükle</button><button class="btn" data-k="local">💻 Programdaki veriyi dosyaya yaz</button></div>`);
      let done = false;
      $$('[data-k]', m.el).forEach(b => b.onclick = () => { done = true; m.close(); res(b.dataset.k); });
      $$('[data-close]', m.el.closest('.modal')).forEach(x => x.addEventListener('click', () => { if (!done) res(null); }));
    });
  }

  async function attach(h, fresh = false) {
    dir = h;
    setStatus('saving', { name: h.name });
    try {
      const txt = await readText(dir, FILE);
      const data = txt ? JSON.parse(txt) : null;
      if (data && data.app !== 'frp-takip') throw new Error(`${FILE} bu programa ait değil`);
      const m = await meta();
      if (!data) { await fullSave(); if (fresh) toast(`Veriler ${h.name}/${FILE} dosyasına kaydedildi`, 'ok'); return; }
      if (data.tarih === m.last) { await syncStpOut(); if (dirty) await save(); else setStatus('ok', { at: data.tarih }); return; }
      // dosya bu programın son kaydından farklı (başka klasör seçildi veya dosya dışarıdan değişti)
      let k = !hasLocalData() ? 'file' : (!fresh && !dirty ? 'file' : await ask(data));
      if (!k) { dir = null; setStatus('locked'); return; }
      if (k === 'file') {
        if (hasLocalData()) {
          const y = await sub('yedek');
          await writeFile(y, `frp-veri-program-${today()}-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.json`, JSON.stringify(await exportData(false), null, 1));
        }
        await loadFromFolder(data);
        setStatus('ok', { at: data.tarih });
        toast(`Veriler ${h.name}/${FILE} dosyasından yüklendi`, 'ok');
      } else {
        await dailyBackup(true);
        await fullSave();
        toast(`Veriler ${h.name}/${FILE} dosyasına yazıldı`, 'ok');
      }
    } catch (e) { console.error(e); dir = null; setStatus('error', { err: e.message || String(e) }); }
  }

  /* ---------- dışa açık işlemler ---------- */
  async function init() {
    if (!supported()) return setStatus('unsupported');
    const m = await meta();
    dirty = !!m.dirty;
    if (!m.handle) return setStatus('none');
    st.name = m.handle.name;
    if ((await m.handle.queryPermission({ mode: 'readwrite' })) === 'granted') await attach(m.handle);
    else setStatus('locked');
  }
  async function unlock() {
    const m = await meta();
    if (!m.handle) return choose();
    if ((await m.handle.requestPermission({ mode: 'readwrite' })) === 'granted') await attach(m.handle);
  }
  async function choose() {
    if (!supported()) return toast('Bu tarayıcı klasöre kaydetmeyi desteklemiyor. Chrome veya Edge kullanın.', 'err', 5000);
    let h;
    try { h = await window.showDirectoryPicker({ id: 'frp-veri', mode: 'readwrite' }); }
    catch (e) { if (e.name !== 'AbortError') toast('Klasör seçilemedi: ' + e.message, 'err'); return; }
    if (timer) { clearTimeout(timer); timer = null; }
    await setMeta({ handle: h, backupDay: '' });
    await attach(h, true);
  }
  async function disconnect() {
    if (timer) { clearTimeout(timer); timer = null; await save(); }
    dir = null;
    await setMeta({ handle: null, last: '' });
    setStatus('none', { name: '' });
  }
  window.addEventListener('beforeunload', e => {
    if (dir && (timer || busy)) { if (timer) { clearTimeout(timer); timer = null; save(); } e.preventDefault(); e.returnValue = ''; }
  });

  return { init, choose, unlock, disconnect, save, status: () => ({ ...st, dirty, connected: !!dir }), render };
})();
