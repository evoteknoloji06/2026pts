# PlateGate LPR System v2.6 - PRD

## Proje Özeti
Ticari seviyede Türk plaka tanıma sistemi (License Plate Recognition - LPR). OpenVINO detection + EasyOCR recognition.

## v2.6 Tamamlanan Özellikler (13 Ocak 2026)

### UI/UX İyileştirmeleri
- [x] Live Ticker - Tek plaka gösterimi (kaydırma kaldırıldı)
- [x] Son Hareketler - Kamera ile aynı seviyede, kendi scroll'u var
- [x] Sidebar toggle butonu - Live Ticker ile aynı yükseklikte border
- [x] Z-index düzeltmeleri - Menü açılınca ticker uyumlu

### Professional LPR Pipeline
- [x] OpenVINO YOLOv8 plaka tespiti
- [x] EasyOCR karakter tanıma (sadece crop üzerinde)
- [x] Stabilite parametreleri gevşetildi (2 frame, %50 IoU)
- [x] OCR throttling (300ms)
- [x] Majority voting (2 okuma)
- [x] Cooldown (8 saniye)
- [x] TR formatında plaka gösterimi (TR 06 DBN 786)
- [x] Detection worker - Plaka okununca otomatik check-plate ve kapı tetikleme

### Backend Detection Worker
- [x] Background thread plaka detection'ları işliyor
- [x] Otomatik check-plate API çağrısı
- [x] İzinli plaka için kapı tetikleme
- [x] Log kaydı

### Kamera Görüntüsü
- [x] Sarı kutu - Tespit edilen plaka
- [x] Yeşil kutu - Onaylanan plaka
- [x] TR tarzı sanal plaka gösterimi
- [x] "ONAYLANDI" badge

## Test Edildi
- [x] Dashboard - Kamera, Son Hareketler, Live Ticker ✅
- [x] Tüm sayfalar (Kameralar, Plakalar, Kapılar, Siteler, Ayarlar) ✅
- [x] API endpoints (stream, ocr, check-plate) ✅

## Kullanıcı Testi Gereken
- [ ] Windows'ta webcam ile plaka okuma
- [ ] Kapı tetikleme (HTTP komutları)
- [ ] .bat scriptleri

## Parametreler (plate_engine.py)
```python
stability_frames = 2      # Stabilite için frame sayısı
iou_threshold = 0.5       # IoU eşiği
min_readings = 2          # Minimum OCR okuma
ocr_interval = 0.3        # OCR aralığı (saniye)
cooldown_time = 8.0       # Aynı plaka cooldown (saniye)
```

## Dosya Değişiklikleri
- `/app/backend/plate_engine.py` - Parametreler gevşetildi
- `/app/backend/stream_processor.py` - TR plaka formatı, sanal plaka gösterimi
- `/app/backend/server.py` - Detection worker eklendi
- `/app/frontend/src/pages/Dashboard.js` - UI düzeltmeleri
- `/app/frontend/src/components/Layout.js` - Sidebar border düzeltmesi
