import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ConditionTag } from '../components/StatusIndicator';
import { getEffectiveRoomInventory } from '../services/storageService';
import {
  AssetCondition,
  HotelInventoryDatabase,
  NavSection,
  RoomInventoryRecord,
} from '../types/inventory';

interface RoomInventoryViewProps {
  db: HotelInventoryDatabase;
  selectedRoomId: string;
  onSelectRoomId: (roomId: string) => void;
  onUpdateDb: (updater: (prev: HotelInventoryDatabase) => HotelInventoryDatabase) => void;
  onNavigate: (section: NavSection, roomId?: string) => void;
}

const CONDITION_OPTIONS: AssetCondition[] = [
  'New',
  'Good',
  'Average',
  'Damaged',
  'Missing',
  'Under Repair',
];

type DraftRow = RoomInventoryRecord & { isSaved: boolean; isMasterInactive: boolean };

export const RoomInventoryView: React.FC<RoomInventoryViewProps> = ({
  db,
  selectedRoomId,
  onSelectRoomId,
  onUpdateDb,
  onNavigate,
}) => {
  const sortedRooms = useMemo(
    () =>
      [...db.rooms].sort((a, b) =>
        a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })
      ),
    [db.rooms]
  );

  const activeRoom = useMemo(
    () => sortedRooms.find((r) => r.id === selectedRoomId) || sortedRooms[0] || null,
    [sortedRooms, selectedRoomId]
  );

  const [floorFilter, setFloorFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [draftRows, setDraftRows] = useState<DraftRow[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [removeRowTarget, setRemoveRowTarget] = useState<DraftRow | null>(null);

  useEffect(() => {
    if (!activeRoom) {
      setDraftRows([]);
      setIsDirty(false);
      return;
    }
    const merged = getEffectiveRoomInventory(db, activeRoom.id);
    setDraftRows(merged);
    setIsDirty(false);
    setValidationError(null);
  }, [activeRoom?.id, db.roomInventories, db.assets]);

  const roomsForSelector = useMemo(() => {
    if (floorFilter === 'all') return sortedRooms;
    return sortedRooms.filter((r) => String(r.floor) === floorFilter);
  }, [sortedRooms, floorFilter]);

  const uniqueFloors = useMemo(
    () => Array.from(new Set(sortedRooms.map((r) => r.floor))).sort((a, b) => a - b),
    [sortedRooms]
  );

  const uniqueCategoriesInDraft = useMemo(
    () => Array.from(new Set(draftRows.map((r) => r.categoryName))).sort(),
    [draftRows]
  );

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return draftRows.filter((row) => {
      if (categoryFilter !== 'all' && row.categoryName !== categoryFilter) return false;
      if (q) {
        return (
          row.assetName.toLowerCase().includes(q) ||
          row.assetCode.toLowerCase().includes(q) ||
          row.categoryName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [draftRows, categoryFilter, searchQuery]);

  const summary = useMemo(() => {
    let expectedTotal = 0;
    let actualTotal = 0;
    let missingTotal = 0;
    let damagedCount = 0;
    let underRepairCount = 0;

    for (const row of draftRows) {
      const exp = Math.max(0, row.expectedQuantity);
      const act = Math.max(0, row.actualQuantity);
      const miss = Math.max(0, exp - act);
      expectedTotal += exp;
      actualTotal += act;
      missingTotal += miss;
      if (row.condition === 'Damaged') damagedCount += 1;
      if (row.condition === 'Under Repair') underRepairCount += 1;
    }

    return {
      totalItems: draftRows.length,
      expectedTotal,
      actualTotal,
      missingTotal,
      damagedCount,
      underRepairCount,
    };
  }, [draftRows]);

  const updateRow = (assetId: string, patch: Partial<DraftRow>) => {
    setDraftRows((prev) =>
      prev.map((row) => {
        if (row.assetId !== assetId) return row;
        const next = { ...row, ...patch };
        const exp = Math.max(0, Number(next.expectedQuantity) || 0);
        const act = Math.max(0, Number(next.actualQuantity) || 0);
        next.expectedQuantity = exp;
        next.actualQuantity = act;
        next.missingQuantity = Math.max(0, exp - act);

        // Helpful condition coupling when user zeros actual quantity or restores full quantity
        if ('actualQuantity' in patch) {
          if (act === 0 && exp > 0 && ['New', 'Good', 'Average'].includes(row.condition)) {
            next.condition = 'Missing';
          } else if (act >= exp && row.condition === 'Missing') {
            next.condition = 'Good';
          }
        }
        return next;
      })
    );
    setIsDirty(true);
    setSaveMessage(null);
  };

  const resetRowToMaster = (row: DraftRow) => {
    const master = db.assets.find((a) => a.id === row.assetId);
    const defaultQty = master ? master.defaultQuantityPerRoom : row.expectedQuantity;
    updateRow(row.assetId, {
      expectedQuantity: defaultQty,
      actualQuantity: defaultQty,
      condition: 'Good',
      remarks: '',
    });
  };

  const handleSaveRoomInventory = () => {
    if (!activeRoom) return;

    for (const row of draftRows) {
      if (row.expectedQuantity < 0 || row.actualQuantity < 0 || isNaN(row.expectedQuantity) || isNaN(row.actualQuantity)) {
        setValidationError(`Invalid negative or empty quantity on "${row.assetName}".`);
        return;
      }
    }

    const now = new Date().toISOString();
    const cleanedForRoom: RoomInventoryRecord[] = draftRows.map((r) => ({
      id: r.id,
      roomId: activeRoom.id,
      assetId: r.assetId,
      assetCode: r.assetCode,
      assetName: r.assetName,
      categoryName: r.categoryName,
      expectedQuantity: r.expectedQuantity,
      actualQuantity: r.actualQuantity,
      missingQuantity: Math.max(0, r.expectedQuantity - r.actualQuantity),
      condition: r.condition,
      remarks: r.remarks.trim(),
      lastUpdated: now,
      verifiedInLastInspection: r.verifiedInLastInspection,
    }));

    onUpdateDb((prev) => ({
      ...prev,
      roomInventories: [
        ...prev.roomInventories.filter((inv) => inv.roomId !== activeRoom.id),
        ...cleanedForRoom,
      ],
    }));

    setIsDirty(false);
    setValidationError(null);
    setSaveMessage(`Room ${activeRoom.roomNumber} inventory saved (${cleanedForRoom.length} assets).`);
  };

  const handleRemoveSavedSnapshot = () => {
    if (!removeRowTarget || !activeRoom) return;
    const targetAssetId = removeRowTarget.assetId;
    onUpdateDb((prev) => ({
      ...prev,
      roomInventories: prev.roomInventories.filter(
        (inv) => !(inv.roomId === activeRoom.id && inv.assetId === targetAssetId)
      ),
    }));
    setDraftRows((prev) => prev.filter((r) => r.assetId !== targetAssetId));
    setRemoveRowTarget(null);
    setSaveMessage(`Removed obsolete asset snapshot "${removeRowTarget.assetName}" from Room ${activeRoom.roomNumber}.`);
  };

  const stepRoom = (delta: number) => {
    if (!activeRoom || sortedRooms.length === 0) return;
    const idx = sortedRooms.findIndex((r) => r.id === activeRoom.id);
    const nextIdx = (idx + delta + sortedRooms.length) % sortedRooms.length;
    onSelectRoomId(sortedRooms[nextIdx].id);
  };

  if (!activeRoom) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
        <p className="text-base font-semibold text-slate-900">No Rooms Registered</p>
        <p className="mt-1 text-sm text-slate-500">
          Add rooms in Room Management before recording room-wise asset inventory.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('rooms')}
          className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Go to Room Management
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Room Selector & Save Header */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Floor Filter
              </label>
              <select
                value={floorFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setFloorFilter(val);
                  const matching =
                    val === 'all'
                      ? sortedRooms
                      : sortedRooms.filter((r) => String(r.floor) === val);
                  if (matching.length > 0 && !matching.some((r) => r.id === activeRoom.id)) {
                    onSelectRoomId(matching[0].id);
                  }
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                <option value="all">All Floors</option>
                {uniqueFloors.map((fl) => (
                  <option key={fl} value={String(fl)}>
                    Floor {fl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Select Room Number
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => stepRoom(-1)}
                  className="rounded-md border border-slate-300 p-2 text-slate-600 hover:bg-slate-50"
                  aria-label="Previous room"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <select
                  value={activeRoom.id}
                  onChange={(e) => onSelectRoomId(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-semibold text-slate-900 focus:border-blue-600 focus:outline-none min-w-[190px]"
                >
                  {roomsForSelector.map((r) => (
                    <option key={r.id} value={r.id}>
                      Room {r.roomNumber} · Fl {r.floor} ({r.roomType})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => stepRoom(1)}
                  className="rounded-md border border-slate-300 p-2 text-slate-600 hover:bg-slate-50"
                  aria-label="Next room"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="hidden sm:block pl-2 border-l border-slate-200 text-xs text-slate-600">
              <p className="font-semibold text-slate-900">
                Room {activeRoom.roomNumber} · {activeRoom.roomType}
              </p>
              <p className="mt-0.5">
                Floor {activeRoom.floor} · Status: {activeRoom.status}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('verification', activeRoom.id)}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Inspect Room
            </button>
            <button
              type="button"
              onClick={handleSaveRoomInventory}
              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap ${
                isDirty
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : 'bg-blue-600/90 hover:bg-blue-700'
              }`}
            >
              <Save className="h-4 w-4" />
              <span>{isDirty ? 'Save Room Inventory *' : 'Save Room Inventory'}</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3 lg:grid-cols-6 text-xs">
          <div>
            <span className="text-slate-500">Asset Lines</span>
            <p className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
              {summary.totalItems}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Expected Qty</span>
            <p className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
              {summary.expectedTotal}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Actual Qty</span>
            <p className="mt-0.5 font-mono text-base font-semibold text-emerald-700 tabular-nums">
              {summary.actualTotal}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Auto Missing Qty</span>
            <p
              className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
                summary.missingTotal > 0 ? 'text-red-700' : 'text-slate-700'
              }`}
            >
              {summary.missingTotal}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Damaged Rows</span>
            <p
              className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
                summary.damagedCount > 0 ? 'text-orange-700' : 'text-slate-700'
              }`}
            >
              {summary.damagedCount}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Under Repair</span>
            <p
              className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
                summary.underRepairCount > 0 ? 'text-amber-700' : 'text-slate-700'
              }`}
            >
              {summary.underRepairCount}
            </p>
          </div>
        </div>
      </div>

      {/* Feedback & Errors */}
      {saveMessage && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <Check className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{saveMessage}</span>
        </div>
      )}

      {validationError && (
        <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter assets in this room..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="all">All Categories ({uniqueCategoriesInDraft.length})</option>
          {uniqueCategoriesInDraft.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Desktop Editable Table */}
      <div className="hidden md:block rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Asset Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Expected Qty</th>
                <th className="px-4 py-3 text-right">Actual Qty</th>
                <th className="px-4 py-3 text-right">Missing</th>
                <th className="px-4 py-3">Condition</th>
                <th className="px-4 py-3">Remarks</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.map((row) => (
                <tr
                  key={row.assetId}
                  className={
                    row.missingQuantity > 0 || row.condition === 'Missing'
                      ? 'bg-red-50/40'
                      : row.condition === 'Damaged'
                      ? 'bg-orange-50/40'
                      : 'hover:bg-slate-50/70'
                  }
                >
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-900">{row.assetName}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {row.assetCode}
                      {row.isMasterInactive && ' · Master Inactive/Archived'}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-xs font-medium text-slate-600">
                    {row.categoryName}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={row.expectedQuantity}
                      onChange={(e) =>
                        updateRow(row.assetId, {
                          expectedQuantity: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                        })
                      }
                      aria-label={`Expected quantity for ${row.assetName}`}
                      className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={row.actualQuantity}
                      onChange={(e) =>
                        updateRow(row.assetId, {
                          actualQuantity: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                        })
                      }
                      aria-label={`Actual quantity for ${row.assetName}`}
                      className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-sm tabular-nums">
                    {row.missingQuantity > 0 ? (
                      <span className="font-semibold text-red-700">{row.missingQuantity}</span>
                    ) : (
                      <span className="text-slate-400">0</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <select
                        value={row.condition}
                        onChange={(e) =>
                          updateRow(row.assetId, { condition: e.target.value as AssetCondition })
                        }
                        aria-label={`Condition for ${row.assetName}`}
                        className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                      >
                        {CONDITION_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="text"
                      value={row.remarks}
                      onChange={(e) => updateRow(row.assetId, { remarks: e.target.value })}
                      placeholder="Notes..."
                      className="w-full min-w-[140px] rounded border border-slate-300 bg-white px-2.5 py-1 text-xs focus:border-blue-600 focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => resetRowToMaster(row)}
                        title="Reset to Asset Master default"
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      {row.isMasterInactive && row.isSaved && (
                        <button
                          type="button"
                          onClick={() => setRemoveRowTarget(row)}
                          title="Remove archived asset from room"
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile-Friendly Card Inventory Editor */}
      <div className="space-y-3 md:hidden">
        {visibleRows.map((row) => (
          <div
            key={row.assetId}
            className={`rounded-lg border p-4 space-y-3 ${
              row.missingQuantity > 0 || row.condition === 'Missing'
                ? 'border-red-200 bg-red-50/30'
                : row.condition === 'Damaged'
                ? 'border-orange-200 bg-orange-50/30'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">{row.assetName}</p>
                <p className="text-xs text-slate-500">
                  {row.categoryName} · <span className="font-mono">{row.assetCode}</span>
                </p>
              </div>
              <ConditionTag condition={row.condition} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Expected Qty</label>
                <input
                  type="number"
                  min={0}
                  value={row.expectedQuantity}
                  onChange={(e) =>
                    updateRow(row.assetId, {
                      expectedQuantity: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                    })
                  }
                  className="w-full min-h-[44px] rounded border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">
                  Auto Missing:{' '}
                  <span
                    className={`font-mono font-semibold ${
                      row.missingQuantity > 0 ? 'text-red-700' : 'text-slate-700'
                    }`}
                  >
                    {row.missingQuantity}
                  </span>
                </label>
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() =>
                      updateRow(row.assetId, {
                        actualQuantity: Math.max(0, row.actualQuantity - 1),
                      })
                    }
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-l border border-slate-300 bg-slate-50 text-base font-semibold text-slate-700 active:bg-slate-200"
                    aria-label={`Decrease actual ${row.assetName}`}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={0}
                    value={row.actualQuantity}
                    onChange={(e) =>
                      updateRow(row.assetId, {
                        actualQuantity: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                      })
                    }
                    className="w-full min-h-[44px] border-y border-slate-300 bg-white px-1 py-2 text-center font-mono text-sm font-semibold tabular-nums"
                    aria-label={`Actual quantity for ${row.assetName}`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateRow(row.assetId, {
                        actualQuantity: row.actualQuantity + 1,
                      })
                    }
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-r border border-slate-300 bg-slate-50 text-base font-semibold text-slate-700 active:bg-slate-200"
                    aria-label={`Increase actual ${row.assetName}`}
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                value={row.condition}
                onChange={(e) =>
                  updateRow(row.assetId, { condition: e.target.value as AssetCondition })
                }
                className="min-h-[44px] rounded border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {CONDITION_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    Condition: {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={row.remarks}
                onChange={(e) => updateRow(row.assetId, { remarks: e.target.value })}
                placeholder="Remarks..."
                className="min-h-[44px] rounded border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Sticky Save Bar for Mobile & Long Tables */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <span className="text-xs text-slate-600 tabular-nums">
          Room {activeRoom.roomNumber} · {visibleRows.length} items shown
          {isDirty ? ' · Unsaved changes pending' : ' · Up to date'}
        </span>
        <button
          type="button"
          onClick={handleSaveRoomInventory}
          className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Save className="h-4 w-4" />
          <span>Save Room Inventory</span>
        </button>
      </div>

      <ConfirmDialog
        open={Boolean(removeRowTarget)}
        title={`Remove "${removeRowTarget?.assetName}" from Room ${activeRoom.roomNumber}?`}
        message="This asset is inactive or removed from Asset Master. Removing this snapshot deletes it from this room's inventory list."
        confirmLabel="Remove Snapshot"
        onConfirm={handleRemoveSavedSnapshot}
        onCancel={() => setRemoveRowTarget(null)}
      />
    </div>
  );
};
