# Fee Stiky Note (Windows masaüstü uygulaması)

Windows Sticky Notes'a benzeyen, Electron ile yazılmış bir masaüstü not uygulamasıdır.

## Özellikler

- Birden fazla not penceresi, her biri ayrı açılır
- Sarı, mavi, yeşil, pembe, mor, gri, beyaz ve koyu renk seçenekleri
- Başlık çubuğunda **+** (yeni not), **◐** (renk), **📌** (her zaman üstte), **🗑** (sil), **✕** (kapat) düğmeleri
- Düz metin düzenleyici, yazdıkça otomatik kayıt
- Pencere konumu ve boyutu kaydedilir, kenarlarından yeniden boyutlandırılabilir
- "Notlarım" penceresinde tüm notlar listelenir; kapatılmış notlar "Aç" ile geri getirilir
- Notlar bilgisayarınızda yerel olarak saklanır (internet gerekmez)

## Gereksinimler

- Windows 10 veya 11
- Node.js LTS (https://nodejs.org)

## Çalıştırma

```bat
cd sticky-notes
npm install
npm start
```

## Tek dosya .exe oluşturma

```bat
npm run dist
```

Derleme bittikten sonra `dist` klasöründe taşınabilir `Sticky Notes *.exe` dosyası oluşur. Bu dosyayı çift tıklayarak çalıştırabilirsiniz.

## Veriler nerede?

Notlar şu dosyada tutulur:

```
%APPDATA%\Sticky Notes\notes.json
```

Yedeklemek için bu dosyayı kopyalamanız yeterlidir.

## Notlar

- Uygulamayı kapatınca açık notlar bir sonraki açılışta yeniden açılır.
- "Notlarım" penceresini kapatırsanız uygulama arka planda çalışmaya devam eder; tekrar açmak için uygulamayı yeniden çalıştırın.
- Tüm not pencereleri kapatılıp "Notlarım" da kapatılırsa uygulama tamamen çıkar; notlar listede "Kapalı" olarak kalır.
- Kısayol: Ctrl+N ile not penceresinde yeni not açılır.

## Lisans

Bu proje [GNU General Public License v3.0](LICENSE) (GPL-3.0) altında yayımlanmıştır. Kodu kullanabilir, değiştirebilir ve dağıtabilirsiniz; ancak dağıttığınız değişiklikler de aynı lisansla kaynağıyla birlikte sunulmalıdır.
