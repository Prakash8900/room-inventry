import React, { useMemo, useState } from 'react';
import {
  Edit2,
  FolderPlus,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { generateUid } from '../data/defaultSeed';
import { AssetCategory, AssetMasterItem, HotelInventoryDatabase } from '../types/inventory';

interface AssetMasterViewProps {
  db: HotelInventoryDatabase;
  onUpdateDb: (updater: (prev: HotelInventoryDatabase) => HotelInventoryDatabase) => void;
}

export const AssetMasterView: React.FC<AssetMasterViewProps> = ({ db, onUpdateDb }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Asset Add/Edit Modal
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<AssetMasterItem | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formDefaultQty, setFormDefaultQty] = useState('1');
  const [formDescription, setFormDescription] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formError, setFormError] = useState('');

  // Category Management Modal
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AssetCategory | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catError, setCatError] = useState('');

  // Confirmations & Feedback
  const [deleteAssetTarget, setDeleteAssetTarget] = useState<AssetMasterItem | null>(null);
  const [deleteCategoryTarget, setDeleteCategoryTarget] = useState<AssetCategory | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...db.assets]
      .filter((asset) => {
        if (categoryFilter !== 'all' && asset.categoryId !== categoryFilter) return false;
        if (statusFilter === 'active' && !asset.isActive) return false;
        if (statusFilter === 'inactive' && asset.isActive) return false;
        if (q) {
          const match =
            asset.name.toLowerCase().includes(q) ||
            asset.assetCode.toLowerCase().includes(q) ||
            asset.id.toLowerCase().includes(q) ||
            asset.description.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const c = a.categoryName.localeCompare(b.categoryName);
        if (c !== 0) return c;
        return a.assetCode.localeCompare(b.assetCode);
      });
  }, [db.assets, categoryFilter, statusFilter, searchQuery]);

  const openAddAssetModal = () => {
    const nextIdx = db.assets.length + 1;
    setEditingAsset(null);
    setFormCode(`AST-${String(nextIdx).padStart(3, '0')}`);
    setFormName('');
    setFormCategoryId(db.categories[0]?.id || '');
    setFormDefaultQty('1');
    setFormDescription('');
    setFormIsActive(true);
    setFormError('');
    setAssetModalOpen(true);
  };

  const openEditAssetModal = (asset: AssetMasterItem) => {
    setEditingAsset(asset);
    setFormCode(asset.assetCode);
    setFormName(asset.name);
    setFormCategoryId(asset.categoryId);
    setFormDefaultQty(String(asset.defaultQuantityPerRoom));
    setFormDescription(asset.description);
    setFormIsActive(asset.isActive);
    setFormError('');
    setAssetModalOpen(true);
  };

  const handleSaveAsset = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCode = formCode.trim().toUpperCase();
    const trimmedName = formName.trim();
    const parsedQty = parseInt(formDefaultQty, 10);

    if (!trimmedCode || !trimmedName) {
      setFormError('Asset Code and Asset Name are required.');
      return;
    }
    if (isNaN(parsedQty) || parsedQty < 0 || parsedQty > 999) {
      setFormError('Default quantity per room must be between 0 and 999.');
      return;
    }

    const cat = db.categories.find((c) => c.id === formCategoryId);
    if (!cat) {
      setFormError('Please select a valid category.');
      return;
    }

    const duplicateCode = db.assets.find(
      (a) => a.assetCode.trim().toLowerCase() === trimmedCode.toLowerCase() && a.id !== editingAsset?.id
    );
    if (duplicateCode) {
      setFormError(`Asset Code "${trimmedCode}" already exists.`);
      return;
    }

    const duplicateName = db.assets.find(
      (a) =>
        a.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
        a.categoryId === cat.id &&
        a.id !== editingAsset?.id
    );
    if (duplicateName) {
      setFormError(`Asset "${trimmedName}" already exists in ${cat.name}.`);
      return;
    }

    const now = new Date().toISOString();

    if (editingAsset) {
      // IMPORTANT: Preserve all existing roomInventories records when editing Asset Master!
      onUpdateDb((prev) => ({
        ...prev,
        assets: prev.assets.map((a) =>
          a.id === editingAsset.id
            ? {
                ...a,
                assetCode: trimmedCode,
                name: trimmedName,
                categoryId: cat.id,
                categoryName: cat.name,
                defaultQuantityPerRoom: parsedQty,
                description: formDescription.trim(),
                isActive: formIsActive,
                updatedAt: now,
              }
            : a
        ),
      }));
      setFeedback(
        `Asset "${trimmedName}" updated. Existing saved room inventory records were preserved.`
      );
    } else {
      const nextNum =
        db.assets.reduce((max, a) => {
          const match = a.id.match(/^AST-(\d+)$/);
          return match ? Math.max(max, parseInt(match[1], 10)) : max;
        }, 0) + 1;

      const newAsset: AssetMasterItem = {
        id: `AST-${String(nextNum).padStart(3, '0')}`,
        assetCode: trimmedCode,
        name: trimmedName,
        categoryId: cat.id,
        categoryName: cat.name,
        defaultQuantityPerRoom: parsedQty,
        description: formDescription.trim(),
        isActive: formIsActive,
        createdAt: now,
        updatedAt: now,
      };
      onUpdateDb((prev) => ({
        ...prev,
        assets: [...prev.assets, newAsset],
      }));
      setFeedback(`Asset "${trimmedName}" (${newAsset.id}) added to Asset Master.`);
    }

    setAssetModalOpen(false);
  };

  const toggleAssetStatus = (asset: AssetMasterItem) => {
    const now = new Date().toISOString();
    onUpdateDb((prev) => ({
      ...prev,
      assets: prev.assets.map((a) =>
        a.id === asset.id ? { ...a, isActive: !a.isActive, updatedAt: now } : a
      ),
    }));
    setFeedback(
      `Asset "${asset.name}" marked as ${!asset.isActive ? 'Active' : 'Inactive'}. Existing room records remain intact.`
    );
  };

  const confirmDeleteAsset = () => {
    if (!deleteAssetTarget) return;
    const targetId = deleteAssetTarget.id;
    const targetName = deleteAssetTarget.name;

    onUpdateDb((prev) => ({
      ...prev,
      assets: prev.assets.filter((a) => a.id !== targetId),
    }));

    setDeleteAssetTarget(null);
    setFeedback(
      `Asset "${targetName}" removed from Asset Master. Historical saved room inventories remain untouched.`
    );
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = catName.trim().toUpperCase();
    if (!trimmed) {
      setCatError('Category name is required.');
      return;
    }
    const dup = db.categories.find(
      (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase() && c.id !== editingCategory?.id
    );
    if (dup) {
      setCatError(`Category "${trimmed}" already exists.`);
      return;
    }

    if (editingCategory) {
      onUpdateDb((prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === editingCategory.id
            ? { ...c, name: trimmed, description: catDesc.trim() }
            : c
        ),
        assets: prev.assets.map((a) =>
          a.categoryId === editingCategory.id ? { ...a, categoryName: trimmed } : a
        ),
      }));
      setEditingCategory(null);
      setFeedback(`Category "${trimmed}" updated.`);
    } else {
      const newCat: AssetCategory = {
        id: generateUid('cat'),
        name: trimmed,
        description: catDesc.trim(),
        createdAt: new Date().toISOString(),
      };
      onUpdateDb((prev) => ({
        ...prev,
        categories: [...prev.categories, newCat],
      }));
      setFeedback(`Category "${trimmed}" created.`);
    }

    setCatName('');
    setCatDesc('');
    setCatError('');
  };

  const confirmDeleteCategory = () => {
    if (!deleteCategoryTarget) return;
    const inUse = db.assets.some((a) => a.categoryId === deleteCategoryTarget.id);
    if (inUse) {
      setCatError(
        `Cannot delete "${deleteCategoryTarget.name}" while assets are still assigned to it. Reassign or delete those assets first.`
      );
      setDeleteCategoryTarget(null);
      return;
    }
    const targetName = deleteCategoryTarget.name;
    onUpdateDb((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== deleteCategoryTarget.id),
    }));
    if (categoryFilter === deleteCategoryTarget.id) setCategoryFilter('all');
    setDeleteCategoryTarget(null);
    setFeedback(`Category "${targetName}" deleted.`);
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Asset Master Catalog ({db.assets.length} Items · {db.categories.length} Categories)
          </h2>
          <p className="text-xs text-slate-500">
            Standardized room fixed assets. Editing master defaults never deletes existing room inventory records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingCategory(null);
              setCatName('');
              setCatDesc('');
              setCatError('');
              setCategoryModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FolderPlus className="h-4 w-4" />
            <span>Manage Categories</span>
          </button>
          <button
            type="button"
            onClick={openAddAssetModal}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Asset</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search asset ID, code, or name..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="all">All Categories ({db.categories.length})</option>
          {db.categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
          aria-label="Filter by status"
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
        </select>
      </div>

      {/* Asset Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
          <span className="tabular-nums">
            Showing {filteredAssets.length} of {db.assets.length} fixed assets
          </span>
        </div>

        {filteredAssets.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Package className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-900">No Matching Assets</p>
            <p className="mt-1 text-xs text-slate-500">
              Adjust filters or add a custom fixed asset item.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">Asset ID</th>
                    <th className="px-4 py-3">Asset Code</th>
                    <th className="px-4 py-3">Asset Name</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Default Qty / Room</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAssets.map((asset) => (
                    <tr key={asset.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                        {asset.id}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                        {asset.assetCode}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{asset.name}</td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-600">
                        {asset.categoryName}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {asset.defaultQuantityPerRoom}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">
                        {asset.description || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleAssetStatus(asset)}
                          className={`text-xs font-medium whitespace-nowrap ${
                            asset.isActive
                              ? 'text-emerald-700 hover:text-emerald-900'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {asset.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditAssetModal(asset)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            aria-label={`Edit ${asset.name}`}
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteAssetTarget(asset)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${asset.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 md:hidden">
              {filteredAssets.map((asset) => (
                <div key={asset.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{asset.name}</p>
                      <p className="text-xs text-slate-500">
                        {asset.categoryName} · <span className="font-mono">{asset.assetCode}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditAssetModal(asset)}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded text-slate-500 hover:bg-slate-100"
                        aria-label={`Edit ${asset.name}`}
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteAssetTarget(asset)}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete ${asset.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {asset.description && (
                    <p className="text-xs text-slate-500">{asset.description}</p>
                  )}
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="font-mono text-slate-700 tabular-nums">
                      Default Qty / Room: <strong>{asset.defaultQuantityPerRoom}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleAssetStatus(asset)}
                      className={`min-h-[36px] px-2 font-semibold ${
                        asset.isActive ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {asset.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Asset Modal */}
      {assetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                {editingAsset ? `Edit Asset (${editingAsset.id})` : 'Add New Asset Item'}
              </h3>
              <button
                type="button"
                onClick={() => setAssetModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAsset} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Asset Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="e.g. FRN-007"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Asset Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Wardrobe Safe"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {db.categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Default Quantity Per Room *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={999}
                    value={formDefaultQty}
                    onChange={(e) => setFormDefaultQty(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Specification, size, or model details..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Active (included in new room inventory sheets)</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAssetModalOpen(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  {editingAsset ? 'Update Asset' : 'Create Asset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Categories Modal */}
      {categoryModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl rounded-lg border border-slate-200 bg-white p-6 shadow-xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">Manage Asset Categories</h3>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="mt-4 space-y-3 border-b border-slate-200 pb-4">
              {catError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {catError}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Category name (e.g. MINIBAR)"
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm uppercase focus:border-blue-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description"
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                {editingCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setCatName('');
                      setCatDesc('');
                      setCatError('');
                    }}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="submit"
                  className="rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  {editingCategory ? 'Update Category' : 'Add Category'}
                </button>
              </div>
            </form>

            <div className="mt-3 flex-1 overflow-y-auto divide-y divide-slate-100">
              {db.categories.map((cat) => {
                const count = db.assets.filter((a) => a.categoryId === cat.id).length;
                return (
                  <div key={cat.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">
                        {cat.name}{' '}
                        <span className="font-mono text-xs font-normal text-slate-500">
                          ({count} items)
                        </span>
                      </p>
                      <p className="truncate text-xs text-slate-500">{cat.description || '—'}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategory(cat);
                          setCatName(cat.name);
                          setCatDesc(cat.description);
                          setCatError('');
                        }}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        aria-label={`Edit ${cat.name}`}
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteCategoryTarget(cat)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteAssetTarget)}
        title={`Delete Asset "${deleteAssetTarget?.name}"?`}
        message="This will remove the asset from the Asset Master list. Existing saved room inventory records will be preserved."
        confirmLabel="Delete Asset"
        onConfirm={confirmDeleteAsset}
        onCancel={() => setDeleteAssetTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteCategoryTarget)}
        title={`Delete Category "${deleteCategoryTarget?.name}"?`}
        message="Are you sure you want to delete this asset category?"
        confirmLabel="Delete Category"
        onConfirm={confirmDeleteCategory}
        onCancel={() => setDeleteCategoryTarget(null)}
      />
    </div>
  );
};
