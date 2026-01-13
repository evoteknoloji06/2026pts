# PlateGate LPR System v2.0 - PRD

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
- [x] "Kaydedilmemis degisiklikler var" uyarisi
- [x] OCR motoru bilgisi guncellendi: OpenVINO + EasyOCR

### Stream Manager
- [x] CameraStream sinifi - Thread-safe frame capture
- [x] RTSP stream destegi (kullanici adi/sifre ile)
- [x] Webcam destegi (kamera ID)
- [x] Otomatik yeniden baglanti
- [x] Plaka tespiti callback sistemi
- [x] /api/stream/start/{camera_id} - Stream baslatma
- [x] /api/stream/stop/{camera_id} - Stream durdurma
- [x] /api/stream/frame/{camera_id} - JPEG frame alma
- [x] /api/stream/frame64/{camera_id} - Base64 frame alma
- [x] /api/stream/status - Tum stream durumlari

### Windows BAT Kurulum Dosyalari
- [x] install.bat - Tam kurulum (Python, Node.js, bagimliliklar)
- [x] start.bat - Servisleri baslatma
- [x] stop.bat - Servisleri durdurma
- [x] uninstall.bat - Kaldirim

## Dosya Yapisi
```
/app/backend/
  server.py          - Ana API
  plate_engine.py    - OpenVINO + EasyOCR entegrasyonu
  stream_processor.py - Video stream yonetimi
  models/            - OpenVINO model dosyalari
    license_plate_detector.xml
    license_plate_detector.bin
    metadata.yaml
  install.bat        - Windows kurulum
  start.bat          - Servisleri baslat
  stop.bat           - Servisleri durdur
  uninstall.bat      - Kaldir
  plategate.db       - SQLite veritabani
```

## API Endpoints
- /api/ocr/read - POST, goruntu yukle, plaka oku
- /api/ocr/status - GET, OCR motor durumu
- /api/stream/start/{camera_id} - POST, stream baslat
- /api/stream/stop/{camera_id} - POST, stream durdur
- /api/stream/frame/{camera_id} - GET, JPEG frame
- /api/stream/frame64/{camera_id} - GET, Base64 frame
- /api/stream/status - GET, tum stream durumlari
- /api/settings - GET/PUT ayarlar
- /api/export/all - GET, CSV export
- /api/import/plates - POST, CSV import

## Sonraki Adimlar (P2)
1. Excel import mantigi (toplu site/blok/daire aktarimi)
2. Canli stream goruntusu frontend'e entegrasyonu
3. WebSocket ile gercek zamanli plaka bildirimi
4. Otomatik kapi tetikleme akisi testi
5. BAT dosyalarinin son testi (Windows ortaminda)
