import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { camerasApi, sitesApi } from '../lib/api';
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
import { Plus, Edit, Trash2, Camera, Video, Webcam, AlertTriangle } from 'lucide-react';

export default function Cameras() {
  const { t } = useLanguage();
  const [cameras, setCameras] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedCamera, setSelectedCamera] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    stream_url: '',
    stream_type: 'rtsp',
    site_id: '',
    position: 0,
  });

  const fetchData = useCallback(async () => {
    try {
      const [camerasRes, sitesRes] = await Promise.all([
        camerasApi.getAll(),
        sitesApi.getAll(),
      ]);
      setCameras(camerasRes.data);
      setSites(sitesRes.data);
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
        stream_url: camera.stream_url,
        stream_type: camera.stream_type,
        site_id: camera.site_id || 'none',
        position: camera.position,
      });
    } else {
      if (cameras.length >= 4) {
        toast.error(t('maxCamerasReached'));
        return;
      }
      setSelectedCamera(null);
      setFormData({
        name: '',
        stream_url: '',
        stream_type: 'rtsp',
        site_id: 'none',
        position: cameras.length,
      });
    }
    setDialogOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = {
        ...formData,
        site_id: formData.site_id === 'none' ? null : formData.site_id,
      };
      if (selectedCamera) {
        await camerasApi.update(selectedCamera.id, data);
        toast.success(t('savedSuccessfully'));
      } else {
        await camerasApi.create(data);
        toast.success(t('savedSuccessfully'));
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
      toast.success(t('deletedSuccessfully'));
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
            {t('cameras')}
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {cameras.length}/4 {t('cameras').toLowerCase()}
          </p>
        </div>
        <Button
          onClick={() => handleOpenDialog()}
          disabled={cameras.length >= 4}
          className="bg-blue-600 hover:bg-blue-500"
          data-testid="add-camera-btn"
        >
          <Plus size={18} className="mr-2" />
          {t('addCamera')}
        </Button>
      </div>

      {/* Cameras Grid */}
      {cameras.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {cameras.map((camera) => (
            <div key={camera.id} className="relative group">
              <CameraFeed camera={camera} />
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
                    {camera.stream_url}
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
                  {camera.is_active ? t('active') : t('inactive')}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 bg-zinc-900/30 border border-zinc-800 rounded-xl">
          <Camera size={64} className="text-zinc-700 mb-4" />
          <h3 className="text-lg font-medium text-zinc-400 mb-2">Kamera Bulunamadı</h3>
          <p className="text-sm text-zinc-500 mb-4">Sisteme kamera ekleyerek başlayın</p>
          <Button onClick={() => handleOpenDialog()} className="bg-blue-600 hover:bg-blue-500">
            <Plus size={18} className="mr-2" />
            {t('addCamera')}
          </Button>
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white">
          <DialogHeader>
            <DialogTitle>{selectedCamera ? t('editCamera') : t('addCamera')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">{t('cameraName')}</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Giriş Kamera 1"
                className="bg-zinc-800 border-zinc-700"
                required
                data-testid="camera-name-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stream_url">{t('streamUrl')}</Label>
              <Input
                id="stream_url"
                value={formData.stream_url}
                onChange={(e) => setFormData({ ...formData, stream_url: e.target.value })}
                placeholder="rtsp://192.168.1.100:554/stream"
                className="bg-zinc-800 border-zinc-700 font-mono text-sm"
                required
                data-testid="camera-url-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('streamType')}</Label>
                <Select
                  value={formData.stream_type}
                  onValueChange={(value) => setFormData({ ...formData, stream_type: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="camera-type-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="rtsp">{t('rtsp')}</SelectItem>
                    <SelectItem value="webcam">{t('webcam')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t('site')}</Label>
                <Select
                  value={formData.site_id}
                  onValueChange={(value) => setFormData({ ...formData, site_id: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="camera-site-select">
                    <SelectValue placeholder="Site seçin" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="none">Seçilmedi</SelectItem>
                    {sites.map((site) => (
                      <SelectItem key={site.id} value={site.id}>
                        {site.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-500" data-testid="save-camera-btn">
                {t('save')}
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
              {t('confirmDelete')}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              "{selectedCamera?.name}" kamerasını silmek istediğinize emin misiniz?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700">
              {t('cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-500"
              data-testid="confirm-delete-btn"
            >
              {t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
