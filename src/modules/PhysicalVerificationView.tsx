import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Eye,
  History,
  Square,
  X,
} from 'lucide-react';
import { ConditionTag, VerificationStatusTag } from '../components/StatusIndicator';
import { generateUid } from '../data/defaultSeed';
import {
  getEffectiveRoomInventory,
  getLatestRoomInspectionMap,
} from '../services/storageService';
import {
  AssetCondition,
  HotelInventoryDatabase,
  InspectionRecord,
  RoomInventoryRecord,
  VerificationItemSnapshot,
  VerificationStatus,
} from '../types/inventory';

interface PhysicalVerificationViewProps {
  db: HotelInventoryDatabase;
  selectedRoomId: string;
  onSelectRoomId: (roomId: string) => void;
  onUpdateDb: (updater: (prev: HotelInventoryDatabase) => HotelInventoryDatabase) => void;
}

const CONDITION_OPTIONS: AssetCondition[] = [
  'New',
  'Good',
  'Average',
  'Damaged',
  'Missing',
  'Under Repair',
];

const STATUS_OPTIONS: VerificationStatus[] = [
  'Not Started',
  'In Progress',
  'Completed',
  'Issues Found',
];

export const PhysicalVerificationView: React.FC<PhysicalVerificationViewProps> = ({
  db,
  selectedRoomId,
  onSelectRoomId,
  onUpdateDb,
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

  const latestInspectionMap = useMemo(() => getLatestRoomInspectionMap(db), [db]);

  const [inspectionDate, setInspectionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [inspectedBy, setInspectedBy] = useState(db.settings.adminName);
  const [overallRemarks, setOverallRemarks] = useState('');
  const [statusOverride, setStatusOverride] = useState<VerificationStatus | 'auto'>('auto');
  const [checklist, setChecklist] = useState<VerificationItemSnapshot[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [viewingSnapshot, setViewingSnapshot] = useState<InspectionRecord | null>(null);

  useEffect(() => {
    if (!activeRoom) {
      setChecklist([]);
      return;
    }
    const effective = getEffectiveRoomInventory(db, activeRoom.id);
    const latest = latestInspectionMap.get(activeRoom.id);

    setChecklist(
      effective.map((rec) => ({
        assetId: rec.assetId,
        assetCode: rec.assetCode,
        assetName: rec.assetName,
        categoryName: rec.categoryName,
        expectedQuantity: rec.expectedQuantity,
        actualQuantity: rec.actualQuantity,
        missingQuantity: rec.missingQuantity,
        condition: rec.condition,
        verified: rec.verifiedInLastInspection,
        remarks: rec.remarks,
      }))
    );
    setOverallRemarks(latest?.overallRemarks || '');
    setStatusOverride('auto');
  }, [activeRoom?.id, db.roomInventories, db.assets, latestInspectionMap]);

  const inspectionStats = useMemo(() => {
    const totalItems = checklist.length;
    const verifiedItems = checklist.filter((i) => i.verified).length;
    const completionPercentage =
      totalItems > 0 ? Math.round((verifiedItems / totalItems) * 100) : 0;

    const expectedTotal = checklist.reduce((s, i) => s + i.expectedQuantity, 0);
    const actualTotal = checklist.reduce((s, i) => s + i.actualQuantity, 0);
    const missingTotal = checklist.reduce((s, i) => s + i.missingQuantity, 0);
    const damagedCount = checklist.filter((i) => i.condition === 'Damaged').length;
    const underRepairCount = checklist.filter((i) => i.condition === 'Under Repair').length;
    const missingCondCount = checklist.filter((i) => i.condition === 'Missing').length;

    const hasIssues =
      missingTotal > 0 || damagedCount > 0 || underRepairCount > 0 || missingCondCount > 0;

    let suggestedStatus: VerificationStatus = 'Not Started';
    if (verifiedItems === 0) {
      suggestedStatus = hasIssues ? 'Issues Found' : 'Not Started';
    } else if (verifiedItems < totalItems) {
      suggestedStatus = hasIssues ? 'Issues Found' : 'In Progress';
    } else {
      suggestedStatus = hasIssues ? 'Issues Found' : 'Completed';
    }

    return {
      totalItems,
      verifiedItems,
      completionPercentage,
      expectedTotal,
      actualTotal,
      missingTotal,
      damagedCount,
      underRepairCount,
      suggestedStatus,
    };
  }, [checklist]);

  const effectiveStatus: VerificationStatus =
    statusOverride === 'auto' ? inspectionStats.suggestedStatus : statusOverride;

  const roomHistory = useMemo(() => {
    if (!activeRoom) return [];
    return db.inspections
      .filter((i) => i.roomId === activeRoom.id)
      .sort((a, b) => {
        const d = b.inspectionDate.localeCompare(a.inspectionDate);
        return d !== 0 ? d : b.createdAt.localeCompare(a.createdAt);
      });
  }, [db.inspections, activeRoom]);

  const updateItem = (assetId: string, patch: Partial<VerificationItemSnapshot>) => {
    setChecklist((prev) =>
      prev.map((item) => {
        if (item.assetId !== assetId) return item;
        const next = { ...item, ...patch };
        next.actualQuantity = Math.max(0, Number(next.actualQuantity) || 0);
        next.missingQuantity = Math.max(0, next.expectedQuantity - next.actualQuantity);

        if ('actualQuantity' in patch) {
          if (
            next.actualQuantity === 0 &&
            next.expectedQuantity > 0 &&
            ['New', 'Good', 'Average'].includes(item.condition)
          ) {
            next.condition = 'Missing';
          } else if (next.actualQuantity >= next.expectedQuantity && item.condition === 'Missing') {
            next.condition = 'Good';
          }
          next.verified = true;
        }
        if ('condition' in patch) {
          next.verified = true;
        }
        return next;
      })
    );
    setSavedNotice(null);
  };

  const setAllVerified = (verified: boolean) => {
    setChecklist((prev) => prev.map((item) => ({ ...item, verified })));
    setSavedNotice(null);
  };

  const handleSaveInspection = () => {
    if (!activeRoom) return;
    const now = new Date().toISOString();

    const newInspection: InspectionRecord = {
      id: generateUid('insp'),
      roomId: activeRoom.id,
      roomNumber: activeRoom.roomNumber,
      inspectionDate,
      inspectedBy: inspectedBy.trim() || db.settings.adminName,
      status: effectiveStatus,
      completionPercentage: inspectionStats.completionPercentage,
      totalItems: inspectionStats.totalItems,
      verifiedItems: inspectionStats.verifiedItems,
      expectedTotal: inspectionStats.expectedTotal,
      actualTotal: inspectionStats.actualTotal,
      missingTotal: inspectionStats.missingTotal,
      damagedCount: inspectionStats.damagedCount,
      underRepairCount: inspectionStats.underRepairCount,
      overallRemarks: overallRemarks.trim(),
      items: checklist.map((item) => ({ ...item })),
      createdAt: now,
    };

    // Sync current room inventories with verified inspection values
    const existingMap = new Map(
      db.roomInventories
        .filter((r) => r.roomId === activeRoom.id)
        .map((r) => [r.assetId, r])
    );

    const updatedRoomInventory: RoomInventoryRecord[] = checklist.map((item) => {
      const prevRec = existingMap.get(item.assetId);
      return {
        id: prevRec ? prevRec.id : generateUid('inv'),
        roomId: activeRoom.id,
        assetId: item.assetId,
        assetCode: item.assetCode,
        assetName: item.assetName,
        categoryName: item.categoryName,
        expectedQuantity: item.expectedQuantity,
        actualQuantity: item.actualQuantity,
        missingQuantity: item.missingQuantity,
        condition: item.condition,
        remarks: item.remarks.trim(),
        lastUpdated: now,
        verifiedInLastInspection: item.verified,
      };
    });

    onUpdateDb((prev) => ({
      ...prev,
      inspections: [newInspection, ...prev.inspections],
      roomInventories: [
        ...prev.roomInventories.filter((r) => r.roomId !== activeRoom.id),
        ...updatedRoomInventory,
      ],
    }));

    setSavedNotice(
      `Verification saved for Room ${activeRoom.roomNumber} (${effectiveStatus} · ${inspectionStats.completionPercentage}% complete).`
    );
  };

  if (!activeRoom) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
        <p className="text-base font-semibold text-slate-900">No Rooms Available</p>
        <p className="mt-1 text-sm text-slate-500">
          Add rooms in Room Management before conducting physical verification.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Inspection Control Panel */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Room to Inspect
            </label>
            <select
              value={activeRoom.id}
              onChange={(e) => onSelectRoomId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {sortedRooms.map((r) => {
                const st = latestInspectionMap.get(r.id)?.status || 'Not Started';
                return (
                  <option key={r.id} value={r.id}>
                    Room {r.roomNumber} · {r.roomType} ({st})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Inspection Date
            </label>
            <input
              type="date"
              value={inspectionDate}
              onChange={(e) => setInspectionDate(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Inspector Name
            </label>
            <input
              type="text"
              value={inspectedBy}
              onChange={(e) => setInspectedBy(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Verification Status
            </label>
            <select
              value={statusOverride}
              onChange={(e) =>
                setStatusOverride(e.target.value as VerificationStatus | 'auto')
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="auto">Auto ({inspectionStats.suggestedStatus})</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Completion Progress Bar & Bulk Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="flex-1 min-w-[220px]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700">
                Inspection Completion ({inspectionStats.verifiedItems} / {inspectionStats.totalItems} assets checked)
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {inspectionStats.completionPercentage}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-sm bg-slate-100">
              <div
                className={`h-full transition-all duration-200 ${
                  effectiveStatus === 'Issues Found'
                    ? 'bg-red-600'
                    : inspectionStats.completionPercentage === 100
                    ? 'bg-emerald-600'
                    : 'bg-blue-600'
                }`}
                style={{ width: `${inspectionStats.completionPercentage}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAllVerified(true)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Verify All
            </button>
            <button
              type="button"
              onClick={() => setAllVerified(false)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Uncheck All
            </button>
            <button
              type="button"
              onClick={handleSaveInspection}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <ClipboardCheck className="h-4 w-4" />
              <span>Save Inspection</span>
            </button>
          </div>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Checklist Table (Desktop) */}
      <div className="hidden md:block rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3 w-12 text-center">Verified</th>
                <th className="px-4 py-3">Asset</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Expected</th>
                <th className="px-4 py-3 text-right">Actual</th>
                <th className="px-4 py-3 text-right">Missing</th>
                <th className="px-4 py-3">Condition</th>
                <th className="px-4 py-3">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {checklist.map((item) => (
                <tr
                  key={item.assetId}
                  className={
                    item.verified
                      ? 'bg-emerald-50/25'
                      : 'hover:bg-slate-50/70'
                  }
                >
                  <td className="px-4 py-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => updateItem(item.assetId, { verified: !item.verified })}
                      className="inline-flex items-center justify-center rounded p-1 text-slate-600 hover:bg-slate-100"
                      aria-label={`Mark ${item.assetName} as physically verified`}
                    >
                      {item.verified ? (
                        <CheckSquare className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Square className="h-5 w-5 text-slate-400" />
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-slate-900">{item.assetName}</p>
                    <p className="font-mono text-[11px] text-slate-500">{item.assetCode}</p>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{item.categoryName}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                    {item.expectedQuantity}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={item.actualQuantity}
                      onChange={(e) =>
                        updateItem(item.assetId, {
                          actualQuantity: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                        })
                      }
                      className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    <span
                      className={
                        item.missingQuantity > 0 ? 'font-semibold text-red-700' : 'text-slate-400'
                      }
                    >
                      {item.missingQuantity}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <select
                      value={item.condition}
                      onChange={(e) =>
                        updateItem(item.assetId, {
                          condition: e.target.value as AssetCondition,
                        })
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                    >
                      {CONDITION_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="text"
                      value={item.remarks}
                      onChange={(e) => updateItem(item.assetId, { remarks: e.target.value })}
                      placeholder="Inspection note..."
                      className="w-full min-w-[140px] rounded border border-slate-300 bg-white px-2.5 py-1 text-xs focus:border-blue-600 focus:outline-none"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Checklist Cards */}
      <div className="space-y-3 md:hidden">
        {checklist.map((item) => (
          <div
            key={item.assetId}
            className={`rounded-lg border p-4 space-y-3 ${
              item.verified
                ? 'border-emerald-200 bg-emerald-50/25'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => updateItem(item.assetId, { verified: !item.verified })}
                className="flex min-h-[44px] flex-1 items-center gap-2.5 text-left"
              >
                {item.verified ? (
                  <CheckSquare className="h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <Square className="h-5 w-5 shrink-0 text-slate-400" />
                )}
                <div>
                  <p className="font-semibold text-slate-900">{item.assetName}</p>
                  <p className="text-xs text-slate-500">
                    {item.categoryName} · {item.assetCode}
                  </p>
                </div>
              </button>
              <ConditionTag condition={item.condition} />
            </div>

            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="shrink-0">
                <span className="text-slate-500">Expected:</span>{' '}
                <span className="font-mono font-semibold text-slate-800 tabular-nums">
                  {item.expectedQuantity}
                </span>
                <span className="mx-1.5 text-slate-300">·</span>
                <span className="text-slate-500">Missing:</span>{' '}
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    item.missingQuantity > 0 ? 'text-red-700' : 'text-slate-600'
                  }`}
                >
                  {item.missingQuantity}
                </span>
              </div>

              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() =>
                    updateItem(item.assetId, {
                      actualQuantity: Math.max(0, item.actualQuantity - 1),
                    })
                  }
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-l border border-slate-300 bg-slate-50 text-base font-semibold text-slate-700 active:bg-slate-200"
                  aria-label={`Decrease actual ${item.assetName}`}
                >
                  −
                </button>
                <input
                  type="number"
                  min={0}
                  value={item.actualQuantity}
                  onChange={(e) =>
                    updateItem(item.assetId, {
                      actualQuantity: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                    })
                  }
                  className="w-14 min-h-[44px] border-y border-slate-300 bg-white px-1 py-1.5 text-center font-mono text-sm font-semibold tabular-nums"
                  aria-label={`Actual quantity for ${item.assetName}`}
                />
                <button
                  type="button"
                  onClick={() =>
                    updateItem(item.assetId, {
                      actualQuantity: item.actualQuantity + 1,
                    })
                  }
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-r border border-slate-300 bg-slate-50 text-base font-semibold text-slate-700 active:bg-slate-200"
                  aria-label={`Increase actual ${item.assetName}`}
                >
                  +
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <select
                value={item.condition}
                onChange={(e) =>
                  updateItem(item.assetId, { condition: e.target.value as AssetCondition })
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
                value={item.remarks}
                onChange={(e) => updateItem(item.assetId, { remarks: e.target.value })}
                placeholder="Inspection remarks..."
                className="min-h-[44px] rounded border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Overall Inspection Remarks & Save */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <label className="block text-xs font-semibold text-slate-700">
          Overall Room Inspection Remarks
        </label>
        <textarea
          rows={2}
          value={overallRemarks}
          onChange={(e) => setOverallRemarks(e.target.value)}
          placeholder="Summary notes for Room inspection log..."
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-slate-500 tabular-nums">
            Expected: {inspectionStats.expectedTotal} · Actual: {inspectionStats.actualTotal} · Missing:{' '}
            {inspectionStats.missingTotal}
          </div>
          <button
            type="button"
            onClick={handleSaveInspection}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <ClipboardCheck className="h-4 w-4" />
            <span>Save Inspection Record</span>
          </button>
        </div>
      </div>

      {/* Room Inspection History */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">
              Inspection History — Room {activeRoom.roomNumber} ({roomHistory.length})
            </h3>
          </div>
        </div>

        {roomHistory.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-slate-500">
            No saved physical inspections recorded for Room {activeRoom.roomNumber} yet.
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Inspector</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Completion</th>
                    <th className="px-4 py-3 text-right">Missing</th>
                    <th className="px-4 py-3 text-right">Damaged / Repair</th>
                    <th className="px-4 py-3">Remarks</th>
                    <th className="px-4 py-3 text-right">Snapshot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roomHistory.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-900 tabular-nums">
                        {rec.inspectionDate}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{rec.inspectedBy}</td>
                      <td className="px-4 py-3">
                        <VerificationStatusTag status={rec.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {rec.completionPercentage}% ({rec.verifiedItems}/{rec.totalItems})
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        <span className={rec.missingTotal > 0 ? 'font-semibold text-red-700' : 'text-slate-500'}>
                          {rec.missingTotal}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                        {rec.damagedCount} / {rec.underRepairCount}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">
                        {rec.overallRemarks || '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setViewingSnapshot(rec)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 md:hidden">
              {roomHistory.map((rec) => (
                <div key={rec.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {rec.inspectionDate} · {rec.completionPercentage}%
                    </span>
                    <VerificationStatusTag status={rec.status} />
                  </div>
                  <p className="text-xs text-slate-600 tabular-nums">
                    Inspector: {rec.inspectedBy} · Missing: {rec.missingTotal} · Damaged: {rec.damagedCount}
                  </p>
                  {rec.overallRemarks && (
                    <p className="text-xs text-slate-500">{rec.overallRemarks}</p>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewingSnapshot(rec)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>View Full Snapshot</span>
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Historical Inspection Snapshot Modal */}
      {viewingSnapshot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Room {viewingSnapshot.roomNumber} Inspection Snapshot ({viewingSnapshot.inspectionDate})
                </h3>
                <p className="text-xs text-slate-500">
                  Inspector: {viewingSnapshot.inspectedBy} · Status: {viewingSnapshot.status} · Completion:{' '}
                  {viewingSnapshot.completionPercentage}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingSnapshot(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {viewingSnapshot.overallRemarks && (
                <p className="mb-4 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <span className="font-semibold">Remarks:</span> {viewingSnapshot.overallRemarks}
                </p>
              )}
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="px-3 py-2">Asset</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2 text-right">Expected</th>
                    <th className="px-3 py-2 text-right">Actual</th>
                    <th className="px-3 py-2 text-right">Missing</th>
                    <th className="px-3 py-2">Condition</th>
                    <th className="px-3 py-2">Verified</th>
                    <th className="px-3 py-2">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewingSnapshot.items.map((item) => (
                    <tr key={item.assetId}>
                      <td className="px-3 py-2 font-medium text-slate-900">{item.assetName}</td>
                      <td className="px-3 py-2 text-slate-600">{item.categoryName}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {item.expectedQuantity}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {item.actualQuantity}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-red-700">
                        {item.missingQuantity}
                      </td>
                      <td className="px-3 py-2">
                        <ConditionTag condition={item.condition} />
                      </td>
                      <td className="px-3 py-2">{item.verified ? 'Yes' : 'No'}</td>
                      <td className="px-3 py-2 text-slate-500">{item.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
