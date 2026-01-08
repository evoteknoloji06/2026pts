# PlateGate LPR System - PRD

## Proje Özeti
Ticari seviyede plaka tanıma sistemi (License Plate Recognition - LPR). Türkiye plakaları için optimize edilmiş, 1-4 kamera desteği, kapı kontrolü ve raporlama özellikleri.

## Kullanıcı Tercihleri
- OCR Motoru: EasyOCR (yerel Python)
- Veritabanı: SQLite
- Arayüz Dili: Türkçe/İngilizce
- Kapı Kontrolü: HTTP GET/POST
- Raporlama: Günlük/Saatlik istatistikler

## Kullanıcı Personaları
1. **Site Güvenlik Görevlisi**: Canlı izleme, hızlı plaka kontrolü
2. **Otopark Yöneticisi**: Raporlama, plaka listeleri yönetimi
3. **Sistem Yöneticisi**: Kamera/kapı konfigürasyonu, sistem bakımı

## Temel Gereksinimler
- [x] Dashboard - Canlı görüntüler, sistem durumu, son hareketler
- [x] Kamera Yönetimi - RTSP/Webcam, 1-4 kamera limiti
- [x] Plaka Yönetimi - Beyaz liste/Kara liste CRUD
- [x] Kapı Yönetimi - IP + HTTP komutları, test fonksiyonu
- [x] Site Yönetimi - Lokasyon CRUD
- [x] Log Kayıtları - Tarih/durum filtreleme, CSV export
- [x] Raporlar - Günlük/saatlik grafikler, en çok geçen plakalar
- [x] Ayarlar - Dil seçimi (TR/EN)

## Uygulanan Özellikler (8 Ocak 2026)

### Backend (FastAPI + SQLite)
- SQLite veritabanı (plategate.db)
- Sites, Cameras, Plates, Gates, Logs, Settings tabloları
- CRUD API endpoints (/api/*)
- Sistem durumu API (CPU, RAM, disk)
- Raporlama API (günlük, saatlik, en çok geçen plakalar)
- Plaka kontrol API (/api/check-plate)
- Kapı test fonksiyonu (HTTP GET/POST)

### Frontend (React + Tailwind)
- Karanlık tema (Control Room aesthetic)
- Türkçe/İngilizce dil desteği
- Dashboard - Canlı görüntüler, istatistikler
- Kamera yönetimi - Max 4 kamera
- Plaka yönetimi - Beyaz/kara liste
- Kapı yönetimi - Test butonları
- Site yönetimi
- Log kayıtları - Filtreleme, CSV export
- Raporlar - Recharts grafikleri
- Ayarlar - Dil değiştirme

### UI Bileşenleri
- PlateBadge - Türkiye plaka stili (mavi TR strip)
- CameraFeed - RTSP/Webcam görüntüleme
- StatCard - Sistem metrikleri
- ActivityLog - Son hareketler bandı

## P0/P1/P2 Özellikler

### P0 (Tamamlandı)
- [x] Dashboard
- [x] Kamera CRUD
- [x] Plaka CRUD (beyaz/kara liste)
- [x] Kapı CRUD
- [x] Log kayıtları
- [x] Raporlama

### P1 (Sonraki Aşama)
- [ ] Gerçek OCR entegrasyonu (EasyOCR)
- [ ] RTSP stream görüntüleme
- [ ] Webcam capture
- [ ] Otomatik kapı açma
- [ ] SMS/E-posta bildirimleri

### P2 (Gelecek)
- [ ] GPU modu desteği
- [ ] Çoklu site yönetimi
- [ ] API rate limiting
- [ ] Kullanıcı yetkilendirme
- [ ] Mobil responsive iyileştirme

## Teknik Stack
- Backend: FastAPI, SQLite, Python 3.x
- Frontend: React 19, Tailwind CSS, shadcn/ui
- Grafikler: Recharts
- Font: Chivo (başlıklar), Inter (gövde), JetBrains Mono (plakalar)

## Sonraki Adımlar
1. EasyOCR entegrasyonu - gerçek plaka okuma
2. RTSP stream player entegrasyonu
3. Webcam capture özelliği
4. Otomatik kapı tetikleme sistemi
