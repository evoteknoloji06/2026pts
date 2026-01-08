import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { platesApi, sitesApi, blocksApi, apartmentsApi } from '../lib/api';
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
import PlateBadge from '../components/PlateBadge';
import { Plus, Edit, Trash2, Search, Filter, CreditCard, AlertTriangle, X, User } from 'lucide-react';

export default function Plates() {
  const { t } = useLanguage();
  const [plates, setPlates] = useState([]);
  const [sites, setSites] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [apartments, setApartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedPlate, setSelectedPlate] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [formData, setFormData] = useState({
    plate_numbers: [''],
    owner_name: '',
    owner_surname: '',
    site_id: 'none',
    block_id: 'none',
    apartment_id: 'none',
    status: 'allowed',
  });

  const fetchData = useCallback(async () => {
    try {
      const [platesRes, sitesRes, blocksRes, apartmentsRes] = await Promise.all([
        platesApi.getAll(filterStatus !== 'all' ? { status: filterStatus } : {}),
        sitesApi.getAll(),
        blocksApi.getAll(),
        apartmentsApi.getAll(),
      ]);
      setPlates(platesRes.data);
      setSites(sitesRes.data);
      setBlocks(blocksRes.data);
      setApartments(apartmentsRes.data);
    } catch (error) {
      toast.error(t('errorOccurred'));
    } finally {
      setLoading(false);
    }
  }, [t, filterStatus]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleOpenDialog = (plate = null) => {
    if (plate) {
      setSelectedPlate(plate);
      // Find the apartment's block and site
      let site_id = 'none', block_id = 'none';
      if (plate.apartment_id) {
        const apt = apartments.find(a => a.id === plate.apartment_id);
        if (apt) {
          block_id = apt.block_id;
          const blk = blocks.find(b => b.id === block_id);
          if (blk) site_id = blk.site_id;
        }
      }
      setFormData({
        plate_numbers: plate.plate_numbers || [''],
        owner_name: plate.owner_name || '',
        owner_surname: plate.owner_surname || '',
        site_id,
        block_id,
        apartment_id: plate.apartment_id || 'none',
        status: plate.status || 'allowed',
      });
    } else {
      setSelectedPlate(null);
      setFormData({
        plate_numbers: [''],
        owner_name: '',
        owner_surname: '',
        site_id: 'none',
        block_id: 'none',
        apartment_id: 'none',
        status: 'allowed',
      });
    }
    setDialogOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const validPlates = formData.plate_numbers.filter(p => p.trim() !== '');
      if (validPlates.length === 0) {
        toast.error('En az bir plaka giriniz');
        return;
      }
      const data = {
        plate_numbers: validPlates,
        owner_name: formData.owner_name || null,
        owner_surname: formData.owner_surname || null,
        apartment_id: formData.apartment_id === 'none' ? null : formData.apartment_id,
        status: formData.status,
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

  const addPlateField = () => {
    setFormData({ ...formData, plate_numbers: [...formData.plate_numbers, ''] });
  };

  const removePlateField = (index) => {
    const newPlates = formData.plate_numbers.filter((_, i) => i !== index);
    setFormData({ ...formData, plate_numbers: newPlates.length > 0 ? newPlates : [''] });
  };

  const updatePlateField = (index, value) => {
    const newPlates = [...formData.plate_numbers];
    newPlates[index] = value.toUpperCase();
    setFormData({ ...formData, plate_numbers: newPlates });
  };

  const getFilteredBlocks = () => {
    if (formData.site_id === 'none') return [];
    return blocks.filter(b => b.site_id === formData.site_id);
  };

  const getFilteredApartments = () => {
    if (formData.block_id === 'none') return [];
    return apartments.filter(a => a.block_id === formData.block_id);
  };

  const filteredPlates = plates.filter((plate) => {
    const plateNumbers = plate.plate_numbers || [];
    const matchesSearch = plateNumbers.some(p => p.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (plate.owner_name && plate.owner_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (plate.owner_surname && plate.owner_surname.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  const getStatusBadge = (status) => {
    const badges = {
      allowed: { class: 'badge-success', text: 'Izinli' },
      denied: { class: 'badge-danger', text: 'Yasakli' },
      guest: { class: 'badge-warning', text: 'Misafir' },
    };
    return badges[status] || badges.allowed;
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
            Plakalar
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {plates.length} kayit
          </p>
        </div>
        <Button
          onClick={() => handleOpenDialog()}
          className="bg-blue-600 hover:bg-blue-500"
          data-testid="add-plate-btn"
        >
          <Plus size={18} className="mr-2" />
          Plaka Ekle
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-zinc-500" />
          <Input
            placeholder="Plaka veya isim ara..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-zinc-900 border-zinc-800"
            data-testid="search-plates-input"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={18} className="text-zinc-500" />
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-40 bg-zinc-900 border-zinc-800" data-testid="filter-plates-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-zinc-800 border-zinc-700">
              <SelectItem value="all">Tumu</SelectItem>
              <SelectItem value="allowed">Izinli</SelectItem>
              <SelectItem value="denied">Yasakli</SelectItem>
              <SelectItem value="guest">Misafir</SelectItem>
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
                    Plakalar
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Sahip
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Konum
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Durum
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Islemler
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredPlates.map((plate) => {
                  const statusBadge = getStatusBadge(plate.status);
                  return (
                    <tr key={plate.id} className="border-b border-zinc-800/50 table-row-hover" data-testid={`plate-row-${plate.id}`}>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {(plate.plate_numbers || []).map((p, i) => (
                            <PlateBadge key={i} plateNumber={p} size="sm" />
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <User size={14} className="text-zinc-500" />
                          <span className="text-sm text-zinc-300">
                            {plate.owner_name && plate.owner_surname 
                              ? `${plate.owner_name} ${plate.owner_surname}` 
                              : '-'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-zinc-400">
                        {plate.site_name && plate.block_name && plate.apartment_number ? (
                          <span>{plate.site_name} / {plate.block_name} / D:{plate.apartment_number}</span>
                        ) : '-'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-1 rounded ${statusBadge.class}`}>
                          {statusBadge.text}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleToggleActive(plate)}
                            className={`text-xs px-2 py-1 rounded ${
                              plate.is_active ? 'badge-success' : 'badge-neutral'
                            }`}
                            data-testid={`toggle-plate-${plate.id}`}
                          >
                            {plate.is_active ? 'Aktif' : 'Pasif'}
                          </button>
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
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 bg-zinc-900/30 border border-zinc-800 rounded-xl">
          <CreditCard size={64} className="text-zinc-700 mb-4" />
          <h3 className="text-lg font-medium text-zinc-400 mb-2">Plaka Bulunamadi</h3>
          <p className="text-sm text-zinc-500 mb-4">Sisteme plaka ekleyerek baslayin</p>
          <Button onClick={() => handleOpenDialog()} className="bg-blue-600 hover:bg-blue-500">
            <Plus size={18} className="mr-2" />
            Plaka Ekle
          </Button>
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedPlate ? 'Plaka Duzenle' : 'Plaka Ekle'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Plate numbers */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Plakalar</Label>
                <Button type="button" size="sm" variant="outline" onClick={addPlateField} className="h-7 text-xs">
                  <Plus size={12} className="mr-1" /> Plaka Ekle
                </Button>
              </div>
              {formData.plate_numbers.map((plate, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    value={plate}
                    onChange={(e) => updatePlateField(index, e.target.value)}
                    placeholder="34ABC123"
                    className="bg-zinc-800 border-zinc-700 font-mono text-lg tracking-wider"
                    data-testid={`plate-number-input-${index}`}
                  />
                  {formData.plate_numbers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePlateField(index)}
                      className="p-2 rounded hover:bg-zinc-800 text-zinc-400 hover:text-red-500"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Owner info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="owner_name">Ad</Label>
                <Input
                  id="owner_name"
                  value={formData.owner_name}
                  onChange={(e) => setFormData({ ...formData, owner_name: e.target.value })}
                  placeholder="Ahmet"
                  className="bg-zinc-800 border-zinc-700"
                  data-testid="owner-name-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="owner_surname">Soyad</Label>
                <Input
                  id="owner_surname"
                  value={formData.owner_surname}
                  onChange={(e) => setFormData({ ...formData, owner_surname: e.target.value })}
                  placeholder="Yilmaz"
                  className="bg-zinc-800 border-zinc-700"
                  data-testid="owner-surname-input"
                />
              </div>
            </div>

            {/* Location hierarchy */}
            <div className="space-y-2">
              <Label>Site</Label>
              <Select
                value={formData.site_id}
                onValueChange={(value) => setFormData({ ...formData, site_id: value, block_id: 'none', apartment_id: 'none' })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="plate-site-select">
                  <SelectValue placeholder="Site secin" />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  <SelectItem value="none">Site Secilmedi</SelectItem>
                  {sites.map((site) => (
                    <SelectItem key={site.id} value={site.id}>
                      {site.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {formData.site_id !== 'none' && (
              <div className="space-y-2">
                <Label>Blok</Label>
                <Select
                  value={formData.block_id}
                  onValueChange={(value) => setFormData({ ...formData, block_id: value, apartment_id: 'none' })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="plate-block-select">
                    <SelectValue placeholder="Blok secin" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="none">Blok Secilmedi</SelectItem>
                    {getFilteredBlocks().map((block) => (
                      <SelectItem key={block.id} value={block.id}>
                        {block.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {formData.block_id !== 'none' && (
              <div className="space-y-2">
                <Label>Daire</Label>
                <Select
                  value={formData.apartment_id}
                  onValueChange={(value) => setFormData({ ...formData, apartment_id: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="plate-apartment-select">
                    <SelectValue placeholder="Daire secin" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="none">Daire Secilmedi</SelectItem>
                    {getFilteredApartments().map((apt) => (
                      <SelectItem key={apt.id} value={apt.id}>
                        Daire {apt.number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Status */}
            <div className="space-y-2">
              <Label>Durum</Label>
              <Select
                value={formData.status}
                onValueChange={(value) => setFormData({ ...formData, status: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="plate-status-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  <SelectItem value="allowed">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Izinli
                    </span>
                  </SelectItem>
                  <SelectItem value="guest">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      Misafir
                    </span>
                  </SelectItem>
                  <SelectItem value="denied">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-red-500" />
                      Yasakli
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Iptal
              </Button>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-500" data-testid="save-plate-btn">
                Kaydet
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
              Silmek istediginize emin misiniz?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              Bu plaka kaydini silmek istediginize emin misiniz?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700">
              Iptal
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-500"
              data-testid="confirm-delete-plate-btn"
            >
              Sil
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
