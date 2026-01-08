import React, { createContext, useContext, useState, useEffect } from 'react';

const translations = {
  tr: {
    // Navigation
    dashboard: 'Kontrol Paneli',
    cameras: 'Kameralar',
    plates: 'Plakalar',
    gates: 'Kapılar',
    sites: 'Siteler',
    logs: 'Loglar',
    reports: 'Raporlar',
    settings: 'Ayarlar',
    
    // Dashboard
    systemStatus: 'Sistem Durumu',
    recentActivity: 'Son Hareketler',
    liveFeed: 'Canlı Görüntü',
    todayEntries: 'Bugünkü Geçişler',
    activeCameras: 'Aktif Kameralar',
    cpuUsage: 'CPU Kullanımı',
    memoryUsage: 'Bellek Kullanımı',
    gpuMode: 'GPU Modu',
    cpuMode: 'CPU Modu',
    
    // Common
    add: 'Ekle',
    edit: 'Düzenle',
    delete: 'Sil',
    save: 'Kaydet',
    cancel: 'İptal',
    search: 'Ara',
    filter: 'Filtrele',
    actions: 'İşlemler',
    status: 'Durum',
    active: 'Aktif',
    inactive: 'Pasif',
    name: 'Ad',
    description: 'Açıklama',
    created: 'Oluşturulma',
    updated: 'Güncelleme',
    noData: 'Veri bulunamadı',
    loading: 'Yükleniyor...',
    confirm: 'Onayla',
    test: 'Test Et',
    
    // Cameras
    addCamera: 'Kamera Ekle',
    editCamera: 'Kamera Düzenle',
    cameraName: 'Kamera Adı',
    streamUrl: 'Akış URL',
    streamType: 'Akış Tipi',
    rtsp: 'RTSP',
    webcam: 'Webcam',
    position: 'Pozisyon',
    maxCamerasReached: 'Maksimum 4 kamera eklenebilir',
    
    // Plates
    addPlate: 'Plaka Ekle',
    editPlate: 'Plaka Düzenle',
    plateNumber: 'Plaka No',
    ownerName: 'Araç Sahibi',
    vehicleType: 'Araç Tipi',
    listType: 'Liste Tipi',
    whitelist: 'Beyaz Liste',
    blacklist: 'Kara Liste',
    notes: 'Notlar',
    car: 'Otomobil',
    truck: 'Kamyon',
    motorcycle: 'Motosiklet',
    van: 'Minibüs',
    
    // Gates
    addGate: 'Kapı Ekle',
    editGate: 'Kapı Düzenle',
    gateName: 'Kapı Adı',
    ipAddress: 'IP Adresi',
    openCommand: 'Açma Komutu',
    closeCommand: 'Kapama Komutu',
    httpMethod: 'HTTP Metodu',
    testGate: 'Kapı Test',
    openGate: 'Kapıyı Aç',
    closeGate: 'Kapıyı Kapat',
    
    // Sites
    addSite: 'Site Ekle',
    editSite: 'Site Düzenle',
    siteName: 'Site Adı',
    address: 'Adres',
    
    // Logs
    date: 'Tarih',
    time: 'Saat',
    camera: 'Kamera',
    gate: 'Kapı',
    site: 'Site',
    action: 'İşlem',
    confidence: 'Doğruluk',
    image: 'Görüntü',
    allowed: 'İzin Verildi',
    denied: 'Reddedildi',
    unknown: 'Bilinmeyen',
    entryAllowed: 'Giriş İzni',
    entryDenied: 'Giriş Engellendi',
    unknownPlate: 'Bilinmeyen Plaka',
    
    // Reports
    dailyReport: 'Günlük Rapor',
    hourlyReport: 'Saatlik Rapor',
    topPlates: 'En Çok Geçen Plakalar',
    totalEntries: 'Toplam Geçiş',
    allowedEntries: 'İzinli Geçiş',
    deniedEntries: 'Engellenen Geçiş',
    
    // Settings
    language: 'Dil',
    turkish: 'Türkçe',
    english: 'English',
    theme: 'Tema',
    darkMode: 'Karanlık Mod',
    notifications: 'Bildirimler',
    
    // Messages
    savedSuccessfully: 'Başarıyla kaydedildi',
    deletedSuccessfully: 'Başarıyla silindi',
    errorOccurred: 'Bir hata oluştu',
    confirmDelete: 'Silmek istediğinize emin misiniz?',
    testSuccess: 'Test başarılı',
    testFailed: 'Test başarısız',
  },
  en: {
    // Navigation
    dashboard: 'Dashboard',
    cameras: 'Cameras',
    plates: 'Plates',
    gates: 'Gates',
    sites: 'Sites',
    logs: 'Logs',
    reports: 'Reports',
    settings: 'Settings',
    
    // Dashboard
    systemStatus: 'System Status',
    recentActivity: 'Recent Activity',
    liveFeed: 'Live Feed',
    todayEntries: 'Today\'s Entries',
    activeCameras: 'Active Cameras',
    cpuUsage: 'CPU Usage',
    memoryUsage: 'Memory Usage',
    gpuMode: 'GPU Mode',
    cpuMode: 'CPU Mode',
    
    // Common
    add: 'Add',
    edit: 'Edit',
    delete: 'Delete',
    save: 'Save',
    cancel: 'Cancel',
    search: 'Search',
    filter: 'Filter',
    actions: 'Actions',
    status: 'Status',
    active: 'Active',
    inactive: 'Inactive',
    name: 'Name',
    description: 'Description',
    created: 'Created',
    updated: 'Updated',
    noData: 'No data found',
    loading: 'Loading...',
    confirm: 'Confirm',
    test: 'Test',
    
    // Cameras
    addCamera: 'Add Camera',
    editCamera: 'Edit Camera',
    cameraName: 'Camera Name',
    streamUrl: 'Stream URL',
    streamType: 'Stream Type',
    rtsp: 'RTSP',
    webcam: 'Webcam',
    position: 'Position',
    maxCamerasReached: 'Maximum 4 cameras allowed',
    
    // Plates
    addPlate: 'Add Plate',
    editPlate: 'Edit Plate',
    plateNumber: 'Plate Number',
    ownerName: 'Owner Name',
    vehicleType: 'Vehicle Type',
    listType: 'List Type',
    whitelist: 'Whitelist',
    blacklist: 'Blacklist',
    notes: 'Notes',
    car: 'Car',
    truck: 'Truck',
    motorcycle: 'Motorcycle',
    van: 'Van',
    
    // Gates
    addGate: 'Add Gate',
    editGate: 'Edit Gate',
    gateName: 'Gate Name',
    ipAddress: 'IP Address',
    openCommand: 'Open Command',
    closeCommand: 'Close Command',
    httpMethod: 'HTTP Method',
    testGate: 'Test Gate',
    openGate: 'Open Gate',
    closeGate: 'Close Gate',
    
    // Sites
    addSite: 'Add Site',
    editSite: 'Edit Site',
    siteName: 'Site Name',
    address: 'Address',
    
    // Logs
    date: 'Date',
    time: 'Time',
    camera: 'Camera',
    gate: 'Gate',
    site: 'Site',
    action: 'Action',
    confidence: 'Confidence',
    image: 'Image',
    allowed: 'Allowed',
    denied: 'Denied',
    unknown: 'Unknown',
    entryAllowed: 'Entry Allowed',
    entryDenied: 'Entry Denied',
    unknownPlate: 'Unknown Plate',
    
    // Reports
    dailyReport: 'Daily Report',
    hourlyReport: 'Hourly Report',
    topPlates: 'Top Plates',
    totalEntries: 'Total Entries',
    allowedEntries: 'Allowed Entries',
    deniedEntries: 'Denied Entries',
    
    // Settings
    language: 'Language',
    turkish: 'Türkçe',
    english: 'English',
    theme: 'Theme',
    darkMode: 'Dark Mode',
    notifications: 'Notifications',
    
    // Messages
    savedSuccessfully: 'Saved successfully',
    deletedSuccessfully: 'Deleted successfully',
    errorOccurred: 'An error occurred',
    confirmDelete: 'Are you sure you want to delete?',
    testSuccess: 'Test successful',
    testFailed: 'Test failed',
  }
};

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem('plategate_language');
    return saved || 'tr';
  });

  useEffect(() => {
    localStorage.setItem('plategate_language', language);
  }, [language]);

  const t = (key) => {
    return translations[language][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
