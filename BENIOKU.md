# FRP Üretim Takip

FRP parça üretimini raporlamak için tarayıcıda çalışan, kurulum gerektirmeyen program.

## Başlatma
`index.html` dosyasına çift tıklayın (Chrome veya Edge önerilir).
3D görüntüleyici (STP) ilk açılışta kütüphaneleri internetten indirir; bunun için internet bağlantısı gerekir.

## Sayfalar
- **Raporlar** – tarih / proje / parça filtresi ve para birimi seçimi; proje bazında özet, üretim adedi, fire, hammadde (plan ↔ gerçekleşen), CNC ve el işçiliği, kalıp yöntemi karşılaştırması. Yazdır/PDF ve CSV (Excel) çıktısı.
- **Projeler** – proje kodu, müşteri, termin, bütçe; parça başına hedef adet, üretilen adet ve ilerleme, hammadde / işçilik / kalıp maliyeti.
- **Üretim Kayıtları** – proje, parça, kalıp, sağlam/fire adet, operatör, süre, lot, gerçekleşen hammadde ("Plana göre doldur").
- **Parçalar** – projeye bağlı parça kartı, STP yükleme ve 3D görüntü (PNG indir, görseli karta kaydet), STP'den otomatik laminasyon alanı, katman dizilimi ve kesit görseli, **otomatik malzeme hesabı** (elyaf, reçine, katalizör, jelkot, laminat kalınlığı, öngörülen parça ağırlığı), planlanan tüketim ve maliyet, teknik föy.

## Otomatik malzeme hesabı
- Elyaf (kg) = alan × kapsam % × kat sayısı × alan ağırlığı (g/m²)
- Reçine (kg) = elyaf × reçine/elyaf oranı. Oran sırasıyla: parçaya özel oran → üretim yönteminin oranı (infüzyon, RTM…) → elyafın kendi oranı (mat ≈ 2,3, dokuma ≈ 1,0) → genel varsayılan.
- Katalizör = reçine × %; jelkot = alan × g/m².
- Öngörülen ağırlık fire hariç, parçada kalan malzemedir; planlanan tüketim fire payını içerir.
- Kalınlık, elyaf ve reçine yoğunluklarından (boşluksuz laminat kabulüyle) hesaplanır.
- **Kalıplar** – yapım yöntemi (MDF kalıp / MDF model → FRP kalıp), CNC işleme, el işçiliği, yalnızca kalıp malzemeleri; model→FRP kalıplarda maliyetler Model ve FRP kalıp aşamalarına ayrılır. Yöntem karşılaştırma tablosu.
- **Üretim Planı** – tüm kalıpların zaman çizelgesi (2 hafta / 1 ay / 2 ay / 3 ay), geciken ve yaklaşan işler listesi (durum ve kalite kontrol sonucu buradan da güncellenir), kalıp bazında sıradaki iş, kalite kontrol durumu ve planlanan parça üretim başlangıcı.
- **Kalıp kartı → Üretim planı** – CNC işleme, zımpara / macun / astar gibi yüzey işlemleri, bölüm birleştirme, kalite kontrol (sonuç: Uygun / Düzeltme gerekli / Uygun değil) ve parça üretimi başlangıcı için başlangıç–bitiş tarihleri, sorumlu, tezgah ve durum. "Standart plan oluştur" ile hazır sıra tek tıkla eklenir; "Planı kaydır" ile tamamlanmamış adımlar ileri/geri alınır.
- **Üretim kayıtları planda** – her parça için zaman çizelgesinde tek satır gösterilir. Bir kayıt (sağlam + fire adet) ÷ günlük üretim kadar gün sürer (ör. 10 adet, 1 adet/gün → 10 gün). Kayıtlar tarih sırasıyla art arda dizilir; önceki kayıt bitmeden sonraki başlamaz. Günlük üretim parça kartında, yoksa Parametreler → Genel'de girilir (varsayılan 1).
- **Trimleme ve parça astarlama** – parça üretiminden sonra gelen plan adımları; standart planda üretimin ardından eklenir. Standart planda üretim süresi projedeki hedef adet ÷ günlük üretimden önerilir.
- **Parçalı kalıp** – kalıp kartında "Parçalı kalıp" işaretlenince bölümler (B1, B2…) tanımlanır; her bölümün CNC planı ve gerçekleşen CNC kayıtları ayrı tutulur, ardından "Bölüm birleştirme" adımı planlanır. Bölüm durumu (Bekliyor / İşlemede / İşlendi / Birleştirildi) plandan otomatik belirlenir ya da elle seçilir.
- **Parametreler** – para birimleri ve kurlar, hammaddeler ve birim fiyatlar (her biri kendi para biriminde), CNC tezgah ve personel saat ücretleri, işlem listeleri, varsayılan oranlar; yedek alma/geri yükleme.

## Para birimleri
Her fiyat ve saat ücreti kendi para biriminde (TRY, EUR, USD…) girilir. Kurlar Parametreler → Para birimleri sekmesinde elle güncellenir.
Tüm tutarlar sol menüdeki (veya rapordaki) **gösterim para birimine** çevrilerek gösterilir. Hesaplar her zaman güncel girilen kurla yapılır.

## Veriler
Veriler bu bilgisayardaki tarayıcı veritabanında saklanır (başka tarayıcıda görünmez).
Parametreler → Veri / Yedek bölümünden düzenli **yedek alın**.
