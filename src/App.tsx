import { useCallback, useEffect, useMemo, useState } from 'react';
import { SidebarLayout } from './components/SidebarLayout';
import { AssetMasterView } from './modules/AssetMasterView';
import { BackupRestoreView } from './modules/BackupRestoreView';
import { DashboardView } from './modules/DashboardView';
import { PhysicalVerificationView } from './modules/PhysicalVerificationView';
import { ReportsView } from './modules/ReportsView';
import { RoomInventoryView } from './modules/RoomInventoryView';
import { RoomManagementView } from './modules/RoomManagementView';
import { SettingsView } from './modules/SettingsView';
import { loadDatabase, saveDatabase } from './services/storageService';
import { HotelInventoryDatabase, NavSection } from './types/inventory';

export default function App() {
  const [initialLoad] = useState(() => loadDatabase());
  const [db, setDb] = useState<HotelInventoryDatabase>(initialLoad.db);
  const [corruptedWarning, setCorruptedWarning] = useState<boolean>(initialLoad.wasCorrupted);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(
    () => initialLoad.db.rooms[0]?.id || ''
  );

  // Persist every state change directly to LocalStorage
  useEffect(() => {
    const res = saveDatabase(db);
    if (!res.ok) {
      setStorageError(res.error || 'Failed to persist data to LocalStorage.');
    } else {
      setStorageError(null);
    }
  }, [db]);

  // Keep selectedRoomId valid if rooms list changes
  useEffect(() => {
    if (db.rooms.length > 0 && !db.rooms.some((r) => r.id === selectedRoomId)) {
      setSelectedRoomId(db.rooms[0].id);
    }
  }, [db.rooms, selectedRoomId]);

  const handleUpdateDb = useCallback(
    (updater: (prev: HotelInventoryDatabase) => HotelInventoryDatabase) => {
      setDb((prev) => updater(prev));
    },
    []
  );

  const handleNavigate = useCallback((section: NavSection, roomId?: string) => {
    if (roomId) {
      setSelectedRoomId(roomId);
    }
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Backup reminder logic: show if never backed up or older than configured days, unless dismissed within last 24h
  const showBackupReminder = useMemo(() => {
    const now = Date.now();
    if (db.settings.backupReminderDismissedAt) {
      const dismissedAge = now - new Date(db.settings.backupReminderDismissedAt).getTime();
      if (dismissedAge < 24 * 60 * 60 * 1000) return false;
    }
    if (!db.settings.lastBackupAt) return true;
    const backupAgeDays =
      (now - new Date(db.settings.lastBackupAt).getTime()) / (1000 * 60 * 60 * 24);
    return backupAgeDays >= db.settings.backupReminderDays;
  }, [db.settings.lastBackupAt, db.settings.backupReminderDays, db.settings.backupReminderDismissedAt]);

  const handleDismissBackupReminder = () => {
    handleUpdateDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        backupReminderDismissedAt: new Date().toISOString(),
      },
    }));
  };

  const handleMarkBackupExported = () => {
    handleUpdateDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        lastBackupAt: new Date().toISOString(),
        backupReminderDismissedAt: null,
      },
    }));
  };

  return (
    <SidebarLayout
      hotelName={db.settings.hotelName}
      adminName={db.settings.adminName}
      activeSection={activeSection}
      onNavigate={(section) => handleNavigate(section)}
      showBackupReminder={showBackupReminder}
      onDismissBackupReminder={handleDismissBackupReminder}
      corruptedWarning={corruptedWarning}
      onDismissCorruptedWarning={() => setCorruptedWarning(false)}
      roomCount={db.rooms.length}
    >
      {storageError && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          Storage Warning: {storageError}
        </div>
      )}

      {activeSection === 'dashboard' && (
        <DashboardView db={db} onNavigate={handleNavigate} />
      )}

      {activeSection === 'rooms' && (
        <RoomManagementView
          db={db}
          onUpdateDb={handleUpdateDb}
          onNavigateToRoom={handleNavigate}
        />
      )}

      {activeSection === 'assets' && (
        <AssetMasterView db={db} onUpdateDb={handleUpdateDb} />
      )}

      {activeSection === 'inventory' && (
        <RoomInventoryView
          db={db}
          selectedRoomId={selectedRoomId}
          onSelectRoomId={setSelectedRoomId}
          onUpdateDb={handleUpdateDb}
          onNavigate={handleNavigate}
        />
      )}

      {activeSection === 'verification' && (
        <PhysicalVerificationView
          db={db}
          selectedRoomId={selectedRoomId}
          onSelectRoomId={setSelectedRoomId}
          onUpdateDb={handleUpdateDb}
        />
      )}

      {activeSection === 'reports' && <ReportsView db={db} />}

      {activeSection === 'backup' && (
        <BackupRestoreView
          db={db}
          onRestoreDb={(restored) => setDb(restored)}
          onMarkBackupExported={handleMarkBackupExported}
        />
      )}

      {activeSection === 'settings' && (
        <SettingsView
          db={db}
          onUpdateDb={handleUpdateDb}
          onReplaceDb={(next) => setDb(next)}
        />
      )}
    </SidebarLayout>
  );
}
