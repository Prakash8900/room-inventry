import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  HardDrive,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  BackupValidationResult,
  getStorageUsageKB,
  validateBackupPayload,
} from '../services/storageService';
import { HotelInventoryDatabase } from '../types/inventory';
import { exportJsonFile } from '../utils/exportUtils';

interface BackupRestoreViewProps {
  db: HotelInventoryDatabase;
  onRestoreDb: (restored: HotelInventoryDatabase) => void;
  onMarkBackupExported: () => void;
}

export const BackupRestoreView: React.FC<BackupRestoreViewProps> = ({
  db,
  onRestoreDb,
  onMarkBackupExported,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [validationResult, setValidationResult] = useState<BackupValidationResult | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const storageKB = getStorageUsageKB();

  const handleExportBackup = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `hotel-asset-backup-${dateStamp}.json`;
    exportJsonFile(db, filename);
    onMarkBackupExported();
    setStatusMessage(`Backup exported to "${filename}" and backup timestamp updated.`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFileName(file.name);
    setStatusMessage(null);

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const result = validateBackupPayload(parsed);
        setValidationResult(result);
      } catch {
        setValidationResult({
          valid: false,
          errors: ['Selected file is not valid JSON syntax.'],
        });
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = () => {
    if (!validationResult?.valid || !validationResult.data) return;
    onRestoreDb(validationResult.data);
    setConfirmRestoreOpen(false);
    setStatusMessage(
      `Restored backup from "${selectedFileName}" (${validationResult.summary?.roomsCount} rooms, ${validationResult.summary?.inventoryRowsCount} inventory records).`
    );
    setValidationResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Storage Overview Card */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Browser LocalStorage Data Summary
              </h2>
              <p className="text-xs text-slate-500">
                Schema Version {db.schemaVersion} · All records persist automatically in this browser
              </p>
            </div>
          </div>

          <div className="text-right text-xs">
            <p className="font-mono font-semibold text-slate-900 tabular-nums">
              {storageKB} KB stored
            </p>
            <p className="text-slate-500">
              Last backup:{' '}
              {db.settings.lastBackupAt
                ? new Date(db.settings.lastBackupAt).toLocaleString()
                : 'Never exported'}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5 text-xs">
          <div className="rounded-md bg-slate-50 p-3">
            <span className="text-slate-500">Rooms</span>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {db.rooms.length}
            </p>
          </div>
          <div className="rounded-md bg-slate-50 p-3">
            <span className="text-slate-500">Asset Master</span>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {db.assets.length}
            </p>
          </div>
          <div className="rounded-md bg-slate-50 p-3">
            <span className="text-slate-500">Categories</span>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {db.categories.length}
            </p>
          </div>
          <div className="rounded-md bg-slate-50 p-3">
            <span className="text-slate-500">Room Inventory Rows</span>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {db.roomInventories.length}
            </p>
          </div>
          <div className="rounded-md bg-slate-50 p-3">
            <span className="text-slate-500">Inspection Logs</span>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {db.inspections.length}
            </p>
          </div>
        </div>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Export & Import Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Export JSON Backup */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 text-slate-900">
              <FileJson className="h-5 w-5 text-blue-600" />
              <h3 className="text-base font-semibold">Export JSON Backup</h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Download a complete portable snapshot of your hotel rooms, asset master catalog,
              categories, room-wise inventory records, physical inspection history, and settings.
            </p>
            <ul className="mt-4 space-y-1.5 text-xs text-slate-500">
              <li>• Includes schema version metadata for safe future upgrades</li>
              <li>• Can be restored on any browser or workstation</li>
              <li>• Recommended every {db.settings.backupReminderDays} days or after major audits</li>
            </ul>
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Download className="h-4 w-4" />
              <span>Download Full JSON Backup</span>
            </button>
          </div>
        </div>

        {/* Import & Restore JSON Backup */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-slate-900">
            <Upload className="h-5 w-5 text-slate-700" />
            <h3 className="text-base font-semibold">Import & Restore Backup</h3>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Select a previously exported <span className="font-mono text-xs">.json</span> backup file.
            The system validates schema integrity and duplicate records before allowing a restore.
          </p>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-md file:border file:border-slate-300 file:bg-slate-50 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-100"
            />
          </div>

          {validationResult && !validationResult.valid && (
            <div className="rounded-md border border-red-200 bg-red-50 p-4 text-xs text-red-800 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 text-red-600" />
                <span>Backup Validation Failed</span>
              </div>
              {validationResult.errors.map((err, i) => (
                <p key={i}>• {err}</p>
              ))}
            </div>
          )}

          {validationResult && validationResult.valid && validationResult.summary && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Valid Backup File Ready to Restore</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
                <div>Hotel: {validationResult.summary.hotelName}</div>
                <div>Schema v{validationResult.summary.schemaVersion}</div>
                <div className="font-mono">Rooms: {validationResult.summary.roomsCount}</div>
                <div className="font-mono">Assets: {validationResult.summary.assetsCount}</div>
                <div className="font-mono">
                  Inventory Rows: {validationResult.summary.inventoryRowsCount}
                </div>
                <div className="font-mono">
                  Inspections: {validationResult.summary.inspectionsCount}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmRestoreOpen(true)}
                className="rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Restore This Backup
              </button>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmRestoreOpen}
        title="Restore Backup Data?"
        message={`Restoring "${selectedFileName}" will replace your current browser LocalStorage data with the validated backup contents. Export your current data first if needed.`}
        confirmLabel="Confirm Restore"
        variant="primary"
        onConfirm={handleConfirmRestore}
        onCancel={() => setConfirmRestoreOpen(false)}
      />
    </div>
  );
};
