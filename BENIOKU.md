# FRP Üretim Takip

FRP parça üretimini raporlamak için tarayıcıda çalışan, kurulum gerektirmeyen program.

## Başlatma
`index.html` dosyasına çift tıklayın (Chrome veya Edge önerilir).
3D görüntüleyici (STP) ilk açılışta kütüphaneleri internetten indirir; bunun için internet bağlantısı gerekir.

## Sayfalar
- **Raporlar** – tarih / proje / parça filtresi ve para birimi seçimi; proje bazında özet, üretim adedi, fire, hammadde (plan ↔ gerçekleşen), CNC ve el işçiliği, kalıp yöntemi karşılaştırması. Yazdır/PDF ve CSV (Excel) çıktısı.
- **Projeler** – proje kodu, müşteri, termin, bütçe; parça başına hedef adet, üretilen adet ve ilerleme, hammadde / işçilik / kalıp maliyeti.
- **Üretim Kayıtları** – parça seçilince proje ve kalıp otomatik gelir (parçanın birden çok kalıbı varsa kalıp seçilir). Her kayıtta standart işler (kalıp tamiri, ayırıcı uygulaması, parça dökümü, trimleme) personele atanır. Döküm günü sayısı = (sağlam + fire) ÷ günlük üretim; diğer işler dökümle aynı gün ya da belirtilen iş günü sonra, kendi personelinin çalıştığı günlere düşer. Aynı parçanın kayıtları art arda dizilir. Standart işler Parametreler → İşlem listeleri'nden düzenlenir.
- **Parçalar** – projeye bağlı parça kartı, STP yükleme ve 3D görüntü (PNG indir, görseli karta kaydet), STP'den otomatik laminasyon alanı, katman dizilimi ve kesit görseli, **otomatik malzeme hesabı** (elyaf, reçine, katalizör, jelkot, laminat kalınlığı, öngörülen parça ağırlığı), planlanan tüketim ve maliyet, teknik föy.

