# PlateGate LPR System v2.4 - PRD

## Proje Özeti
Ticari seviyede Türk plaka tanıma sistemi (License Plate Recognition - LPR). OpenVINO detection + EasyOCR recognition. 1-4 kamera desteği, kapı kontrolü, kota sistemi ve raporlama özellikleri.

## Kullanıcı Tercihleri
- OCR Motoru: OpenVINO (plaka tespiti) + EasyOCR (karakter tanıma)
- Veritabanı: SQLite
- Arayüz Dili: Türkçe
- Kapı Kontrolü: HTTP GET/POST
- Raporlama: Günlük/Saatlik istatistikler
- Kota Sistemi: Daire başına araç limiti

## v2.4 Tamamlanan Özellikler (13 Ocak 2026)

### Dashboard Kamera Düzeltmesi
- [x] ENGINE_AVAILABLE import hatası düzeltildi
- [x] StreamManager add_camera/remove_camera alias'ları eklendi
- [x] logsApi.getAll sayı/obje parametre desteği eklendi
- [x] Tarih formatları düzeltildi (timestamp -> created_at)
- [x] Kameralar artık Dashboard'da görünüyor

### Professional LPR Pipeline
- [x] OpenVINO YOLOv8 plaka tespiti
- [x] EasyOCR karakter tanıma (sadece crop üzerinde)
- [x] IoU tabanlı stabilite kontrolü (3 frame, %60 threshold)
- [x] OCR throttling (400ms minimum aralık)
- [x] Majority voting (3 okuma buffer)
- [x] Cooldown sistemi (12 saniye aynı plaka için)
- [x] Bounding box çizimi (sarı: tespit, yeşil: onaylı)

### Dashboard Özellikleri
- [x] Kamera feed görüntüleme
- [x] Son hareketler listesi (tıklanabilir)
- [x] Live ticker (kaydırmalı plaka akışı)
- [x] Sistem durumu göstergesi (CPU, RAM)
- [x] Kapı açma butonu (kamera bazlı)
- [x] GİRİŞ/ÇIKIŞ etiketleri

## Dosya Yapısı
```
/app/
  install.bat           - Windows kurulum
  start.bat             - Servisleri başlat
  stop.bat              - Servisleri durdur
  uninstall.bat         - Kaldır
  backend/
    server.py           - Ana API
    plate_engine.py     - Professional LPR Engine
    stream_processor.py - Stream Manager
    requirements.txt
    models/             - OpenVINO model dosyaları
    plategate.db        - SQLite veritabanı
  frontend/
    src/pages/          - React sayfaları
    src/components/     - React bileşenler
    src/lib/api.js      - API client
  tests/
    test_plategate_api.py - Backend API testleri
```

## API Endpoints
| Endpoint | Method | Açıklama |
|----------|--------|----------|
| /api/cameras | GET | Kamera listesi |
| /api/stream/start/{id} | POST | Stream başlat |
| /api/stream/stop/{id} | POST | Stream durdur |
| /api/stream/frame64/{id} | GET | Base64 frame al |
| /api/stream/status | GET | Tüm stream durumları |
| /api/ocr/status | GET | OCR motor durumu |
| /api/logs | GET | Hareket kayıtları |
| /api/check-plate | POST | Plaka kontrol |
| /api/export/excel | GET | Excel export |
| /api/import/excel | POST | Excel import |

## Bekleyen Görevler (P1)
1. **ROI Çizim Arayüzü** - Kamera ayarlarında dikdörtgen çizme
2. **Reddedilen Plaka Uyarısı** - Kırmızı kutu + ses efekti (kısmen yapıldı)
3. **Windows BAT Testi** - Kullanıcı ortamında test

## Gelecek Görevler (P2)
1. PaddleOCR değerlendirmesi (EasyOCR yetersiz kalırsa)
2. server.py router'lara ayırma
3. WebSocket ile gerçek zamanlı bildirim

## Test Durumu
- Backend: 8/8 test geçti ✅
- Frontend: Tüm özellikler çalışıyor ✅
- Test dosyası: /app/tests/test_plategate_api.py
