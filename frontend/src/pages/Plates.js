import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { platesApi, sitesApi } from '../lib/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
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
import PlateBadge from '../components/PlateBadge';
import { Plus, Edit, Trash2, Search, Filter, CreditCard, AlertTriangle, Car, Truck, Bike } from 'lucide-react';

export default function Plates() {
  const { t } = useLanguage();
  const [plates, setPlates] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedPlate, setSelectedPlate] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [formData, setFormData] = useState({
    plate_number: '',
    owner_name: '',
    vehicle_type: 'car',
    list_type: 'whitelist',
    site_id: 'none',
    notes: '',
  });

  const fetchData = useCallback(async () => {
    try {
      const params = {};
      if (filterType !== 'all') params.list_type = filterType;
      const [platesRes, sitesRes] = await Promise.all([
        platesApi.getAll(params),
        sitesApi.getAll(),
      ]);
      setPlates(platesRes.data);
      setSites(sitesRes.data);
    } catch (error) {
      toast.error(t('errorOccurred'));
    } finally {
      setLoading(false);
    }
  }, [t, filterType]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleOpenDialog = (plate = null) => {
    if (plate) {
      setSelectedPlate(plate);
      setFormData({
        plate_number: plate.plate_number,
        owner_name: plate.owner_name || '',
        vehicle_type: plate.vehicle_type || 'car',
        list_type: plate.list_type,
        site_id: plate.site_id || 'none',
        notes: plate.notes || '',
      });
    } else {
      setSelectedPlate(null);
      setFormData({
        plate_number: '',
        owner_name: '',
        vehicle_type: 'car',
        list_type: 'whitelist',
        site_id: 'none',
        notes: '',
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
      if (selectedPlate) {
        await platesApi.update(selectedPlate.id, data);
      } else {
        await platesApi.create(data);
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
      await platesApi.delete(selectedPlate.id);
      toast.success(t('deletedSuccessfully'));
      setDeleteDialogOpen(false);
      setSelectedPlate(null);
      fetchData();
    } catch (error) {
      toast.error(t('errorOccurred'));
    }
  };

  const handleToggleActive = async (plate) => {
    try {
      await platesApi.update(plate.id, { is_active: !plate.is_active });
      fetchData();
    } catch (error) {
      toast.error(t('errorOccurred'));
    }
  };

  const filteredPlates = plates.filter((plate) =>
    plate.plate_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (plate.owner_name && plate.owner_name.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const getVehicleIcon = (type) => {
    switch (type) {
      case 'truck': return <Truck size={14} />;
      case 'motorcycle': return <Bike size={14} />;
      default: return <Car size={14} />;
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
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto" data-testid="plates-page">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
            {t('plates')}
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {plates.length} {t('plates').toLowerCase()}
          </p>
        </div>
        <Button
          onClick={() => handleOpenDialog()}
          className="bg-blue-600 hover:bg-blue-500"
          data-testid="add-plate-btn"
        >
          <Plus size={18} className="mr-2" />
          {t('addPlate')}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-zinc-500" />
          <Input
            placeholder={`${t('search')}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-zinc-900 border-zinc-800"
            data-testid="search-plates-input"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={18} className="text-zinc-500" />
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-40 bg-zinc-900 border-zinc-800" data-testid="filter-plates-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-zinc-800 border-zinc-700">
              <SelectItem value="all">Tümü</SelectItem>
              <SelectItem value="whitelist">{t('whitelist')}</SelectItem>
              <SelectItem value="blacklist">{t('blacklist')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Plates Table */}
      {filteredPlates.length > 0 ? (
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    {t('plateNumber')}
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    {t('ownerName')}
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    {t('vehicleType')}
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    {t('listType')}
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    {t('status')}
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    {t('actions')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredPlates.map((plate) => (
                  <tr key={plate.id} className="border-b border-zinc-800/50 table-row-hover" data-testid={`plate-row-${plate.id}`}>
                    <td className="px-4 py-3">
                      <PlateBadge plateNumber={plate.plate_number} size="sm" />
                    </td>
                    <td className="px-4 py-3 text-sm text-zinc-300">
                      {plate.owner_name || '-'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-2 text-sm text-zinc-400">
                        {getVehicleIcon(plate.vehicle_type)}
                        {t(plate.vehicle_type || 'car')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded ${
                        plate.list_type === 'whitelist' ? 'badge-success' : 'badge-danger'
                      }`}>
                        {plate.list_type === 'whitelist' ? t('whitelist') : t('blacklist')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleToggleActive(plate)}
                        className={`text-xs px-2 py-1 rounded ${
                          plate.is_active ? 'badge-success' : 'badge-neutral'
                        }`}
                        data-testid={`toggle-plate-${plate.id}`}
                      >
                        {plate.is_active ? t('active') : t('inactive')}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleOpenDialog(plate)}
                          className="p-2 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white"
                          data-testid={`edit-plate-${plate.id}`}
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedPlate(plate);
                            setDeleteDialogOpen(true);
                          }}
                          className="p-2 rounded hover:bg-zinc-800 text-zinc-400 hover:text-red-500"
                          data-testid={`delete-plate-${plate.id}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 bg-zinc-900/30 border border-zinc-800 rounded-xl">
          <CreditCard size={64} className="text-zinc-700 mb-4" />
          <h3 className="text-lg font-medium text-zinc-400 mb-2">Plaka Bulunamadı</h3>
          <p className="text-sm text-zinc-500 mb-4">Sisteme plaka ekleyerek başlayın</p>
          <Button onClick={() => handleOpenDialog()} className="bg-blue-600 hover:bg-blue-500">
            <Plus size={18} className="mr-2" />
            {t('addPlate')}
          </Button>
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedPlate ? t('editPlate') : t('addPlate')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="plate_number">{t('plateNumber')}</Label>
              <Input
                id="plate_number"
                value={formData.plate_number}
                onChange={(e) => setFormData({ ...formData, plate_number: e.target.value.toUpperCase() })}
                placeholder="34ABC123"
                className="bg-zinc-800 border-zinc-700 font-mono text-lg tracking-wider"
                required
                data-testid="plate-number-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="owner_name">{t('ownerName')}</Label>
              <Input
                id="owner_name"
                value={formData.owner_name}
                onChange={(e) => setFormData({ ...formData, owner_name: e.target.value })}
                placeholder="Ahmet Yılmaz"
                className="bg-zinc-800 border-zinc-700"
                data-testid="owner-name-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('vehicleType')}</Label>
                <Select
                  value={formData.vehicle_type}
                  onValueChange={(value) => setFormData({ ...formData, vehicle_type: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="vehicle-type-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="car">{t('car')}</SelectItem>
                    <SelectItem value="truck">{t('truck')}</SelectItem>
                    <SelectItem value="motorcycle">{t('motorcycle')}</SelectItem>
                    <SelectItem value="van">{t('van')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t('listType')}</Label>
                <Select
                  value={formData.list_type}
                  onValueChange={(value) => setFormData({ ...formData, list_type: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="list-type-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="whitelist">{t('whitelist')}</SelectItem>
                    <SelectItem value="blacklist">{t('blacklist')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t('site')}</Label>
              <Select
                value={formData.site_id}
                onValueChange={(value) => setFormData({ ...formData, site_id: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="plate-site-select">
                  <SelectValue placeholder="Site seçin" />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  <SelectItem value="none">Tüm siteler</SelectItem>
                  {sites.map((site) => (
                    <SelectItem key={site.id} value={site.id}>
                      {site.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">{t('notes')}</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Notlar..."
                className="bg-zinc-800 border-zinc-700"
                rows={2}
                data-testid="plate-notes-input"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-500" data-testid="save-plate-btn">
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
              "{selectedPlate?.plate_number}" plakasını silmek istediğinize emin misiniz?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700">
              {t('cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-500"
              data-testid="confirm-delete-plate-btn"
            >
              {t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
