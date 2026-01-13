# PlateGate LPR System v2.3 - PRD

## Proje Ozeti
Ticari seviyede plaka tanima sistemi (License Plate Recognition - LPR). Turkiye plakalari icin optimize edilmis, 1-4 kamera destegi, kapi kontrolu, kota sistemi ve raporlama ozellikleri.

## Kullanici Tercihleri
- OCR Motoru: OpenVINO (plaka tespiti) + EasyOCR (karakter tanima)
- Veritabani: SQLite
- Arayuz Dili: Turkce/Ingilizce
- Kapi Kontrolu: HTTP GET/POST
- Raporlama: Gunluk/Saatlik istatistikler
- Kota Sistemi: Daire basina arac limiti

## v2.3 Tamamlanan Ozellikler (13 Ocak 2026)

### BAT Dosyalari Duzeltildi
- [x] install.bat artik 2 kez calismiyor (exit/goto :end duzeltildi)
- [x] start.bat frontend dogru calisiyor (cmd /k ile)
- [x] Tum BAT dosyalari ana dizinde (/app/)
- [x] pip auto-upgrade, hata yonetimi

### Excel Import/Export Iyilestirildi
- [x] Kullanici dostu format: Site Adi, Blok Adi, Daire No (ID yerine)
- [x] Durum alani: 1=Izinli, 0=Yasakli
- [x] ORNEK sayfasi eklendi (format aciklamasi)
- [x] Ayni dairede birden fazla kisi/arac destegi
- [x] Her plaka ayri satirda

### Dashboard Kamera Bazli Kapi Kontrolu
- [x] Her kameranin altinda atanmis kapinin acma butonu
- [x] GIRIS/CIKIS etiketi kamera uzerinde
- [x] Kapi adi buton uzerinde gorunuyor

### OCR Sistemi
- [x] OpenVINO YOLOv8 plaka tespiti
- [x] EasyOCR karakter tanima
- [x] /api/ocr/status - Motor durumu
- [x] /api/ocr/read - Goruntu yukle, plaka oku

## Dosya Yapisi
```
/app/
  install.bat           - Windows kurulum (ilerleme gostergeli)
  start.bat             - Servisleri baslat (frontend + backend)
  stop.bat              - Servisleri durdur
  uninstall.bat         - Kaldir
  backend/
    server.py           - Ana API
    plate_engine.py     - OpenVINO + EasyOCR
    stream_processor.py - Video stream yonetimi
    requirements.txt    - Python bagimliliklari
    models/             - OpenVINO model dosyalari
    plategate.db        - SQLite veritabani
  frontend/
    src/pages/          - React sayfalari
    src/components/     - React bilesenler
```

## Excel Format (Plakalar Sayfasi)
| Plaka No | Ad | Soyad | Site Adi | Blok Adi | Daire No | Durum |
|----------|-----|-------|----------|----------|----------|-------|
| 06DBN786 | Yahya | Kilicaslan | Gunestepe | A Blok | 1 | 1 |
| 06AE458 | Hilal | Kilicaslan | Gunestepe | A Blok | 1 | 1 |

## Sonraki Adimlar
1. Webcam ile canli plaka tespiti testi
2. WebSocket ile gercek zamanli bildirim
3. Windows ortaminda BAT dosyalari son testi
