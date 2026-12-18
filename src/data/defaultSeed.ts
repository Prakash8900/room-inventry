import {
  AssetCategory,
  AssetCondition,
  AssetMasterItem,
  HotelInventoryDatabase,
  HotelSettings,
  InspectionRecord,
  Room,
  RoomInventoryRecord,
  RoomStatus,
  VerificationItemSnapshot,
  VerificationStatus,
} from '../types/inventory';

export const SCHEMA_VERSION = 3;

export const HOTEL_FLOORS = [1, 2, 3, 4, 5, 6] as const;

export const MP_BHAWAN_FLOOR_COUNTS: Record<number, number> = {
  1: 0,
  2: 26,
  3: 24,
  4: 23,
  5: 20,
  6: 11,
};

export function generateUid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export const DEFAULT_SETTINGS: HotelSettings = {
  hotelName: 'MP Bhawan',
  adminName: 'MP Bhawan Admin',
  roomTypes: ['Standard', 'Deluxe', 'Executive', 'Suite'],
  backupReminderDays: 7,
  lastBackupAt: null,
  backupReminderDismissedAt: null,
  targetRoomCapacity: 104,
};

const DEFAULT_CATEGORIES_RAW: Array<{ id: string; name: string; description: string }> = [
  { id: 'cat_furniture', name: 'FURNITURE', description: 'Core room furnishings and seating fixtures' },
  { id: 'cat_accessories', name: 'ROOM ACCESSORIES', description: 'Guest room convenience accessories and window fittings' },
  { id: 'cat_electronics', name: 'ELECTRONICS', description: 'Entertainment, communication, and remote control hardware' },
  { id: 'cat_electrical', name: 'ELECTRICAL', description: 'Climate, lighting, power distribution, and small appliances' },
  { id: 'cat_bathroom', name: 'BATHROOM', description: 'Sanitary, bathing, and washroom utility fixtures' },
  { id: 'cat_linen', name: 'LINEN', description: 'Bedding sheets, covers, blankets, and bath towels' },
];

