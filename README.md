# Tribün

Futbol maç günlüğü: tek dosyalık, kendi kendine güncellenen web sayfası.
Maçlara puan ver, not yaz, takım ve rakip seçip geçmiş karşılaşmalara bak.

## Nasıl güncellenir?

`.github/workflows/update.yml` 8 saatte bir otomatik çalışır:

1. Açık (CC0) veri depolarını indirir (openfootball, footballcsv, football-data.co.uk önbelleği, martj42/international_results).
2. `tools/fetch_live.js` ile football-data.org'dan (ücretsiz plan) güncel sezonun biten maçlarını çeker. Anahtar, depo ayarlarında `FOOTBALL_DATA_TOKEN` gizli değişkeni olarak durur. Çekim başarısız olursa derleme açık veriyle devam eder.
   Kapsam: Şampiyonlar Ligi, Premier Lig, La Liga, Bundesliga, Serie A, Ligue 1, Eredivisie, Primeira Liga, Championship, Brezilya Serie A. Süper Lig, Avrupa Ligi ve Konferans Ligi ücretsiz planda yoktur.
3. `tools/build.js` ile hepsini tek şemaya çevirir (hazırlık maçları hariç); canlı veri açık veriyi geçersiz kılar.
4. `tools/pack.js` ile veriyi sıkıştırıp tek bir `index.html` içine gömer.
5. Sonucu GitHub Pages'e yayınlar.

Elle çalıştırmak için: **Actions → Veriyi güncelle ve yayınla → Run workflow**.

## Eksik maç eklemek

`tools/extras.csv` dosyasına bir satır ekle (tarih, ev sahibi, deplasman, skorlar, turnuva, aşama), sonraki derlemede sayfaya girer.

## Sınırlar

Veri kaynakları gönüllüler tarafından güncellenir; en yeni maçlar birkaç gün gecikmeli gelebilir. Canlı skor yoktur.
Puanlar, notlar ve profil bilgileri ziyaretçinin kendi tarayıcısında saklanır.
