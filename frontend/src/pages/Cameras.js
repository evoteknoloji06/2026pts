import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { camerasApi, gatesApi } from '../lib/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../components/ui/alert-dialog';
import CameraFeed from '../components/CameraFeed';
import { Plus, Edit, Trash2, Camera, Video, Webcam, AlertTriangle, LogIn, LogOut } from 'lucide-react';

export default function Cameras() {
  const { t } = useLanguage();
  const [cameras, setCameras] = useState([]);
  const [gates, setGates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedCamera, setSelectedCamera] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    stream_type: 'rtsp',
    stream_url: '',
    webcam_id: '0',
    rtsp_username: '',
    rtsp_password: '',
    gate_id: 'none',
    camera_type: 'entry',
    position: 0,
  });

  const fetchData = useCallback(async () => {
    try {
      const [camerasRes, gatesRes] = await Promise.all([
        camerasApi.getAll(),
        gatesApi.getAll(),
      ]);
      setCameras(camerasRes.data);
      setGates(gatesRes.data);
    } catch (error) {
      toast.error(t('errorOccurred'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleOpenDialog = (camera = null) => {
    if (camera) {
      setSelectedCamera(camera);
      setFormData({
        name: camera.name,
        stream_type: camera.stream_type,
        stream_url: camera.stream_url || '',
        webcam_id: camera.webcam_id || '0',
        rtsp_username: camera.rtsp_username || '',
        rtsp_password: camera.rtsp_password || '',
        gate_id: camera.gate_id || 'none',
        camera_type: camera.camera_type || 'entry',
        position: camera.position,
      });
    } else {
      if (cameras.length >= 4) {
        toast.error('Maksimum 4 kamera eklenebilir');
        return;
      }
      setSelectedCamera(null);
      setFormData({
        name: '',
        stream_type: 'rtsp',
        stream_url: '',
        webcam_id: '0',
        rtsp_username: '',
        rtsp_password: '',
        gate_id: 'none',
        camera_type: 'entry',
        position: cameras.length,
      });
    }
    setDialogOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = {
        name: formData.name,
        stream_type: formData.stream_type,
        stream_url: formData.stream_type === 'rtsp' ? formData.stream_url : null,
        webcam_id: formData.stream_type === 'webcam' ? formData.webcam_id : null,
        rtsp_username: formData.stream_type === 'rtsp' ? formData.rtsp_username : null,
        rtsp_password: formData.stream_type === 'rtsp' ? formData.rtsp_password : null,
        gate_id: formData.gate_id === 'none' ? null : formData.gate_id,
        camera_type: formData.camera_type,
        position: formData.position,
      };
      if (selectedCamera) {
        await camerasApi.update(selectedCamera.id, data);
        toast.success('Kamera guncellendi');
      } else {
        await camerasApi.create(data);
        toast.success('Kamera eklendi');
      }
      setDialogOpen(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || t('errorOccurred'));
    }
  };

  const handleDelete = async () => {
    try {
      await camerasApi.delete(selectedCamera.id);
      toast.success('Kamera silindi');
      setDeleteDialogOpen(false);
      setSelectedCamera(null);
      fetchData();
    } catch (error) {
      toast.error(t('errorOccurred'));
    }
  };

  const handleToggleActive = async (camera) => {
    try {
      await camerasApi.update(camera.id, { is_active: !camera.is_active });
      fetchData();
    } catch (error) {
      toast.error(t('errorOccurred'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto" data-testid="cameras-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
            Kameralar
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {cameras.length}/4 kamera
          </p>
        </div>
        <Button
          onClick={() => handleOpenDialog()}
          disabled={cameras.length >= 4}
          className="bg-blue-600 hover:bg-blue-500"
          data-testid="add-camera-btn"
        >
          <Plus size={18} className="mr-2" />
          Kamera Ekle
        </Button>
      </div>

      {/* Cameras Grid */}
      {cameras.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {cameras.map((camera) => (
            <div key={camera.id} className="relative group">
              <CameraFeed camera={camera} />
              {/* Camera type badge */}
              <div className="absolute top-3 left-16 z-10">
                <span className={`flex items-center gap-1 text-xs px-2 py-1 rounded ${
                  camera.camera_type === 'entry' 
                    ? 'bg-emerald-500/20 text-emerald-400' 
                    : 'bg-amber-500/20 text-amber-400'
                }`}>
                  {camera.camera_type === 'entry' ? <LogIn size={12} /> : <LogOut size={12} />}
                  {camera.camera_type === 'entry' ? 'Giris' : 'Cikis'}
                </span>
              </div>
              {/* Action buttons overlay */}
              <div className="absolute top-3 right-14 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => handleOpenDialog(camera)}
                  className="p-2 rounded bg-black/60 backdrop-blur-sm text-zinc-300 hover:text-white"
                  data-testid={`edit-camera-${camera.id}`}
                >
                  <Edit size={14} />
                </button>
                <button
                  onClick={() => {
                    setSelectedCamera(camera);
                    setDeleteDialogOpen(true);
                  }}
                  className="p-2 rounded bg-black/60 backdrop-blur-sm text-zinc-300 hover:text-red-500"
                  data-testid={`delete-camera-${camera.id}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {/* Info bar */}
              <div className="mt-2 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  {camera.stream_type === 'webcam' ? (
                    <Webcam size={14} className="text-zinc-500" />
                  ) : (
                    <Video size={14} className="text-zinc-500" />
                  )}
                  <span className="text-zinc-400 font-mono truncate max-w-[200px]">
                    {camera.stream_type === 'webcam' 
                      ? `Webcam ID: ${camera.webcam_id}` 
                      : camera.stream_url}
                  </span>
                </div>
                <button
                  onClick={() => handleToggleActive(camera)}
                  className={`px-2 py-1 rounded text-xs ${
                    camera.is_active
                      ? 'bg-emerald-500/10 text-emerald-500'
                      : 'bg-zinc-800 text-zinc-500'
                  }`}
                  data-testid={`toggle-camera-${camera.id}`}
                >
                  {camera.is_active ? 'Aktif' : 'Pasif'}
                </button>
              </div>
              {/* Gate info */}
              {camera.gate_name && (
                <div className="mt-1 text-xs text-zinc-500">
                  Bagli Kapi: <span className="text-zinc-400">{camera.gate_name}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 bg-zinc-900/30 border border-zinc-800 rounded-xl">
          <Camera size={64} className="text-zinc-700 mb-4" />
          <h3 className="text-lg font-medium text-zinc-400 mb-2">Kamera Bulunamadi</h3>
          <p className="text-sm text-zinc-500 mb-4">Sisteme kamera ekleyerek baslayin</p>
          <Button onClick={() => handleOpenDialog()} className="bg-blue-600 hover:bg-blue-500">
            <Plus size={18} className="mr-2" />
            Kamera Ekle
          </Button>
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedCamera ? 'Kamera Duzenle' : 'Kamera Ekle'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Kamera Adi</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Giris Kamera 1"
                className="bg-zinc-800 border-zinc-700"
                required
                data-testid="camera-name-input"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Akis Tipi</Label>
                <Select
                  value={formData.stream_type}
                  onValueChange={(value) => setFormData({ ...formData, stream_type: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="camera-type-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="rtsp">RTSP</SelectItem>
                    <SelectItem value="webcam">Webcam</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Kamera Tipi</Label>
                <Select
                  value={formData.camera_type}
                  onValueChange={(value) => setFormData({ ...formData, camera_type: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="camera-direction-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="entry">Giris Kamerasi</SelectItem>
                    <SelectItem value="exit">Cikis Kamerasi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {formData.stream_type === 'webcam' ? (
              <div className="space-y-2">
                <Label htmlFor="webcam_id">Webcam ID</Label>
                <Input
                  id="webcam_id"
                  value={formData.webcam_id}
                  onChange={(e) => setFormData({ ...formData, webcam_id: e.target.value })}
                  placeholder="0"
                  className="bg-zinc-800 border-zinc-700 font-mono"
                  data-testid="camera-webcam-id-input"
                />
                <p className="text-xs text-zinc-500">Varsayilan: 0 (birinci webcam)</p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="stream_url">RTSP Adresi</Label>
                  <Input
                    id="stream_url"
                    value={formData.stream_url}
                    onChange={(e) => setFormData({ ...formData, stream_url: e.target.value })}
                    placeholder="rtsp://192.168.1.100:554/stream"
                    className="bg-zinc-800 border-zinc-700 font-mono text-sm"
                    data-testid="camera-url-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="rtsp_username">Kullanici Adi</Label>
                    <Input
                      id="rtsp_username"
                      value={formData.rtsp_username}
                      onChange={(e) => setFormData({ ...formData, rtsp_username: e.target.value })}
                      placeholder="admin"
                      className="bg-zinc-800 border-zinc-700"
                      data-testid="camera-username-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="rtsp_password">Sifre</Label>
                    <Input
                      id="rtsp_password"
                      type="password"
                      value={formData.rtsp_password}
                      onChange={(e) => setFormData({ ...formData, rtsp_password: e.target.value })}
                      placeholder="******"
                      className="bg-zinc-800 border-zinc-700"
                      data-testid="camera-password-input"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label>Bagli Kapi (Tetiklenecek)</Label>
              <Select
                value={formData.gate_id}
                onValueChange={(value) => setFormData({ ...formData, gate_id: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="camera-gate-select">
                  <SelectValue placeholder="Kapi secin" />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  <SelectItem value="none">Kapi Secilmedi</SelectItem>
                  {gates.map((gate) => (
                    <SelectItem key={gate.id} value={gate.id}>
                      {gate.name} ({gate.ip_address})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-zinc-500">Plaka okundugunda bu kapi tetiklenir</p>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Iptal
              </Button>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-500" data-testid="save-camera-btn">
                Kaydet
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-zinc-900 border-zinc-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white flex items-center gap-2">
              <AlertTriangle className="text-red-500" size={20} />
              Silmek istediginize emin misiniz?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              "{selectedCamera?.name}" kamerasini silmek istediginize emin misiniz?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700">
              Iptal
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-500"
              data-testid="confirm-delete-btn"
            >
              Sil
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