## Otomatik malzeme hesabı
- Elyaf (kg) = alan × kapsam % × kat sayısı × alan ağırlığı (g/m²)
- Reçine (kg) = elyaf × reçine/elyaf oranı. Oran sırasıyla: parçaya özel oran → üretim yönteminin oranı (infüzyon, RTM…) → elyafın kendi oranı (mat ≈ 2,3, dokuma ≈ 1,0) → genel varsayılan.
- Katalizör = reçine × %; jelkot = alan × g/m².
- Öngörülen ağırlık fire hariç, parçada kalan malzemedir; planlanan tüketim fire payını içerir.
- Kalınlık, elyaf ve reçine yoğunluklarından (boşluksuz laminat kabulüyle) hesaplanır.
- **Kalıplar** – yapım yöntemi (MDF kalıp / MDF model → FRP kalıp), CNC işleme, el işçiliği, yalnızca kalıp malzemeleri; model→FRP kalıplarda maliyetler Model ve FRP kalıp aşamalarına ayrılır. Yöntem karşılaştırma tablosu.
- **Üretim Planı** – kalıp iş adımları ve üretim kayıtlarındaki işlerin zaman çizelgesi (2 hafta – 3 ay). İki görünüm: **Kalıp / parça** (her kalıbın adımları, parçalı kalıpta her bölüm, altında parçanın üretim işleri) ve **Personel** (her kişinin işleri paralel şeritlerde, izin / ek mesai günleri işaretli). Geciken ve yaklaşan kalıp işleri listesi, kalıp durumu (sıradaki iş, kalite kontrol, numune parça).
- **Kalıp kartı → Kalıp iş adımları ve plan** – CNC işleme, zımpara / macun / astar, bölüm birleştirme, kalite kontrol ve numune parça tek listede: planlanan tarih + süre (iş günü), sorumlu, tezgah, takım, gerçekleşen saat ve maliyet, durum, KK sonucu. ▲▼ ile sıra değiştirilir, ＋ ile araya adım eklenir (sonraki adımlar istenirse kaydırılır). "Standart plan", "Tarihleri sıraya göre hesapla" (paralel işaretli adımlar öncekiyle aynı anda başlar) ve "Planı kaydır". Eski ayrı CNC / el işçiliği kayıtları açılışta otomatik olarak tamamlanmış adımlara dönüştürülür.
- **Birden çok FRP kalıp** – "MDF model → FRP kalıp" yönteminde kalıp kartındaki **FRP kalıp adedi** ile modelden kaç kalıp alındığı girilir. Standart plan her kalıp için laminasyon ve polisaj adımını sırayla ekler; kalıp ömrü kalıp başına girilir ve adetle çarpılır. Üretim kaydında **kullanılan kalıp** sayısı seçilir: günlük kapasite = kalıp başına günlük üretim × kalıp sayısı (ör. 12 adet, 3 kalıp × 1 adet/gün → 4 döküm günü).
- **Montaj parçaları** – parça kartında **Parça türü: Montaj parçası** seçilince parça, başka parçalardan oluşan bir montaj olarak tanımlanır (kalıp ve laminasyon alanları gizlenir). **Montaj bileşenleri** tablosunda bileşen parçalar ve montaj başına adetleri girilir. **Montaj adımları**nda **Birleştirme** adımı eklenir: birleştirme şekli (**cıvatalı / yapıştırma**), birleştirilen bileşen (ya da tüm bileşenler), bileşenler hazır olduktan kaç iş günü sonra yapılacağı, personel ve adet başına süre. Montaj parçası için üretim kaydı girildiğinde her bileşenin üretim kaydı (adet × montaj başına adet, kendi kalıbı, döküm / trimleme / ek adımları ve plana göre hammaddesi ile) **otomatik oluşturulur**; montaj kaydı değişince güncellenir, silinince birlikte silinir. Bileşen kayıtları listede "↳ montaj" etiketiyle görünür ve fire, operatör, hammadde için ayrıca düzenlenebilir. Planda her montaj, bileşenleri tüm işlerini bitirdikten sonraki iş günü yapılır.
- **Ek üretim adımları (tekil parça)** – döküm ve trimlemeden sonra parçaya özel işler: braket yapıştırma, insert, delik delme vb. Her adım için dökümden kaç iş günü sonra yapılacağı, varsayılan personel ve adet başına süre girilir. Adımlar her yeni üretim kaydına otomatik eklenir (kayıtta tek tek kapatılabilir) ve Üretim Planı'nda ayrı satır olarak görünür.
- **Parçalı kalıp** – kalıp kartında "Parçalı kalıp" işaretlenince bölümler (B1, B2…) tanımlanır; her bölümün CNC adımları ayrı planlanır, ardından "Bölüm birleştirme". Bölüm durumu plandan otomatik belirlenir ya da elle seçilir.
- **Çalışma Takvimi** – haftalık çalışma günleri ve takvim üzerinden tek tek gün seçimi: tüm atölye için (ör. bu hafta cumartesi mesai, resmî tatil) veya kişiye özel (izin / ek mesai). Tüm plan ve üretim süreleri bu günlere göre hesaplanır.
- **Parametreler** – para birimleri ve kurlar, hammaddeler ve birim fiyatlar (her biri kendi para biriminde), CNC tezgah ve personel saat ücretleri, işlem listeleri, varsayılan oranlar; yedek alma/geri yükleme.

## Para birimleri
Her fiyat ve saat ücreti kendi para biriminde (TRY, EUR, USD…) girilir. Kurlar Parametreler → Para birimleri sekmesinde elle güncellenir.
Tüm tutarlar sol menüdeki (veya rapordaki) **gösterim para birimine** çevrilerek gösterilir. Hesaplar her zaman güncel girilen kurla yapılır.

## Veriler
Veriler bu bilgisayardaki tarayıcı veritabanında saklanır (başka tarayıcıda görünmez).
Parametreler → Veri / Yedek bölümünden düzenli **yedek alın**.
