import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { gatesApi, sitesApi } from '../lib/api';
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
import { Plus, Edit, Trash2, DoorOpen, Play, Square, Wifi, WifiOff, AlertTriangle, Loader2 } from 'lucide-react';

export default function Gates() {
  const { t } = useLanguage();
  const [gates, setGates] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedGate, setSelectedGate] = useState(null);
  const [testingGate, setTestingGate] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    ip_address: '',
    open_command: '',
    close_command: '',
    http_method: 'GET',
    site_id: '',
  });

  const fetchData = useCallback(async () => {
    try {
      const [gatesRes, sitesRes] = await Promise.all([
        gatesApi.getAll(),
        sitesApi.getAll(),
      ]);
      setGates(gatesRes.data);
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

  const handleOpenDialog = (gate = null) => {
    if (gate) {
      setSelectedGate(gate);
      setFormData({
        name: gate.name,
        ip_address: gate.ip_address,
        open_command: gate.open_command,
        close_command: gate.close_command || '',
        http_method: gate.http_method,
        site_id: gate.site_id || 'none',
      });
    } else {
      setSelectedGate(null);
      setFormData({
        name: '',
        ip_address: '',
        open_command: '',
        close_command: '',
        http_method: 'GET',
        site_id: 'none',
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
        close_command: formData.close_command || null,
      };
      if (selectedGate) {
        await gatesApi.update(selectedGate.id, data);
      } else {
        await gatesApi.create(data);
      }
      toast.success(t('savedSuccessfully'));
      setDialogOpen(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || t('errorOccurred'));
    }
  };

  const handleDelete = async () => {
    try {
      await gatesApi.delete(selectedGate.id);
      toast.success(t('deletedSuccessfully'));
      setDeleteDialogOpen(false);
      setSelectedGate(null);
      fetchData();
    } catch (error) {
      toast.error(t('errorOccurred'));
    }
  };

  const handleTestGate = async (gate, action) => {
    setTestingGate({ id: gate.id, action });
    try {
      const response = await gatesApi.test(gate.id, action);
      if (response.data.success) {
        toast.success(`${gate.name}: ${t('testSuccess')}`);
      } else {
        toast.error(`${gate.name}: ${response.data.error || t('testFailed')}`);
      }
    } catch (error) {
      toast.error(t('testFailed'));
    } finally {
      setTestingGate(null);
    }
  };

  const handleToggleActive = async (gate) => {
    try {
      await gatesApi.update(gate.id, { is_active: !gate.is_active });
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
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto" data-testid="gates-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
            {t('gates')}
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {gates.length} {t('gates').toLowerCase()}
          </p>
        </div>
        <Button
          onClick={() => handleOpenDialog()}
          className="bg-blue-600 hover:bg-blue-500"
          data-testid="add-gate-btn"
        >
          <Plus size={18} className="mr-2" />
          {t('addGate')}
        </Button>
      </div>

      {/* Gates Grid */}
      {gates.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {gates.map((gate) => (
            <div
              key={gate.id}
              className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-5"
              data-testid={`gate-card-${gate.id}`}
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${gate.is_active ? 'bg-emerald-500/10 text-emerald-500' : 'bg-zinc-800 text-zinc-500'}`}>
                    <DoorOpen size={20} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">{gate.name}</h3>
                    <div className="flex items-center gap-1 mt-1">
                      {gate.is_active ? (
                        <Wifi size={12} className="text-emerald-500" />
                      ) : (
                        <WifiOff size={12} className="text-zinc-500" />
                      )}
                      <span className="text-xs text-zinc-500 font-mono">{gate.ip_address}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleOpenDialog(gate)}
                    className="p-2 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white"
                    data-testid={`edit-gate-${gate.id}`}
                  >
                    <Edit size={14} />
                  </button>
                  <button
                    onClick={() => {
                      setSelectedGate(gate);
                      setDeleteDialogOpen(true);
                    }}
                    className="p-2 rounded hover:bg-zinc-800 text-zinc-400 hover:text-red-500"
                    data-testid={`delete-gate-${gate.id}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Commands */}
              <div className="space-y-2 mb-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-500">{t('openCommand')}:</span>
                  <code className="bg-zinc-800 px-2 py-1 rounded text-zinc-300 font-mono">
                    {gate.open_command}
                  </code>
                </div>
                {gate.close_command && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-500">{t('closeCommand')}:</span>
                    <code className="bg-zinc-800 px-2 py-1 rounded text-zinc-300 font-mono">
                      {gate.close_command}
                    </code>
                  </div>
                )}
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-500">{t('httpMethod')}:</span>
                  <span className="bg-blue-500/10 text-blue-500 px-2 py-1 rounded font-mono">
                    {gate.http_method}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-4 border-t border-zinc-800">
                <Button
                  size="sm"
                  onClick={() => handleTestGate(gate, 'open')}
                  disabled={testingGate?.id === gate.id}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500"
                  data-testid={`test-open-gate-${gate.id}`}
                >
                  {testingGate?.id === gate.id && testingGate?.action === 'open' ? (
                    <Loader2 size={14} className="mr-1 animate-spin" />
                  ) : (
                    <Play size={14} className="mr-1" />
                  )}
                  {t('openGate')}
                </Button>
                {gate.close_command && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleTestGate(gate, 'close')}
                    disabled={testingGate?.id === gate.id}
                    className="flex-1 border-zinc-700"
                    data-testid={`test-close-gate-${gate.id}`}
                  >
                    {testingGate?.id === gate.id && testingGate?.action === 'close' ? (
                      <Loader2 size={14} className="mr-1 animate-spin" />
                    ) : (
                      <Square size={14} className="mr-1" />
                    )}
                    {t('closeGate')}
                  </Button>
                )}
              </div>

              {/* Status toggle */}
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-zinc-800">
                <span className="text-xs text-zinc-500">{t('status')}</span>
                <button
                  onClick={() => handleToggleActive(gate)}
                  className={`text-xs px-2 py-1 rounded ${
                    gate.is_active ? 'badge-success' : 'badge-neutral'
                  }`}
                  data-testid={`toggle-gate-${gate.id}`}
                >
                  {gate.is_active ? t('active') : t('inactive')}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 bg-zinc-900/30 border border-zinc-800 rounded-xl">
          <DoorOpen size={64} className="text-zinc-700 mb-4" />
          <h3 className="text-lg font-medium text-zinc-400 mb-2">Kapı Bulunamadı</h3>
          <p className="text-sm text-zinc-500 mb-4">Ethernet kontrol modülü ekleyerek başlayın</p>
          <Button onClick={() => handleOpenDialog()} className="bg-blue-600 hover:bg-blue-500">
            <Plus size={18} className="mr-2" />
            {t('addGate')}
          </Button>
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedGate ? t('editGate') : t('addGate')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">{t('gateName')}</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Ana Giriş Kapısı"
                className="bg-zinc-800 border-zinc-700"
                required
                data-testid="gate-name-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ip_address">{t('ipAddress')}</Label>
              <Input
                id="ip_address"
                value={formData.ip_address}
                onChange={(e) => setFormData({ ...formData, ip_address: e.target.value })}
                placeholder="192.168.1.100"
                className="bg-zinc-800 border-zinc-700 font-mono"
                required
                data-testid="gate-ip-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="open_command">{t('openCommand')}</Label>
              <Input
                id="open_command"
                value={formData.open_command}
                onChange={(e) => setFormData({ ...formData, open_command: e.target.value })}
                placeholder="relay/on"
                className="bg-zinc-800 border-zinc-700 font-mono"
                required
                data-testid="gate-open-cmd-input"
              />
              <p className="text-xs text-zinc-500">Örnek: relay/on, gpio/1/on, open</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="close_command">{t('closeCommand')} (Opsiyonel)</Label>
              <Input
                id="close_command"
                value={formData.close_command}
                onChange={(e) => setFormData({ ...formData, close_command: e.target.value })}
                placeholder="relay/off"
                className="bg-zinc-800 border-zinc-700 font-mono"
                data-testid="gate-close-cmd-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('httpMethod')}</Label>
                <Select
                  value={formData.http_method}
                  onValueChange={(value) => setFormData({ ...formData, http_method: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="gate-method-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="GET">GET</SelectItem>
                    <SelectItem value="POST">POST</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t('site')}</Label>
                <Select
                  value={formData.site_id}
                  onValueChange={(value) => setFormData({ ...formData, site_id: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="gate-site-select">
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
              <Button type="submit" className="bg-blue-600 hover:bg-blue-500" data-testid="save-gate-btn">
                {t('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-zinc-900 border-zinc-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white flex items-center gap-2">
              <AlertTriangle className="text-red-500" size={20} />
              {t('confirmDelete')}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              "{selectedGate?.name}" kapısını silmek istediğinize emin misiniz?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700">
              {t('cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-500"
              data-testid="confirm-delete-gate-btn"
            >
              {t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
