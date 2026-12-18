import {
  createDefaultAssets,
  createDefaultCategories,
  createInitialSeedDatabase,
  DEFAULT_SETTINGS,
  generateUid,
  HOTEL_FLOORS,
  SCHEMA_VERSION,
} from '../data/defaultSeed';
import {
  AssetCondition,
  DashboardMetrics,
  HotelInventoryDatabase,
  InspectionRecord,
  RoomInventoryRecord,
  VerificationStatus,
} from '../types/inventory';

export const STORAGE_KEY = 'hotel_fixed_asset_inventory_db';
export const CORRUPTED_BACKUP_KEY = 'hotel_fixed_asset_corrupted_raw';

export interface LoadDatabaseResult {
  db: HotelInventoryDatabase;
  wasCorrupted: boolean;
  wasFreshSeed: boolean;
}

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  data?: HotelInventoryDatabase;
  summary?: {
    schemaVersion: number;
    hotelName: string;
    roomsCount: number;
    assetsCount: number;
    categoriesCount: number;
    inventoryRowsCount: number;
    inspectionsCount: number;
    exportedAt: string;
  };
}

export function migrateDatabase(raw: Partial<HotelInventoryDatabase>): HotelInventoryDatabase {
  const now = new Date().toISOString();

  // If upgrading from untouched Turn 1 sample seed ('Grand Meridian Hotel', schemaVersion 1, 60 default rooms),
  // seamlessly apply the requested MP Bhawan property layout. Otherwise preserve all user records intact!
  const isUntouchedV1Sample =
    (raw.schemaVersion || 1) === 1 &&
    raw.settings?.hotelName === 'Grand Meridian Hotel' &&
    Array.isArray(raw.rooms) &&
    raw.rooms.length === 60 &&
    raw.rooms[0]?.id === 'room_101';

  if (isUntouchedV1Sample) {
    const mpSeed = createInitialSeedDatabase();
    saveDatabase(mpSeed);
    return mpSeed;
  }

  const categories = Array.isArray(raw.categories) && raw.categories.length > 0
    ? raw.categories
    : createDefaultCategories();

  const defaultAssets = createDefaultAssets();
  let assets = Array.isArray(raw.assets) ? [...raw.assets] : defaultAssets;

  // Non-destructive v3 migration: append new default assets (AST-031..AST-045) if missing,
  // without overwriting or deleting any existing user-edited assets or room inventories.
  if ((raw.schemaVersion || 1) < 3 && Array.isArray(raw.assets)) {
    const existingIds = new Set(assets.map((a) => a.id));
    const existingNames = new Set(assets.map((a) => a.name.trim().toLowerCase()));
    const existingCodes = new Set(assets.map((a) => a.assetCode.trim().toLowerCase()));

    for (const defAsset of defaultAssets) {
      if (
        !existingIds.has(defAsset.id) &&
        !existingNames.has(defAsset.name.trim().toLowerCase()) &&
        !existingCodes.has(defAsset.assetCode.trim().toLowerCase())
      ) {
        assets.push(defAsset);
      }
    }
  }

  const rooms = Array.isArray(raw.rooms) ? raw.rooms : [];
  const roomInventories = Array.isArray(raw.roomInventories)
    ? raw.roomInventories.map((rec) => ({
        ...rec,
        missingQuantity: Math.max(0, (Number(rec.expectedQuantity) || 0) - (Number(rec.actualQuantity) || 0)),
      }))
    : [];
  const inspections = Array.isArray(raw.inspections) ? raw.inspections : [];

  const settings = {
    ...DEFAULT_SETTINGS,
    ...(raw.settings || {}),
    roomTypes:
      Array.isArray(raw.settings?.roomTypes) && raw.settings.roomTypes.length > 0
        ? raw.settings.roomTypes
        : DEFAULT_SETTINGS.roomTypes,
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: raw.updatedAt || now,
    settings,
    categories,
    assets,
    rooms,
    roomInventories,
    inspections,
  };
}

export function loadDatabase(): LoadDatabaseResult {
  try {
    const rawText = window.localStorage.getItem(STORAGE_KEY);
    if (!rawText) {
      const seeded = createInitialSeedDatabase();
      saveDatabase(seeded);
      return { db: seeded, wasCorrupted: false, wasFreshSeed: true };
    }

    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.rooms) || !Array.isArray(parsed.assets)) {
      throw new Error('Invalid database schema structure');
    }

    const migrated = migrateDatabase(parsed as Partial<HotelInventoryDatabase>);
    return { db: migrated, wasCorrupted: false, wasFreshSeed: false };
  } catch {
    try {
      const corruptRaw = window.localStorage.getItem(STORAGE_KEY);
      if (corruptRaw) {
        window.localStorage.setItem(CORRUPTED_BACKUP_KEY, corruptRaw);
      }
    } catch {
      // Ignore secondary storage errors
    }
    const fallback = createInitialSeedDatabase();
    saveDatabase(fallback);
    return { db: fallback, wasCorrupted: true, wasFreshSeed: false };
  }
}

