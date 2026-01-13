# PlateGate LPR System v2.2 - PRD

## Proje Ozeti
Ticari seviyede plaka tanima sistemi (License Plate Recognition - LPR). Turkiye plakalari icin optimize edilmis, 1-4 kamera destegi, kapi kontrolu, kota sistemi ve raporlama ozellikleri.

## Kullanici Tercihleri
- OCR Motoru: OpenVINO (plaka tespiti) + EasyOCR (karakter tanima)
- Veritabani: SQLite
- Arayuz Dili: Turkce/Ingilizce
- Kapi Kontrolu: HTTP GET/POST
- Raporlama: Gunluk/Saatlik istatistikler
- Kota Sistemi: Daire basina arac limiti

## v2.2 Tamamlanan Ozellikler (13 Ocak 2026)

### OpenVINO + EasyOCR Entegrasyonu
- [x] OpenVINO YOLOv8 modeli ile plaka tespiti (license_plate_detector.xml/.bin)
- [x] EasyOCR ile karakter tanima
- [x] Türkiye plaka formatı validasyonu (01-81 il kodu)
- [x] OCR hata duzeltme (O->0, I->1, S->5 vb.)
- [x] Goruntu on isleme (CLAHE, denoising, sharpening)
- [x] /api/ocr/read - Goruntu yukleme ile plaka okuma
- [x] /api/ocr/status - OCR motor durumu

### Ayarlar Sayfasi Yeniden Tasarimi
- [x] Sekmeli yapi: Genel, LCD Ekran, Veri Yonetimi
- [x] LCD mesajlari artik "Kaydet" butonu ile kaydediliyor (her tusta degil)
- [x] OCR motoru bilgisi guncellendi: OpenVINO + EasyOCR

### Excel Import/Export
- [x] Excel formatinda tum verileri indirme (.xlsx)
- [x] 4 sayfa: Siteler, Bloklar, Daireler, Plakalar
- [x] Excel'den toplu veri yukleme
- [x] Otomatik ID olusturma

### Dashboard Kamera Bazli Kapi Kontrolu
- [x] Her kameranin altinda atanmis kapinin acma butonu
- [x] Kamera-Kapi eslestirmesi (gate_id)
- [x] GIRIS/CIKIS etiketi kamera uzerinde

### BAT Kurulum Dosyalari (Ana Dizin)
- [x] install.bat - Ilerleme gostergeli tam kurulum
- [x] start.bat - Servisleri baslatma
- [x] stop.bat - Servisleri durdurma
- [x] uninstall.bat - Kaldirim
- [x] Pip otomatik upgrade
- [x] Hata yonetimi ve temiz kurulum

### Stream Manager
- [x] CameraStream sinifi - Thread-safe frame capture
- [x] RTSP stream destegi (kullanici adi/sifre ile)
- [x] Webcam destegi (kamera ID)
- [x] Otomatik yeniden baglanti
- [x] Plaka tespiti callback sistemi

## Dosya Yapisi
```
/app/
  install.bat           - Windows kurulum (ilerleme gostergeli)
  start.bat             - Servisleri baslat
  stop.bat              - Servisleri durdur
  uninstall.bat         - Kaldir
  backend/
    server.py           - Ana API
    plate_engine.py     - OpenVINO + EasyOCR entegrasyonu
    stream_processor.py - Video stream yonetimi
    requirements.txt    - Python bagimliliklari
    models/             - OpenVINO model dosyalari
      license_plate_detector.xml
      license_plate_detector.bin
      metadata.yaml
    plategate.db        - SQLite veritabani
  frontend/
    src/pages/          - React sayfalari
    src/components/     - React bilesenler
```

## API Endpoints
- /api/ocr/read - POST, goruntu yukle, plaka oku
- /api/ocr/status - GET, OCR motor durumu
- /api/stream/start/{camera_id} - POST, stream baslat
- /api/stream/stop/{camera_id} - POST, stream durdur
- /api/stream/frame/{camera_id} - GET, JPEG frame
- /api/export/excel - GET, Excel export
- /api/import/excel - POST, Excel import
- /api/settings - GET/PUT ayarlar

## Sonraki Adimlar (P2)
1. Webcam ile canli plaka tespiti testi
2. WebSocket ile gercek zamanli plaka bildirimi
3. Otomatik kapi tetikleme akisi testi
4. BAT dosyalarinin Windows ortaminda son testi
