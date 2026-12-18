export type NavSection =
  | 'dashboard'
  | 'rooms'
  | 'assets'
  | 'inventory'
  | 'verification'
  | 'reports'
  | 'backup'
  | 'settings';

export type RoomStatus = 'Available' | 'Occupied' | 'Maintenance' | 'Out of Service';

export type AssetCondition =
  | 'New'
  | 'Good'
  | 'Average'
  | 'Damaged'
  | 'Missing'
  | 'Under Repair';

export type VerificationStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Completed'
  | 'Issues Found';

export interface Room {
  id: string;
  roomNumber: string;
  floor: number;
  roomType: string;
  status: RoomStatus;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssetCategory {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface AssetMasterItem {
  id: string;
  assetCode: string;
  name: string;
  categoryId: string;
  categoryName: string;
  defaultQuantityPerRoom: number;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RoomInventoryRecord {
  id: string;
  roomId: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  categoryName: string;
  expectedQuantity: number;
  actualQuantity: number;
  missingQuantity: number;
  condition: AssetCondition;
  remarks: string;
  lastUpdated: string;
  verifiedInLastInspection: boolean;
}

export interface VerificationItemSnapshot {
  assetId: string;
  assetCode: string;
  assetName: string;
  categoryName: string;
  expectedQuantity: number;
  actualQuantity: number;
  missingQuantity: number;
  condition: AssetCondition;
  verified: boolean;
  remarks: string;
}

export interface InspectionRecord {
  id: string;
  roomId: string;
  roomNumber: string;
  inspectionDate: string;
  inspectedBy: string;
  status: VerificationStatus;
  completionPercentage: number;
  totalItems: number;
  verifiedItems: number;
  expectedTotal: number;
  actualTotal: number;
  missingTotal: number;
  damagedCount: number;
  underRepairCount: number;
  overallRemarks: string;
  items: VerificationItemSnapshot[];
  createdAt: string;
}

export interface HotelSettings {
  hotelName: string;
  adminName: string;
  roomTypes: string[];
  backupReminderDays: number;
  lastBackupAt: string | null;
  backupReminderDismissedAt: string | null;
  targetRoomCapacity: number;
}

export interface HotelInventoryDatabase {
  schemaVersion: number;
  updatedAt: string;
  settings: HotelSettings;
  categories: AssetCategory[];
  assets: AssetMasterItem[];
  rooms: Room[];
  roomInventories: RoomInventoryRecord[];
  inspections: InspectionRecord[];
}

export interface DashboardMetrics {
  totalRooms: number;
  totalAssetItems: number;
  activeAssetItems: number;
  totalExpectedQuantity: number;
  totalActualQuantity: number;
  verifiedRooms: number;
  pendingRooms: number;
  notStartedRooms: number;
  inProgressRooms: number;
  issuesFoundRooms: number;
  missingItemsQuantity: number;
  missingItemsRows: number;
  damagedItemsQuantity: number;
  damagedItemsRows: number;
  underRepairItemsQuantity: number;
  underRepairItemsRows: number;
  conditionBreakdown: Record<AssetCondition, number>;
  floorStats: Array<{
    floor: number;
    totalRooms: number;
    completed: number;
    issuesFound: number;
    inProgress: number;
    notStarted: number;
  }>;
}

export type ReportType =
  | 'complete_register'
  | 'room_inventory'
  | 'missing_items'
  | 'damaged_items'
  | 'under_repair_items'
  | 'room_verification'
  | 'category_wise';