export function saveDatabase(db: HotelInventoryDatabase): { ok: boolean; error?: string } {
  try {
    const payload: HotelInventoryDatabase = {
      ...db,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to save to browser LocalStorage.',
    };
  }
}

export function getStorageUsageKB(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || '';
    return Math.round((new Blob([raw]).size / 1024) * 10) / 10;
  } catch {
    return 0;
  }
}

/**
 * Returns the merged room-wise inventory for a room:
 * - Preserves all existing saved RoomInventoryRecord entries for that room (even if an Asset Master was edited or deactivated).
 * - Adds default rows (not yet saved until user saves, or ready for editing) for any active Asset Master items not yet in that room's saved records.
 */
export function getEffectiveRoomInventory(
  db: HotelInventoryDatabase,
  roomId: string
): Array<RoomInventoryRecord & { isSaved: boolean; isMasterInactive: boolean }> {
  const savedForRoom = db.roomInventories.filter((r) => r.roomId === roomId);
  const savedByAssetId = new Map(savedForRoom.map((r) => [r.assetId, r]));
  const masterById = new Map(db.assets.map((a) => [a.id, a]));
  const now = new Date().toISOString();

  const result: Array<RoomInventoryRecord & { isSaved: boolean; isMasterInactive: boolean }> = [];

  // First, include all saved records for this room (preserving historical expected/actual quantities & snapshots)
  for (const saved of savedForRoom) {
    const master = masterById.get(saved.assetId);
    result.push({
      ...saved,
      missingQuantity: Math.max(0, saved.expectedQuantity - saved.actualQuantity),
      isSaved: true,
      isMasterInactive: master ? !master.isActive : true,
    });
  }

  // Next, include any active assets from Asset Master that do not yet have a saved record in this room
  for (const asset of db.assets) {
    if (!asset.isActive) continue;
    if (!savedByAssetId.has(asset.id)) {
      result.push({
        id: generateUid('inv'),
        roomId,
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
        isSaved: false,
        isMasterInactive: false,
      });
    }
  }

  return result.sort((a, b) => {
    const catCmp = a.categoryName.localeCompare(b.categoryName);
    if (catCmp !== 0) return catCmp;
    return a.assetName.localeCompare(b.assetName);
  });
}

export function getLatestRoomInspectionMap(db: HotelInventoryDatabase): Map<string, InspectionRecord> {
  const map = new Map<string, InspectionRecord>();
  const sorted = [...db.inspections].sort((a, b) => {
    const dateCmp = b.inspectionDate.localeCompare(a.inspectionDate);
    if (dateCmp !== 0) return dateCmp;
    return b.createdAt.localeCompare(a.createdAt);
  });

  for (const insp of sorted) {
    if (!map.has(insp.roomId)) {
      map.set(insp.roomId, insp);
    }
  }
  return map;
}