const DEFAULT_ASSETS_RAW: Array<{
  id: string;
  code: string;
  name: string;
  categoryId: string;
  categoryName: string;
  qty: number;
  desc: string;
}> = [
  // FURNITURE
  { id: 'AST-001', code: 'FRN-001', name: 'Bed', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Standard hotel bed frame with headboard' },
  { id: 'AST-002', code: 'FRN-002', name: 'Mattress', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Orthopedic spring or foam guest mattress' },
  { id: 'AST-003', code: 'FRN-003', name: 'Pillow', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 2, desc: 'Hypoallergenic microfiber sleeping pillows' },
  { id: 'AST-004', code: 'FRN-004', name: 'Chair', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 2, desc: 'Upholstered study or lounge seating chair' },
  { id: 'AST-005', code: 'FRN-005', name: 'Table', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Writing desk or bedside utility table' },
  { id: 'AST-006', code: 'FRN-006', name: 'Sofa', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Guest room lounge sofa or loveseat' },

  // ROOM ACCESSORIES
  { id: 'AST-007', code: 'ACC-001', name: 'Hanger', categoryId: 'cat_accessories', categoryName: 'ROOM ACCESSORIES', qty: 6, desc: 'Wooden wardrobe coat and trouser hangers' },
  { id: 'AST-008', code: 'ACC-002', name: 'Luggage Rack', categoryId: 'cat_accessories', categoryName: 'ROOM ACCESSORIES', qty: 1, desc: 'Foldable suitcase stand with nylon straps' },
  { id: 'AST-009', code: 'ACC-003', name: 'Mirror', categoryId: 'cat_accessories', categoryName: 'ROOM ACCESSORIES', qty: 1, desc: 'Full-length or vanity wall-mounted mirror' },
  { id: 'AST-010', code: 'ACC-004', name: 'Dustbin', categoryId: 'cat_accessories', categoryName: 'ROOM ACCESSORIES', qty: 1, desc: 'Dry waste bedroom pedal or open bin' },
  { id: 'AST-011', code: 'ACC-005', name: 'Curtains', categoryId: 'cat_accessories', categoryName: 'ROOM ACCESSORIES', qty: 2, desc: 'Blackout and sheer window drapery panels' },

  // ELECTRONICS
  { id: 'AST-012', code: 'ELC-001', name: 'LED TV', categoryId: 'cat_electronics', categoryName: 'ELECTRONICS', qty: 1, desc: '43-inch hospitality smart LED television' },
  { id: 'AST-013', code: 'ELC-002', name: 'TV Remote', categoryId: 'cat_electronics', categoryName: 'ELECTRONICS', qty: 1, desc: 'Infrared remote control unit for room TV' },
  { id: 'AST-014', code: 'ELC-003', name: 'Set Top Box', categoryId: 'cat_electronics', categoryName: 'ELECTRONICS', qty: 1, desc: 'HD cable/IPTV receiver unit' },
  { id: 'AST-015', code: 'ELC-004', name: 'Set Top Box Remote', categoryId: 'cat_electronics', categoryName: 'ELECTRONICS', qty: 1, desc: 'Channel controller for set top box' },
  { id: 'AST-016', code: 'ELC-005', name: 'Telephone', categoryId: 'cat_electronics', categoryName: 'ELECTRONICS', qty: 1, desc: 'Intercom and front-desk landline handset' },

  // ELECTRICAL
  { id: 'AST-017', code: 'ELE-001', name: 'Fan', categoryId: 'cat_electrical', categoryName: 'ELECTRICAL', qty: 1, desc: 'Ceiling or wall-mounted circulation fan' },
  { id: 'AST-018', code: 'ELE-002', name: 'Air Conditioner', categoryId: 'cat_electrical', categoryName: 'ELECTRICAL', qty: 1, desc: 'Split inverter HVAC indoor and outdoor unit' },
  { id: 'AST-019', code: 'ELE-003', name: 'Kettle', categoryId: 'cat_electrical', categoryName: 'ELECTRICAL', qty: 1, desc: '1.2L stainless steel electric tea kettle' },
  { id: 'AST-020', code: 'ELE-004', name: 'LED Bulb', categoryId: 'cat_electrical', categoryName: 'ELECTRICAL', qty: 4, desc: 'Warm white 9W energy-efficient room bulbs' },
  { id: 'AST-021', code: 'ELE-005', name: 'Switch Board', categoryId: 'cat_electrical', categoryName: 'ELECTRICAL', qty: 3, desc: 'Modular bedside and main wall power panels' },

  // BATHROOM
  { id: 'AST-022', code: 'BTH-001', name: 'Bucket', categoryId: 'cat_bathroom', categoryName: 'BATHROOM', qty: 1, desc: '16L heavy-duty bath utility bucket' },
  { id: 'AST-023', code: 'BTH-002', name: 'Mug', categoryId: 'cat_bathroom', categoryName: 'BATHROOM', qty: 1, desc: '1L matching bathroom water mug' },
  { id: 'AST-024', code: 'BTH-003', name: 'Bathroom Dustbin', categoryId: 'cat_bathroom', categoryName: 'BATHROOM', qty: 1, desc: 'Covered stainless steel sanitary bin' },
  { id: 'AST-025', code: 'BTH-004', name: 'Shower', categoryId: 'cat_bathroom', categoryName: 'BATHROOM', qty: 1, desc: 'Overhead rain shower head and mixer' },

  // LINEN
  { id: 'AST-026', code: 'LIN-001', name: 'Bedsheet', categoryId: 'cat_linen', categoryName: 'LINEN', qty: 2, desc: '300-thread-count combed cotton flat sheet' },
  { id: 'AST-027', code: 'LIN-002', name: 'Pillow Cover', categoryId: 'cat_linen', categoryName: 'LINEN', qty: 2, desc: 'Matching cotton envelope pillowcases' },
  { id: 'AST-028', code: 'LIN-003', name: 'Blanket', categoryId: 'cat_linen', categoryName: 'LINEN', qty: 1, desc: 'All-season duvet or thermal fleece blanket' },
  { id: 'AST-029', code: 'LIN-004', name: 'Bath Towel', categoryId: 'cat_linen', categoryName: 'LINEN', qty: 2, desc: '550 GSM white cotton bath towels' },
  { id: 'AST-030', code: 'LIN-005', name: 'Hand Towel', categoryId: 'cat_linen', categoryName: 'LINEN', qty: 2, desc: '500 GSM cotton washbasin hand towels' },

  // ADDITIONAL FURNITURE
  { id: 'AST-031', code: 'FRN-007', name: '3 Seater Sofa', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Three-seater guest room sofa' },
  { id: 'AST-032', code: 'FRN-008', name: '2 Seater Sofa', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Two-seater loveseat sofa' },
  { id: 'AST-033', code: 'FRN-009', name: '1 Seater Sofa', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Single-seater lounge armchair sofa' },
  { id: 'AST-034', code: 'FRN-010', name: 'Study Chair', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Ergonomic desk study chair' },
  { id: 'AST-035', code: 'FRN-011', name: 'Study Table', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Writing and laptop study desk' },
  { id: 'AST-036', code: 'FRN-012', name: 'TV Drawer', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Under-TV media console and storage drawer' },
  { id: 'AST-037', code: 'FRN-013', name: 'Centre Table', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Coffee or centre lounge table' },
  { id: 'AST-038', code: 'FRN-014', name: 'Round Table', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 1, desc: 'Circular side or tea table' },
  { id: 'AST-039', code: 'FRN-015', name: 'Bedside Table', categoryId: 'cat_furniture', categoryName: 'FURNITURE', qty: 2, desc: 'Nightstand table beside the bed' },

  // DOORS, LOCKS & WALL DECOR
  { id: 'AST-040', code: 'ACC-006', name: 'Main Door', categoryId: 'cat_accessories', categoryName: 'ROOM ACCESSORIES', qty: 1, desc: 'Primary room entrance door leaf and frame' },
  { id: 'AST-041', code: 'ACC-007', name: 'Bedroom Door', categoryId: 'cat_accessories', categoryName: 'ROOM ACCESSORIES', qty: 1, desc: 'Interior bedroom partition door' },
  { id: 'AST-042', code: 'ACC-008', name: 'Main Door Lock', categoryId: 'cat_accessories', categoryName: 'ROOM ACCESSORIES', qty: 1, desc: 'Keycard or mortise security lock on main door' },
  { id: 'AST-043', code: 'ACC-009', name: 'Bedroom Door Lock', categoryId: 'cat_accessories', categoryName: 'ROOM ACCESSORIES', qty: 1, desc: 'Privacy latch and handle lock on bedroom door' },
  { id: 'AST-044', code: 'ACC-010', name: 'Painting', categoryId: 'cat_accessories', categoryName: 'ROOM ACCESSORIES', qty: 1, desc: 'Framed decorative wall artwork or painting' },

  // ADDITIONAL ELECTRICAL
  { id: 'AST-045', code: 'ELE-006', name: 'Bedside Lamp', categoryId: 'cat_electrical', categoryName: 'ELECTRICAL', qty: 2, desc: 'Nightstand reading and ambient lamp' },
];

export function createDefaultCategories(): AssetCategory[] {
  const now = new Date().toISOString();
  return DEFAULT_CATEGORIES_RAW.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    createdAt: now,
  }));
}

export function createDefaultAssets(): AssetMasterItem[] {
  const now = new Date().toISOString();
  return DEFAULT_ASSETS_RAW.map((a) => ({
    id: a.id,
    assetCode: a.code,
    name: a.name,
    categoryId: a.categoryId,
    categoryName: a.categoryName,
    defaultQuantityPerRoom: a.qty,
    description: a.desc,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  }));
}

export function createInitialSeedDatabase(): HotelInventoryDatabase {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);

  const categories = createDefaultCategories();
  const assets = createDefaultAssets();

  // MP Bhawan exact floor & room structure:
  // Floor 1: 0 rooms (Reception / Ground Floor - rooms can be added anytime)
  // Floor 2: 26 rooms (201-226)
  // Floor 3: 24 rooms (301-324)
  // Floor 4: 23 rooms (401-423)
  // Floor 5: 20 rooms (501-520)
  // Floor 6: 11 rooms (601-611)
  // Total: 104 rooms
  const rooms: Room[] = [];
  const roomTypes = ['Standard', 'Deluxe', 'Executive', 'Suite'];
  const statuses: RoomStatus[] = ['Available', 'Occupied', 'Available', 'Occupied', 'Available', 'Maintenance'];

  for (const floor of HOTEL_FLOORS) {
    const count = MP_BHAWAN_FLOOR_COUNTS[floor] || 0;
    for (let idx = 1; idx <= count; idx++) {
      const roomNum = `${floor}${idx.toString().padStart(2, '0')}`;
      const typeIdx =
        floor === 6
          ? idx <= 4
            ? 2
            : 3
          : idx <= Math.ceil(count * 0.5)
          ? 0
          : idx <= Math.ceil(count * 0.85)
          ? 1
          : 2;

      const status: RoomStatus =
        (floor === 2 && idx === 14) || (floor === 4 && idx === 9)
          ? 'Maintenance'
          : floor === 6 && idx === 11
          ? 'Out of Service'
          : statuses[(floor + idx) % statuses.length];

      rooms.push({
        id: `room_${roomNum}`,
        roomNumber: roomNum,
        floor,
        roomType: roomTypes[typeIdx],
        status,
        remarks:
          status === 'Maintenance'
            ? 'Scheduled fixture maintenance'
            : status === 'Out of Service'
            ? 'Deep renovation hold'
            : '',
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // Deterministic realistic inventory anomalies across specific rooms
  const anomalies: Record<string, Record<string, { actual: number; condition: AssetCondition; remarks: string }>> = {
    '204': {
      'AST-007': { actual: 4, condition: 'Good', remarks: '2 wooden hangers missing after checkout' },
      'AST-019': { actual: 1, condition: 'Damaged', remarks: 'Kettle lid hinge broken; needs replacement' },
    },
    '214': {
      'AST-018': { actual: 1, condition: 'Under Repair', remarks: 'AC compressor service in progress' },
      'AST-025': { actual: 1, condition: 'Damaged', remarks: 'Shower mixer leaking' },
    },
    '221': {
      'AST-013': { actual: 0, condition: 'Missing', remarks: 'TV Remote misplaced by previous guest' },
      'AST-020': { actual: 3, condition: 'Good', remarks: '1 ceiling LED bulb fused/missing' },
    },
    '306': {
      'AST-004': { actual: 1, condition: 'Under Repair', remarks: '1 desk chair sent to carpentry for leg repair' },
      'AST-007': { actual: 5, condition: 'Average', remarks: '1 hanger missing' },
    },
    '318': {
      'AST-015': { actual: 0, condition: 'Missing', remarks: 'Set Top Box Remote missing' },
      'AST-011': { actual: 2, condition: 'Damaged', remarks: 'Sheer curtain torn on left edge' },
    },
    '409': {
      'AST-012': { actual: 1, condition: 'Damaged', remarks: 'LED TV panel flicker reported' },
      'AST-024': { actual: 0, condition: 'Missing', remarks: 'Bathroom dustbin removed during cleaning' },
    },
    '417': {
      'AST-016': { actual: 1, condition: 'Under Repair', remarks: 'Intercom phone handset cord faulty' },
    },
    '508': {
      'AST-026': { actual: 1, condition: 'Average', remarks: '1 spare bedsheet missing from cupboard' },
    },
    '605': {
      'AST-029': { actual: 1, condition: 'Good', remarks: '1 bath towel short in linen count' },
    },
    '611': {
      'AST-006': { actual: 1, condition: 'Under Repair', remarks: 'Suite sofa upholstery re-stitching' },
      'AST-009': { actual: 1, condition: 'Damaged', remarks: 'Vanity mirror frame chipped' },
    },
  };

  const roomInventories: RoomInventoryRecord[] = [];
  const inspections: InspectionRecord[] = [];

  rooms.forEach((room, roomIdx) => {
    const roomAnomalies = anomalies[room.roomNumber] || {};
    const hasAnomaly = Object.keys(roomAnomalies).length > 0;

    let verStatus: VerificationStatus = 'Not Started';
    if (hasAnomaly) {
      verStatus = 'Issues Found';
    } else if (room.floor <= 3) {
      verStatus = roomIdx % 7 === 0 ? 'In Progress' : 'Completed';
    } else if (room.floor === 4) {
      verStatus = roomIdx % 2 === 0 ? 'Completed' : 'In Progress';
    } else if (room.floor === 5) {
      verStatus = roomIdx % 3 === 0 ? 'Completed' : 'Not Started';
    } else {
      verStatus = roomIdx % 2 === 0 ? 'Completed' : 'Not Started';
    }

    const inspectionDate =
      room.floor === 2 ? twoDaysAgo : room.floor <= 4 ? yesterday : today;

    const snapshotItems: VerificationItemSnapshot[] = [];

    assets.forEach((asset, assetIdx) => {
      const expectedQuantity =
        room.roomType === 'Suite' && asset.id === 'AST-003'
          ? 4
          : room.roomType === 'Suite' && asset.id === 'AST-001'
          ? 2
          : asset.defaultQuantityPerRoom;

      const anomaly = roomAnomalies[asset.id];
      const actualQuantity = anomaly ? anomaly.actual : expectedQuantity;
      const missingQuantity = Math.max(0, expectedQuantity - actualQuantity);
      const condition: AssetCondition = anomaly
        ? anomaly.condition
        : assetIdx % 5 === 0
        ? 'New'
        : assetIdx % 7 === 0
        ? 'Average'
        : 'Good';
      const remarks = anomaly ? anomaly.remarks : '';

      const verified =
        verStatus === 'Completed' || verStatus === 'Issues Found'
          ? true
          : verStatus === 'In Progress'
          ? assetIdx < 18
          : false;

      roomInventories.push({
        id: `inv_${room.id}_${asset.id}`,
        roomId: room.id,
        assetId: asset.id,
        assetCode: asset.assetCode,
        assetName: asset.name,
        categoryName: asset.categoryName,
        expectedQuantity,
        actualQuantity,
        missingQuantity,
        condition,
        remarks,
        lastUpdated: verStatus === 'Not Started' ? now : `${inspectionDate}T10:30:00.000Z`,
        verifiedInLastInspection: verified,
      });

      if (verStatus !== 'Not Started') {
        snapshotItems.push({
          assetId: asset.id,
          assetCode: asset.assetCode,
          assetName: asset.name,
          categoryName: asset.categoryName,
          expectedQuantity,
          actualQuantity,
          missingQuantity,
          condition,
          verified,
          remarks,
        });
      }
    });

    if (verStatus !== 'Not Started') {
      const verifiedItems = snapshotItems.filter((i) => i.verified).length;
      const totalItems = snapshotItems.length;
      const expectedTotal = snapshotItems.reduce((sum, i) => sum + i.expectedQuantity, 0);
      const actualTotal = snapshotItems.reduce((sum, i) => sum + i.actualQuantity, 0);
      const missingTotal = snapshotItems.reduce((sum, i) => sum + i.missingQuantity, 0);
      const damagedCount = snapshotItems.filter((i) => i.condition === 'Damaged').length;
      const underRepairCount = snapshotItems.filter((i) => i.condition === 'Under Repair').length;

      inspections.push({
        id: `insp_${room.roomNumber}_${inspectionDate}`,
        roomId: room.id,
        roomNumber: room.roomNumber,
        inspectionDate,
        inspectedBy: DEFAULT_SETTINGS.adminName,
        status: verStatus,
        completionPercentage: Math.round((verifiedItems / totalItems) * 100),
        totalItems,
        verifiedItems,
        expectedTotal,
        actualTotal,
        missingTotal,
        damagedCount,
        underRepairCount,
        overallRemarks:
          verStatus === 'Issues Found'
            ? 'Discrepancies or damaged assets logged during physical round.'
            : verStatus === 'In Progress'
            ? 'Partial inspection saved; remaining fixtures pending.'
            : 'All room fixed assets verified in satisfactory condition.',
        items: snapshotItems,
        createdAt: `${inspectionDate}T10:30:00.000Z`,
      });
    }
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: now,
    settings: { ...DEFAULT_SETTINGS },
    categories,
    assets,
    rooms,
    roomInventories,
    inspections,
  };
}
