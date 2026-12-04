/* ===== Yönlendirme ve başlatma ===== */
const Pages = window.Pages || (window.Pages = {});
let pageCleanup = null;

function route() {
  if (pageCleanup) { try { pageCleanup(); } catch (e) { console.error(e); } pageCleanup = null; }
  const [name, id] = (location.hash.slice(1) || 'rapor').split('/');
  const fn = Pages[name] || Pages.rapor;
  const navKey = { parca: 'parcalar', kalip: 'kaliplar', foy: 'parcalar', proje: 'projeler' }[name] || name;
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === navKey));
  const main = $('#main');
  main.innerHTML = '';
  main.scrollTop = 0; window.scrollTo(0, 0);
  const r = fn(main, id ? decodeURIComponent(id) : undefined);
  if (name !== 'stok') setTimeout(refreshAlerts, 0);
  if (typeof r === 'function') pageCleanup = r;
  $('#firma-adi').textContent = S.params.genel.firma || '';
}

/** Sol menüdeki gösterim para birimi seçicisini günceller */
function syncCurSwitch() {
  const sel = $('#cur-sel'); if (!sel) return;
  sel.innerHTML = curList().filter(c => c.kod === baseCode() || num(c.kur)).map(c => `<option value="${esc(c.kod)}" ${c.kod === dispCode() ? 'selected' : ''}>${esc(c.kod)} (${esc(c.sembol || c.kod)})</option>`).join('');
  const d = dispCode(), b = baseCode();
  const others = curList().filter(c => c.kod !== b && num(c.kur));
  $('#cur-rate').innerHTML = others.map(c => `1 ${esc(c.kod)} = ${fmt(c.kur, 4)} ${esc(b)}`).join('<br>') + (missingRates().length ? `<div class="cur-miss">Kur eksik: ${esc(missingRates().join(', '))}</div>` : '');
}

/** Sayfa başlığı yardımcı */
function pageHead(title, sub = '', actions = '') {
  return `<header class="page-head"><div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div><div class="actions">${actions}</div></header>`;
}

(async function init() {
  try {
    await DB.open();
    await loadState();
  } catch (e) {
    document.body.innerHTML = `<div class="fatal">Veritabanı açılamadı: ${esc(e.message || e)}</div>`;
    return;
  }
  window.addEventListener('hashchange', route);
  $('#cur-sel').onchange = async e => {
    S.params.genel.gosterimPB = e.target.value; await saveParams(); syncCurSwitch();
    if (!location.hash.startsWith('#parametreler')) route(); // parametre sayfasında yazılanı kaybetmemek için yeniden çizme
  };
  syncCurSwitch();
  route();
  DataDir.init().catch(e => console.error(e));
  refreshAlerts();
  // açılışta tedarik bildirimi
  try {
    const bad = stockAlerts().filter(a => a.lvl === 'bad');
    if (bad.length) toast(`🔔 ${bad.length} malzeme için ek tedarik gerekli: ${bad.slice(0, 3).map(a => a.m.ad).join(', ')}${bad.length > 3 ? '…' : ''} — Malzeme ve Stok sayfasına bakın`, 'warn', 8000);
  } catch (e) { console.error(e); }
})();
