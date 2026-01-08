# PlateGate LPR System v2.0 - PRD

## Proje Ozeti
Ticari seviyede plaka tanima sistemi (License Plate Recognition - LPR). Turkiye plakalari icin optimize edilmis, 1-4 kamera destegi, kapi kontrolu, kota sistemi ve raporlama ozellikleri.

## Kullanici Tercihleri
- OCR Motoru: EasyOCR (yerel Python)
- Veritabani: SQLite
- Arayuz Dili: Turkce/Ingilizce
- Kapi Kontrolu: HTTP GET/POST
- Raporlama: Gunluk/Saatlik istatistikler
- Kota Sistemi: Daire basina arac limiti

## Kullanici Personalari
1. **Site Guvenlik Gorevlisi**: Canli izleme, hizli plaka kontrolu, manuel kapi acma
2. **Otopark Yoneticisi**: Raporlama, plaka listeleri yonetimi, kota takibi
3. **Sistem Yoneticisi**: Kamera/kapi konfigurasyonu, site/blok/daire yonetimi

## v2.0 Yeni Ozellikler (8 Ocak 2026)

### Site/Blok/Daire Hiyerarsisi
- [x] Site ekleme (hosgeldiniz/gule gule mesajlari)
- [x] Blok ekleme (daire sayisi ile otomatik daire olusturma)
- [x] Daire bazli kota sistemi

### Kamera Yonetimi
- [x] RTSP stream destegi (kullanici adi/sifre)
- [x] Webcam destegi (kamera ID)
- [x] Giris/Cikis kamerasi tipi
- [x] Kapi baglama (tetikleme icin)

### Kapi Yonetimi
- [x] Acma komutu (zorunlu)
- [x] Kapatma komutu (switch ile aktif/pasif)
- [x] HTTP GET/POST secimi
- [x] Test butonu

### Plaka Yonetimi
- [x] Coklu plaka destegi (+ butonu ile)
- [x] Site > Blok > Daire hiyerarsisi secimi
- [x] Izinli/Yasakli/Misafir durumu
- [x] Yesil/Kirmizi/Sari renk kodlari

### Kota Sistemi
- [x] Ayarlardan aktif/pasif
- [x] Daire basina varsayilan kota
- [x] Giris/cikis kamera destegi
- [x] Otomatik sayac

### LCD Display Sayfasi (/lcd)
- [x] Tam ekran gorunum
- [x] Site adi ve hosgeldiniz mesaji
- [x] Plaka animasyonu
- [x] Izinli/Yasakli/Misafir gosterimi
- [x] Sahip bilgisi ve daire numarasi

### Dashboard Guncellemeleri
- [x] Manuel kapi acma butonu (acil durum)
- [x] Test plaka butonu
- [x] Okunan plaka animasyonu
- [x] Giris/cikis yonu gosterimi

### Veri Yonetimi
- [x] Tum verileri CSV export
- [x] Plaka CSV import
- [x] Toplu veri girisi

## Teknik Stack
- Backend: FastAPI, SQLite, Python 3.x
- Frontend: React 19, Tailwind CSS, shadcn/ui
- Grafikler: Recharts
- Font: Chivo (basliklar), Inter (govde), JetBrains Mono (plakalar)

## Veritabani Semasi (v2.0)
- sites: id, name, address, description, welcome_message, goodbye_message
- blocks: id, site_id, name, apartment_count
- apartments: id, block_id, number, quota, current_inside
- cameras: id, name, gate_id, stream_type, stream_url, webcam_id, rtsp_username, rtsp_password, camera_type
- plates: id, plate_numbers (JSON array), owner_name, owner_surname, apartment_id, status
- gates: id, name, ip_address, open_command, close_command, close_enabled, http_method
- logs: id, plate_number, owner_name, owner_surname, apartment_number, block_name, site_name, direction, status
- settings: key, value

## API Endpoints (v2.0)
- /api/sites - Site CRUD
- /api/blocks - Blok CRUD
- /api/apartments - Daire CRUD
- /api/cameras - Kamera CRUD (v2 alanlari)
- /api/plates - Plaka CRUD (coklu plaka)
- /api/gates - Kapi CRUD + /trigger
- /api/logs - Log CRUD + /latest
- /api/system/status - Sistem durumu
- /api/reports/* - Raporlar
- /api/settings - Ayarlar
- /api/check-plate - Plaka kontrol
- /api/export/all - CSV export
- /api/import/plates - CSV import

## Sonraki Adimlar (P1)
1. EasyOCR gercek entegrasyonu
2. RTSP stream player (gercel canli goruntu)
3. Webcam capture
4. Otomatik kapi tetikleme
5. Windows BAT kurulum dosyalari

## BAT Dosyalari Notlari
- Turkce karakter KULLANILMAYACAK
- Kurulum ilerlemesi gosterilecek
- EasyOCR, stream, kapi acma aktif olacak
