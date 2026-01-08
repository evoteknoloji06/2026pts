# PlateGate LPR System v2.0 - PRD

## Proje Ozeti
Ticari seviyede plaka tanima sistemi (License Plate Recognition - LPR). Turkiye plakalari icin optimize edilmis, 1-4 kamera destegi, kapi kontrolu, kota sistemi ve raporlama ozellikleri.

## Kullanici Tercihleri
- OCR Motoru: EasyOCR (yerel Python) - GPU/CPU otomatik secim
- Veritabani: SQLite
- Arayuz Dili: Turkce/Ingilizce
- Kapi Kontrolu: HTTP GET/POST
- Raporlama: Gunluk/Saatlik istatistikler
- Kota Sistemi: Daire basina arac limiti

## v2.1 Tamamlanan Ozellikler (8 Ocak 2026)

### EasyOCR Entegrasyonu
- [x] PlateOCR sinifi - Singleton pattern
- [x] GPU/CPU otomatik algilama
- [x] Turkiye plaka formati validasyonu (01-81 il kodu)
- [x] Goruntu on isleme (grayscale, bilateral filter, adaptive threshold)
- [x] Kontur tespiti ile plaka bolge bulma
- [x] OCR hata duzeltme (O->0, I->1, S->5 vb.)
- [x] /api/ocr/read - Goruntu yukleme ile plaka okuma
- [x] /api/ocr/status - OCR motor durumu

### Stream Manager
- [x] CameraStream sinifi - Thread-safe frame capture
- [x] RTSP stream destegi (kullanici adi/sifre ile)
- [x] Webcam destegi (kamera ID)
- [x] Otomatik yeniden baglanti
- [x] Frame callback sistemi
- [x] /api/stream/start/{camera_id} - Stream baslatma
- [x] /api/stream/stop/{camera_id} - Stream durdurma
- [x] /api/stream/frame/{camera_id} - JPEG frame alma
- [x] /api/stream/frame64/{camera_id} - Base64 frame alma
- [x] /api/stream/status - Tum stream durumlari

### Windows BAT Kurulum Dosyalari
- [x] install.bat - Tam kurulum (Python, Node.js, bagimliliklar)
  - Yuzdelik ilerleme gosterimi
  - Python 3.11 otomatik kurulum
  - Virtual environment olusturma
  - EasyOCR ve OpenCV kurulumu
  - Node.js otomatik kurulum
  - Frontend bagimliliklari
  - EasyOCR model indirme
- [x] start.bat - Servisleri baslatma
- [x] stop.bat - Servisleri durdurma
- [x] uninstall.bat - Kaldirim

### Teknik Detaylar
- ocr_worker.py: PlateOCR, StreamProcessor siniflari
- stream_manager.py: CameraStream, StreamManager siniflari
- Turkce karakter kullanilmadi (Windows uyumluluk)
- Thread-safe singleton pattern

## API Endpoints (v2.1)
Mevcut endpointlere ek:
- /api/ocr/read - POST, goruntu yukle, plaka oku
- /api/ocr/status - GET, OCR motor durumu
- /api/stream/start/{camera_id} - POST, stream baslat
- /api/stream/stop/{camera_id} - POST, stream durdur
- /api/stream/frame/{camera_id} - GET, JPEG frame
- /api/stream/frame64/{camera_id} - GET, Base64 frame
- /api/stream/status - GET, tum stream durumlari

## Dosya Yapisi
```
/app/backend/
  server.py        - Ana API
  ocr_worker.py    - EasyOCR entegrasyonu
  stream_manager.py - Video stream yonetimi
  install.bat      - Windows kurulum
  start.bat        - Servisleri baslat
  stop.bat         - Servisleri durdur
  uninstall.bat    - Kaldir
  plategate.db     - SQLite veritabani
```

## Sonraki Adimlar (P2)
1. Canli stream goruntusu frontend'e entegrasyonu
2. WebSocket ile gercek zamanli plaka bildirimi
3. Plaka okuma istatistikleri dashboard'a ekleme
4. Otomatik kapi tetikleme akisi
5. Birden fazla dil destegi (OCR)
