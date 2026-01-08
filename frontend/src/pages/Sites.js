import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { sitesApi, blocksApi } from '../lib/api';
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
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../components/ui/accordion';
import { Plus, Edit, Trash2, Building2, MapPin, AlertTriangle, Layers, Home } from 'lucide-react';

export default function Sites() {
  const { t } = useLanguage();
  const [sites, setSites] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [siteDialogOpen, setSiteDialogOpen] = useState(false);
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteType, setDeleteType] = useState('site');
  const [selectedSite, setSelectedSite] = useState(null);
  const [selectedBlock, setSelectedBlock] = useState(null);
  const [siteFormData, setSiteFormData] = useState({
    name: '',
    address: '',
    description: '',
    welcome_message: 'Hosgeldiniz',
    goodbye_message: 'Gule Gule',
  });
  const [blockFormData, setBlockFormData] = useState({
    site_id: '',
    name: '',
    apartment_count: 0,
  });

  const fetchData = useCallback(async () => {
    try {
      const [sitesRes, blocksRes] = await Promise.all([
        sitesApi.getAll(),
        blocksApi.getAll(),
      ]);
      setSites(sitesRes.data);
      setBlocks(blocksRes.data);
    } catch (error) {
      toast.error(t('errorOccurred'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Site handlers
  const handleOpenSiteDialog = (site = null) => {
    if (site) {
      setSelectedSite(site);
      setSiteFormData({
        name: site.name,
        address: site.address || '',
        description: site.description || '',
        welcome_message: site.welcome_message || 'Hosgeldiniz',
        goodbye_message: site.goodbye_message || 'Gule Gule',
      });
    } else {
      setSelectedSite(null);
      setSiteFormData({
        name: '',
        address: '',
        description: '',
        welcome_message: 'Hosgeldiniz',
        goodbye_message: 'Gule Gule',
      });
    }
    setSiteDialogOpen(true);
  };

  const handleSiteSubmit = async (e) => {
    e.preventDefault();
    try {
      if (selectedSite) {
        await sitesApi.update(selectedSite.id, siteFormData);
      } else {
        await sitesApi.create(siteFormData);
      }
      toast.success(t('savedSuccessfully'));
      setSiteDialogOpen(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || t('errorOccurred'));
    }
  };

  // Block handlers
  const handleOpenBlockDialog = (siteId, block = null) => {
    if (block) {
      setSelectedBlock(block);
      setBlockFormData({
        site_id: block.site_id,
        name: block.name,
        apartment_count: block.apartment_count,
      });
    } else {
      setSelectedBlock(null);
      setBlockFormData({
        site_id: siteId,
        name: '',
        apartment_count: 0,
      });
    }
    setBlockDialogOpen(true);
  };

  const handleBlockSubmit = async (e) => {
    e.preventDefault();
    try {
      if (selectedBlock) {
        await blocksApi.update(selectedBlock.id, {
          name: blockFormData.name,
          apartment_count: blockFormData.apartment_count,
        });
      } else {
        await blocksApi.create(blockFormData);
      }
      toast.success(t('savedSuccessfully'));
      setBlockDialogOpen(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || t('errorOccurred'));
    }
  };

  // Delete handlers
  const handleDelete = async () => {
    try {
      if (deleteType === 'site') {
        await sitesApi.delete(selectedSite.id);
      } else {
        await blocksApi.delete(selectedBlock.id);
      }
      toast.success(t('deletedSuccessfully'));
      setDeleteDialogOpen(false);
      setSelectedSite(null);
      setSelectedBlock(null);
      fetchData();
    } catch (error) {
      toast.error(t('errorOccurred'));
    }
  };

  const getSiteBlocks = (siteId) => blocks.filter(b => b.site_id === siteId);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto" data-testid="sites-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
            Site ve Blok Yonetimi
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {sites.length} site, {blocks.length} blok
          </p>
        </div>
        <Button
          onClick={() => handleOpenSiteDialog()}
          className="bg-blue-600 hover:bg-blue-500"
          data-testid="add-site-btn"
        >
          <Plus size={18} className="mr-2" />
          Site Ekle
        </Button>
      </div>

      {/* Sites List */}
      {sites.length > 0 ? (
        <Accordion type="multiple" className="space-y-4">
          {sites.map((site) => (
            <AccordionItem
              key={site.id}
              value={site.id}
              className="bg-zinc-900/30 border border-zinc-800 rounded-xl overflow-hidden"
            >
              <AccordionTrigger className="px-5 py-4 hover:no-underline hover:bg-zinc-800/30">
                <div className="flex items-center gap-3 flex-1">
                  <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
                    <Building2 size={20} />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-white">{site.name}</h3>
                    {site.address && (
                      <div className="flex items-center gap-1 mt-1 text-xs text-zinc-500">
                        <MapPin size={12} />
                        <span>{site.address}</span>
                      </div>
                    )}
                  </div>
                  <div className="ml-auto mr-4 flex items-center gap-2">
                    <span className="text-xs bg-zinc-800 px-2 py-1 rounded text-zinc-400">
                      {getSiteBlocks(site.id).length} blok
                    </span>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-5 pb-4">
                <div className="flex items-center gap-2 mb-4 pt-2 border-t border-zinc-800">
                  <Button
                    size="sm"
                    onClick={() => handleOpenSiteDialog(site)}
                    variant="outline"
                    className="border-zinc-700"
                  >
                    <Edit size={14} className="mr-1" />
                    Duzenle
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleOpenBlockDialog(site.id)}
                    className="bg-emerald-600 hover:bg-emerald-500"
                  >
                    <Plus size={14} className="mr-1" />
                    Blok Ekle
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-red-800 text-red-500 hover:bg-red-500/10 ml-auto"
                    onClick={() => {
                      setSelectedSite(site);
                      setDeleteType('site');
                      setDeleteDialogOpen(true);
                    }}
                  >
                    <Trash2 size={14} className="mr-1" />
                    Sil
                  </Button>
                </div>

                {/* Blocks */}
                <div className="space-y-2">
                  {getSiteBlocks(site.id).length > 0 ? (
                    getSiteBlocks(site.id).map((block) => (
                      <div
                        key={block.id}
                        className="flex items-center justify-between p-3 bg-zinc-800/30 rounded-lg border border-zinc-700/50"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-1.5 rounded bg-amber-500/10 text-amber-500">
                            <Layers size={16} />
                          </div>
                          <div>
                            <span className="font-medium text-white">{block.name}</span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <Home size={12} className="text-zinc-500" />
                              <span className="text-xs text-zinc-500">
                                {block.apartment_count} daire
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleOpenBlockDialog(site.id, block)}
                            className="p-2 rounded hover:bg-zinc-700 text-zinc-400 hover:text-white"
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedBlock(block);
                              setDeleteType('block');
                              setDeleteDialogOpen(true);
                            }}
                            className="p-2 rounded hover:bg-zinc-700 text-zinc-400 hover:text-red-500"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-zinc-500 text-center py-4">
                      Henuz blok eklenmemis
                    </p>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 bg-zinc-900/30 border border-zinc-800 rounded-xl">
          <Building2 size={64} className="text-zinc-700 mb-4" />
          <h3 className="text-lg font-medium text-zinc-400 mb-2">Site Bulunamadi</h3>
          <p className="text-sm text-zinc-500 mb-4">Site ekleyerek baslayin</p>
          <Button onClick={() => handleOpenSiteDialog()} className="bg-blue-600 hover:bg-blue-500">
            <Plus size={18} className="mr-2" />
            Site Ekle
          </Button>
        </div>
      )}

      {/* Site Dialog */}
      <Dialog open={siteDialogOpen} onOpenChange={setSiteDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedSite ? 'Site Duzenle' : 'Site Ekle'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSiteSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Site Adi</Label>
              <Input
                id="name"
                value={siteFormData.name}
                onChange={(e) => setSiteFormData({ ...siteFormData, name: e.target.value })}
                placeholder="Merkez Site"
                className="bg-zinc-800 border-zinc-700"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Adres</Label>
              <Input
                id="address"
                value={siteFormData.address}
                onChange={(e) => setSiteFormData({ ...siteFormData, address: e.target.value })}
                placeholder="Istanbul, Turkiye"
                className="bg-zinc-800 border-zinc-700"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="welcome">Hosgeldiniz Mesaji</Label>
              <Input
                id="welcome"
                value={siteFormData.welcome_message}
                onChange={(e) => setSiteFormData({ ...siteFormData, welcome_message: e.target.value })}
                placeholder="Hosgeldiniz"
                className="bg-zinc-800 border-zinc-700"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="goodbye">Gule Gule Mesaji</Label>
              <Input
                id="goodbye"
                value={siteFormData.goodbye_message}
                onChange={(e) => setSiteFormData({ ...siteFormData, goodbye_message: e.target.value })}
                placeholder="Gule Gule"
                className="bg-zinc-800 border-zinc-700"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Aciklama</Label>
              <Textarea
                id="description"
                value={siteFormData.description}
                onChange={(e) => setSiteFormData({ ...siteFormData, description: e.target.value })}
                placeholder="Site aciklamasi..."
                className="bg-zinc-800 border-zinc-700"
                rows={2}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSiteDialogOpen(false)}>
                Iptal
              </Button>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-500">
                Kaydet
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Block Dialog */}
      <Dialog open={blockDialogOpen} onOpenChange={setBlockDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedBlock ? 'Blok Duzenle' : 'Blok Ekle'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleBlockSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="blockName">Blok Adi</Label>
              <Input
                id="blockName"
                value={blockFormData.name}
                onChange={(e) => setBlockFormData({ ...blockFormData, name: e.target.value })}
                placeholder="A BLOK"
                className="bg-zinc-800 border-zinc-700"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="apartmentCount">Daire Sayisi</Label>
              <Input
                id="apartmentCount"
                type="number"
                min="0"
                value={blockFormData.apartment_count}
                onChange={(e) => setBlockFormData({ ...blockFormData, apartment_count: parseInt(e.target.value) || 0 })}
                placeholder="50"
                className="bg-zinc-800 border-zinc-700"
                required
              />
              <p className="text-xs text-zinc-500">Blok eklendiginde daireler otomatik olusturulur</p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBlockDialogOpen(false)}>
                Iptal
              </Button>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-500">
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
              {t('confirmDelete')}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              {deleteType === 'site'
                ? `"${selectedSite?.name}" sitesini ve tum bloklarini silmek istediginize emin misiniz?`
                : `"${selectedBlock?.name}" blogunu ve tum dairelerini silmek istediginize emin misiniz?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700">
              Iptal
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-500">
              Sil
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
