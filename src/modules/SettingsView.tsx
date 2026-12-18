import React, { useState } from 'react';
import { Check, Plus, RefreshCw, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  createDefaultAssets,
  createDefaultCategories,
  createInitialSeedDatabase,
  DEFAULT_SETTINGS,
  generateUid,
  SCHEMA_VERSION,
} from '../data/defaultSeed';
import { HotelInventoryDatabase, RoomInventoryRecord } from '../types/inventory';

interface SettingsViewProps {
  db: HotelInventoryDatabase;
  onUpdateDb: (updater: (prev: HotelInventoryDatabase) => HotelInventoryDatabase) => void;
  onReplaceDb: (next: HotelInventoryDatabase) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  db,
  onUpdateDb,
  onReplaceDb,
}) => {
  const [hotelName, setHotelName] = useState(db.settings.hotelName);
  const [adminName, setAdminName] = useState(db.settings.adminName);
  const [capacity, setCapacity] = useState(String(db.settings.targetRoomCapacity));
  const [reminderDays, setReminderDays] = useState(String(db.settings.backupReminderDays));
  const [roomTypes, setRoomTypes] = useState<string[]>(db.settings.roomTypes);
  const [newRoomType, setNewRoomType] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [resetSeedConfirm, setResetSeedConfirm] = useState(false);
  const [clearAllConfirm, setClearAllConfirm] = useState(false);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedCap = Math.max(1, Math.min(500, parseInt(capacity, 10) || 60));
    const parsedDays = Math.max(1, Math.min(90, parseInt(reminderDays, 10) || 7));

    onUpdateDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        hotelName: hotelName.trim() || DEFAULT_SETTINGS.hotelName,
        adminName: adminName.trim() || DEFAULT_SETTINGS.adminName,
        targetRoomCapacity: parsedCap,
        backupReminderDays: parsedDays,
        roomTypes: roomTypes.length > 0 ? roomTypes : DEFAULT_SETTINGS.roomTypes,
      },
    }));
    setSavedMsg('Hotel configuration settings saved to LocalStorage.');
  };

  const handleAddRoomType = () => {
    const trimmed = newRoomType.trim();
    if (!trimmed) return;
    if (roomTypes.some((t) => t.toLowerCase() === trimmed.toLowerCase())) return;
    setRoomTypes((prev) => [...prev, trimmed]);
    setNewRoomType('');
  };

  const handleSyncActiveDefaultsToAllRooms = () => {
    const now = new Date().toISOString();
    let addedCount = 0;

    onUpdateDb((prev) => {
      const existingKeys = new Set(
        prev.roomInventories.map((r) => `${r.roomId}::${r.assetId}`)
      );
      const newRecords: RoomInventoryRecord[] = [];
      const activeAssets = prev.assets.filter((a) => a.isActive);

      for (const room of prev.rooms) {
        for (const asset of activeAssets) {
          const key = `${room.id}::${asset.id}`;
          if (!existingKeys.has(key)) {
            addedCount += 1;
            newRecords.push({
              id: generateUid('inv'),
              roomId: room.id,
              assetId: asset.id,
              assetCode: asset.assetCode,
              assetName: asset.name,
              categoryName: asset.categoryName,
              expectedQuantity: asset.defaultQuantityPerRoom,
              actualQuantity: asset.defaultQuantityPerRoom,
              missingQuantity: 0,
              condition: 'Good',
              remarks: '',
              lastUpdated: now,
              verifiedInLastInspection: false,
            });
          }
        }
      }

      return {
        ...prev,
        roomInventories: [...prev.roomInventories, ...newRecords],
      };
    });

    setSavedMsg(
      addedCount > 0
        ? `Synchronized ${addedCount} missing room asset lines without altering existing saved records.`
        : 'All rooms already have inventory records for every active asset.'
    );
  };

  const handleResetToSampleSeed = () => {
    const fresh = createInitialSeedDatabase();
    onReplaceDb(fresh);
    setHotelName(fresh.settings.hotelName);
    setAdminName(fresh.settings.adminName);
    setCapacity(String(fresh.settings.targetRoomCapacity));
    setReminderDays(String(fresh.settings.backupReminderDays));
    setRoomTypes(fresh.settings.roomTypes);
    setResetSeedConfirm(false);
    setSavedMsg('Restored MP Bhawan default 6-floor, 104-room dataset.');
  };

  const handleClearToBlankHotel = () => {
    const now = new Date().toISOString();
    const blank: HotelInventoryDatabase = {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: now,
      settings: {
        ...db.settings,
        hotelName: hotelName.trim() || DEFAULT_SETTINGS.hotelName,
        adminName: adminName.trim() || DEFAULT_SETTINGS.adminName,
      },
      categories: createDefaultCategories(),
      assets: createDefaultAssets(),
      rooms: [],
      roomInventories: [],
      inspections: [],
    };
    onReplaceDb(blank);
    setClearAllConfirm(false);
    setSavedMsg(
      'Cleared all rooms, room inventories, and inspection logs while retaining default Asset Master items.'
    );
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {savedMsg && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-600" />
            <span>{savedMsg}</span>
          </div>
          <button type="button" onClick={() => setSavedMsg(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Property & Admin Configuration */}
      <form onSubmit={handleSaveSettings} className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">Property & Admin Preferences</h2>
          <p className="text-xs text-slate-500">
            Configure hotel identity, default inspector name, and room classifications
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Hotel Name</label>
            <input
              type="text"
              required
              value={hotelName}
              onChange={(e) => setHotelName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Default Admin / Inspector Name
            </label>
            <input
              type="text"
              required
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Target Hotel Room Capacity (50–100)
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Backup Reminder Interval (Days)
            </label>
            <input
              type="number"
              min={1}
              max={90}
              value={reminderDays}
              onChange={(e) => setReminderDays(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Room Types Editor */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-2">
            Configured Room Types
          </label>
          <div className="flex flex-wrap gap-2 mb-3">
            {roomTypes.map((rt) => (
              <div
                key={rt}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                <span>{rt}</span>
                {roomTypes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setRoomTypes((prev) => prev.filter((t) => t !== rt))}
                    className="text-slate-400 hover:text-red-600"
                    aria-label={`Remove ${rt}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="flex gap-2 max-w-sm">
            <input
              type="text"
              value={newRoomType}
              onChange={(e) => setNewRoomType(e.target.value)}
              placeholder="Add room type (e.g. Family)"
              className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddRoomType}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Save className="h-4 w-4" />
            <span>Save Settings</span>
          </button>
        </div>
      </form>

      {/* Bulk Asset Sync & Data Reset */}
      <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">Data Maintenance</h2>
          <p className="text-xs text-slate-500">
            Bulk-initialize room assets or reset local storage datasets
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
          <div>
            <p className="text-sm font-medium text-slate-900">
              Sync Active Asset Master Defaults to All Rooms
            </p>
            <p className="text-xs text-slate-500">
              Creates default inventory rows for rooms missing newly added active assets without overwriting existing room records.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSyncActiveDefaultsToAllRooms}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sync Room Assets</span>
          </button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
          <div>
            <p className="text-sm font-medium text-slate-900">Load MP Bhawan Default Layout (104 Rooms)</p>
            <p className="text-xs text-slate-500">
              Restores MP Bhawan across Floors 1–6 (F2: 26, F3: 24, F4: 23, F5: 20, F6: 11) with 45 default assets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResetSeedConfirm(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Load MP Bhawan Data</span>
          </button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-red-700">Clear Rooms & Inspection Data</p>
            <p className="text-xs text-slate-500">
              Removes all rooms, room inventory records, and inspection history while keeping the 45 default Asset Master items.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setClearAllConfirm(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Property Data</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={resetSeedConfirm}
        title="Reset to MP Bhawan Default Layout?"
        message="This will overwrite your current rooms, inventories, and inspection history with the MP Bhawan 6-floor, 104-room default dataset."
        confirmLabel="Reset MP Bhawan Data"
        onConfirm={handleResetToSampleSeed}
        onCancel={() => setResetSeedConfirm(false)}
      />

      <ConfirmDialog
        open={clearAllConfirm}
        title="Clear All Rooms & Inventory Records?"
        message="This will permanently delete all rooms, room inventory rows, and physical inspection history from browser LocalStorage. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Clear All Data"
        onConfirm={handleClearToBlankHotel}
        onCancel={() => setClearAllConfirm(false)}
      />
    </div>
  );
};