export function computeDashboardMetrics(db: HotelInventoryDatabase): DashboardMetrics {
  const latestInspections = getLatestRoomInspectionMap(db);
  const activeAssets = db.assets.filter((a) => a.isActive);

  let totalExpectedQuantity = 0;
  let totalActualQuantity = 0;
  let missingItemsQuantity = 0;
  let missingItemsRows = 0;
  let damagedItemsQuantity = 0;
  let damagedItemsRows = 0;
  let underRepairItemsQuantity = 0;
  let underRepairItemsRows = 0;

  const conditionBreakdown: Record<AssetCondition, number> = {
    New: 0,
    Good: 0,
    Average: 0,
    Damaged: 0,
    Missing: 0,
    'Under Repair': 0,
  };

  // Compute inventory figures strictly across all existing rooms' effective saved inventory
  const savedByRoom = new Map<string, RoomInventoryRecord[]>();
  for (const rec of db.roomInventories) {
    const list = savedByRoom.get(rec.roomId) || [];
    list.push(rec);
    savedByRoom.set(rec.roomId, list);
  }

  for (const room of db.rooms) {
    const records = savedByRoom.get(room.id) || [];
    for (const rec of records) {
      const expected = Math.max(0, rec.expectedQuantity);
      const actual = Math.max(0, rec.actualQuantity);
      const missing = Math.max(0, expected - actual);

      totalExpectedQuantity += expected;
      totalActualQuantity += actual;

      if (missing > 0) {
        missingItemsQuantity += missing;
        missingItemsRows += 1;
      } else if (rec.condition === 'Missing') {
        missingItemsRows += 1;
      }

      if (rec.condition === 'Damaged') {
        damagedItemsQuantity += Math.max(1, actual);
        damagedItemsRows += 1;
      }

      if (rec.condition === 'Under Repair') {
        underRepairItemsQuantity += Math.max(1, actual);
        underRepairItemsRows += 1;
      }

      if (rec.condition in conditionBreakdown) {
        if (rec.condition === 'Missing') {
          conditionBreakdown.Missing += missing > 0 ? missing : expected;
        } else {
          conditionBreakdown[rec.condition] += actual;
          if (missing > 0) {
            conditionBreakdown.Missing += missing;
          }
        }
      }
    }
  }

  let verifiedRooms = 0;
  let notStartedRooms = 0;
  let inProgressRooms = 0;
  let issuesFoundRooms = 0;

  const floorMap = new Map<
    number,
    { floor: number; totalRooms: number; completed: number; issuesFound: number; inProgress: number; notStarted: number }
  >();

  for (const fl of HOTEL_FLOORS) {
    floorMap.set(fl, {
      floor: fl,
      totalRooms: 0,
      completed: 0,
      issuesFound: 0,
      inProgress: 0,
      notStarted: 0,
    });
  }

  for (const room of db.rooms) {
    const latest = latestInspections.get(room.id);
    const status: VerificationStatus = latest ? latest.status : 'Not Started';

    if (!floorMap.has(room.floor)) {
      floorMap.set(room.floor, {
        floor: room.floor,
        totalRooms: 0,
        completed: 0,
        issuesFound: 0,
        inProgress: 0,
        notStarted: 0,
      });
    }
    const fStat = floorMap.get(room.floor)!;
    fStat.totalRooms += 1;

    if (status === 'Completed') {
      verifiedRooms += 1;
      fStat.completed += 1;
    } else if (status === 'Issues Found') {
      issuesFoundRooms += 1;
      fStat.issuesFound += 1;
    } else if (status === 'In Progress') {
      inProgressRooms += 1;
      fStat.inProgress += 1;
    } else {
      notStartedRooms += 1;
      fStat.notStarted += 1;
    }
  }

  const pendingRooms = db.rooms.length - verifiedRooms;
  const floorStats = Array.from(floorMap.values()).sort((a, b) => a.floor - b.floor);

  return {
    totalRooms: db.rooms.length,
    totalAssetItems: db.assets.length,
    activeAssetItems: activeAssets.length,
    totalExpectedQuantity,
    totalActualQuantity,
    verifiedRooms,
    pendingRooms,
    notStartedRooms,
    inProgressRooms,
    issuesFoundRooms,
    missingItemsQuantity,
    missingItemsRows,
    damagedItemsQuantity,
    damagedItemsRows,
    underRepairItemsQuantity,
    underRepairItemsRows,
    conditionBreakdown,
    floorStats,
  };
}

export function validateBackupPayload(raw: unknown): BackupValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Backup file must be a valid JSON object.'] };
  }

  const obj = raw as Record<string, unknown>;

  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion < 1) {
    errors.push('Missing or invalid schemaVersion field.');
  }
  if (!Array.isArray(obj.rooms)) {
    errors.push('Missing "rooms" array.');
  }
  if (!Array.isArray(obj.assets)) {
    errors.push('Missing "assets" array.');
  }
  if (!Array.isArray(obj.categories)) {
    errors.push('Missing "categories" array.');
  }
  if (!Array.isArray(obj.roomInventories)) {
    errors.push('Missing "roomInventories" array.');
  }
  if (!Array.isArray(obj.inspections)) {
    errors.push('Missing "inspections" array.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const rooms = obj.rooms as Array<Record<string, unknown>>;
  const roomNumbers = new Set<string>();
  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    if (!r || typeof r.id !== 'string' || typeof r.roomNumber !== 'string' || !r.roomNumber.trim()) {
      errors.push(`Invalid room entry at index ${i}.`);
      break;
    }
    const key = r.roomNumber.trim().toLowerCase();
    if (roomNumbers.has(key)) {
      errors.push(`Duplicate room number detected in backup: ${r.roomNumber}`);
      break;
    }
    roomNumbers.add(key);
  }

  const assets = obj.assets as Array<Record<string, unknown>>;
  for (let i = 0; i < assets.length; i++) {
    const a = assets[i];
    if (!a || typeof a.id !== 'string' || typeof a.name !== 'string' || typeof a.assetCode !== 'string') {
      errors.push(`Invalid asset entry at index ${i}.`);
      break;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const migrated = migrateDatabase(obj as Partial<HotelInventoryDatabase>);
  return {
    valid: true,
    errors: [],
    data: migrated,
    summary: {
      schemaVersion: migrated.schemaVersion,
      hotelName: migrated.settings.hotelName,
      roomsCount: migrated.rooms.length,
      assetsCount: migrated.assets.length,
      categoriesCount: migrated.categories.length,
      inventoryRowsCount: migrated.roomInventories.length,
      inspectionsCount: migrated.inspections.length,
      exportedAt: migrated.updatedAt,
    },
  };
}
