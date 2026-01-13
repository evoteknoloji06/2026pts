# PlateGate LPR System v2.5 - PRD

## Proje Özeti
Ticari seviyede Türk plaka tanıma sistemi (License Plate Recognition - LPR). OpenVINO detection + EasyOCR recognition. 1-4 kamera desteği, kapı kontrolü, kota sistemi ve raporlama özellikleri.

## v2.5 Tamamlanan Özellikler (13 Ocak 2026)

### UI/UX Düzeltmeleri
- [x] **Menü navigasyonu** - Tüm sayfalar (Kameralar, Plakalar, Kapılar, Siteler, Loglar, Raporlar, Ayarlar) düzgün çalışıyor
- [x] **Live Ticker yeniden tasarlandı** - Artık kaydırmalı değil, sadece en son okunan plakayı gösteriyor
- [x] **Z-index düzeltildi** - Ticker sol menünün altına girmiyor (left-16 ile başlıyor)
- [x] **Tarih formatları** - timestamp → created_at düzeltildi

### Backend Düzeltmeleri
- [x] **Stream Manager** - add_camera/remove_camera alias'ları eklendi
- [x] **OCR Status API** - Doğru field isimleri (openvino_loaded, ocr_ready)
- [x] **ENGINE_AVAILABLE** - Import hatası düzeltildi

### Professional LPR Pipeline (Hazır)
- [x] OpenVINO YOLOv8 plaka tespiti
- [x] EasyOCR karakter tanıma (sadece crop üzerinde)
- [x] IoU tabanlı stabilite kontrolü (3 frame, %60 threshold)
- [x] OCR throttling (400ms minimum aralık)
- [x] Majority voting (3 okuma buffer)
- [x] Cooldown sistemi (12 saniye aynı plaka için)
- [x] Bounding box çizimi (sarı: tespit, yeşil: onaylı)

## Dosya Yapısı
```
/app/
  install.bat, start.bat, stop.bat, uninstall.bat
  backend/
    server.py           - Ana API
    plate_engine.py     - Professional LPR Engine
    stream_processor.py - Stream Manager
    requirements.txt
    plategate.db
  frontend/
    src/pages/          - Dashboard, Cameras, Plates, Gates, Sites, Logs, Reports, Settings
    src/components/     - Layout, CameraFeed, UI components
    src/lib/api.js      - API client
```

## API Endpoints - Tümü Çalışıyor ✅
| Endpoint | Method | Durum |
|----------|--------|-------|
| /api/cameras | GET/POST/PUT/DELETE | ✅ |
| /api/stream/start/{id} | POST | ✅ |
| /api/stream/stop/{id} | POST | ✅ |
| /api/stream/frame64/{id} | GET | ✅ |
| /api/stream/status | GET | ✅ available=true |
| /api/ocr/status | GET | ✅ OpenVINO + EasyOCR ready |
| /api/plates | GET/POST/PUT/DELETE | ✅ |
| /api/gates | GET/POST/PUT/DELETE | ✅ |
| /api/sites | GET/POST/PUT/DELETE | ✅ |
| /api/logs | GET/POST | ✅ |
| /api/check-plate | POST | ✅ |
| /api/export/excel | GET | ✅ |
| /api/import/excel | POST | ✅ |

## Test Edildi ve Çalışıyor
- [x] Dashboard - Kamera feed, Son Hareketler, Live Ticker
- [x] Kameralar sayfası - Ekleme, düzenleme, silme
- [x] Plakalar sayfası - CRUD işlemleri
- [x] Kapılar sayfası - CRUD + Açma butonu
- [x] Siteler sayfası - Site/Blok yönetimi
- [x] Ayarlar sayfası - Genel, LCD, Veri Yönetimi

## Kullanıcı Testi Gereken
- [ ] Windows'ta webcam ile gerçek plaka okuma
- [ ] .bat scriptleri (install, start, stop)
- [ ] Kapı açma HTTP komutları

## Gelecek Görevler (P1-P2)
1. ROI çizim arayüzü
2. PaddleOCR değerlendirmesi
3. server.py refaktörü (router'lara ayırma)
