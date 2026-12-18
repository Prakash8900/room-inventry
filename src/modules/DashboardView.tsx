import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  CheckCircle2,
  ClipboardCheck,
  Package,
  Wrench,
  XCircle,
} from 'lucide-react';
import { VerificationStatusTag } from '../components/StatusIndicator';
import { computeDashboardMetrics, getLatestRoomInspectionMap } from '../services/storageService';
import { AssetCondition, HotelInventoryDatabase, NavSection } from '../types/inventory';

interface DashboardViewProps {
  db: HotelInventoryDatabase;
  onNavigate: (section: NavSection, roomId?: string) => void;
}

const CONDITION_COLORS: Record<AssetCondition, { bar: string; hex: string; text: string }> = {
  New: { bar: 'bg-blue-600', hex: '#2563EB', text: 'text-blue-700' },
  Good: { bar: 'bg-emerald-600', hex: '#16A34A', text: 'text-emerald-700' },
  Average: { bar: 'bg-slate-500', hex: '#64748B', text: 'text-slate-700' },
  Damaged: { bar: 'bg-orange-500', hex: '#EA580C', text: 'text-orange-700' },
  'Under Repair': { bar: 'bg-amber-500', hex: '#D97706', text: 'text-amber-700' },
  Missing: { bar: 'bg-red-600', hex: '#DC2626', text: 'text-red-700' },
};

export const DashboardView: React.FC<DashboardViewProps> = ({ db, onNavigate }) => {
  const metrics = useMemo(() => computeDashboardMetrics(db), [db]);
  const latestInspections = useMemo(() => getLatestRoomInspectionMap(db), [db]);
  const [hoveredCondition, setHoveredCondition] = useState<AssetCondition | null>(null);
  const [hoveredVerSlice, setHoveredVerSlice] = useState<string | null>(null);

  const conditionList: AssetCondition[] = [
    'New',
    'Good',
    'Average',
    'Damaged',
    'Under Repair',
    'Missing',
  ];

  const totalConditionUnits = useMemo(
    () => conditionList.reduce((acc, c) => acc + metrics.conditionBreakdown[c], 0),
    [metrics]
  );

  // Build SVG Donut arcs for Room Verification Status
  const verificationSlices = useMemo(() => {
    const raw = [
      { key: 'Completed', label: 'Completed', value: metrics.verifiedRooms, color: '#16A34A' },
      { key: 'Issues Found', label: 'Issues Found', value: metrics.issuesFoundRooms, color: '#DC2626' },
      { key: 'In Progress', label: 'In Progress', value: metrics.inProgressRooms, color: '#D97706' },
      { key: 'Not Started', label: 'Not Started', value: metrics.notStartedRooms, color: '#CBD5E1' },
    ];
    const total = Math.max(1, metrics.totalRooms);
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let cumulative = 0;

    return raw.map((slice) => {
      const pct = slice.value / total;
      const dashLength = pct * circumference;
      const dashOffset = -cumulative * circumference;
      cumulative += pct;
      return {
        ...slice,
        percentage: Math.round(pct * 100),
        dashLength,
        dashOffset,
        circumference,
        radius,
      };
    });
  }, [metrics]);

  // Rooms needing attention (missing / damaged / under repair or Issues Found)
  const attentionRooms = useMemo(() => {
    const byRoom = new Map<
      string,
      { missing: number; damaged: number; underRepair: number }
    >();

    for (const rec of db.roomInventories) {
      const entry = byRoom.get(rec.roomId) || { missing: 0, damaged: 0, underRepair: 0 };
      if (rec.missingQuantity > 0) entry.missing += rec.missingQuantity;
      if (rec.condition === 'Damaged') entry.damaged += 1;
      if (rec.condition === 'Under Repair') entry.underRepair += 1;
      byRoom.set(rec.roomId, entry);
    }

    return db.rooms
      .map((room) => {
        const counts = byRoom.get(room.id) || { missing: 0, damaged: 0, underRepair: 0 };
        const latest = latestInspections.get(room.id);
        return {
          room,
          counts,
          verificationStatus: latest ? latest.status : ('Not Started' as const),
          lastDate: latest ? latest.inspectionDate : '—',
        };
      })
      .filter(
        (item) =>
          item.counts.missing > 0 ||
          item.counts.damaged > 0 ||
          item.counts.underRepair > 0 ||
          item.verificationStatus === 'Issues Found'
      )
      .sort((a, b) => a.room.roomNumber.localeCompare(b.room.roomNumber));
  }, [db.rooms, db.roomInventories, latestInspections]);

  const verificationPct =
    metrics.totalRooms > 0
      ? Math.round((metrics.verifiedRooms / metrics.totalRooms) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Primary KPI Grid - 100% live calculated */}
      <section aria-label="Key Inventory Metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Rooms</span>
            <BedDouble className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.totalRooms}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {metrics.floorStats.length} floors configured
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Asset Items</span>
            <Package className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.totalAssetItems}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {metrics.activeAssetItems} active in master
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Expected Quantity</span>
            <span className="font-mono text-xs text-slate-400">REQ</span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.totalExpectedQuantity.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">Total room-wise baseline</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Actual Quantity</span>
            <span className="font-mono text-xs text-emerald-600">ACT</span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.totalActualQuantity.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {metrics.totalExpectedQuantity > 0
              ? `${Math.round((metrics.totalActualQuantity / metrics.totalExpectedQuantity) * 100)}% fulfillment`
              : 'No expected items'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Verified Rooms</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {metrics.verifiedRooms}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {metrics.pendingRooms} pending · {verificationPct}% complete
          </p>
        </div>
      </section>

      {/* Secondary Exception Metrics Strip */}
      <section aria-label="Inspection Exceptions" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Rooms</span>
            <ClipboardCheck className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {metrics.pendingRooms}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {metrics.notStartedRooms} not started · {metrics.inProgressRooms} in progress · {metrics.issuesFoundRooms} issues
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-red-700">
            <span>Missing Items</span>
            <XCircle className="h-4 w-4 text-red-600" />
          </div>
          <p className="mt-2 font-mono text-xl font-semibold text-red-700 tabular-nums">
            {metrics.missingItemsQuantity}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Across {metrics.missingItemsRows} room asset entries
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-orange-700">
            <span>Damaged Items</span>
            <AlertTriangle className="h-4 w-4 text-orange-600" />
          </div>
          <p className="mt-2 font-mono text-xl font-semibold text-orange-700 tabular-nums">
            {metrics.damagedItemsQuantity}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Across {metrics.damagedItemsRows} room asset entries
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-amber-700">
            <span>Under Repair Items</span>
            <Wrench className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono text-xl font-semibold text-amber-700 tabular-nums">
            {metrics.underRepairItemsQuantity}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Across {metrics.underRepairItemsRows} room asset entries
          </p>
        </div>
      </section>

      {/* Visual Charts Section */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Chart 1: Asset Condition Distribution */}
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Asset Condition Distribution</h2>
              <p className="text-xs text-slate-500 tabular-nums">
                Total unit accounting across all saved room inventories ({totalConditionUnits.toLocaleString()} units)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              View Reports
            </button>
          </div>

          <div className="mt-5 space-y-3.5">
            {conditionList.map((condition) => {
              const count = metrics.conditionBreakdown[condition];
              const pct = totalConditionUnits > 0 ? (count / totalConditionUnits) * 100 : 0;
              const style = CONDITION_COLORS[condition];
              const isHighlighted = hoveredCondition === condition;

              return (
                <div
                  key={condition}
                  onMouseEnter={() => setHoveredCondition(condition)}
                  onMouseLeave={() => setHoveredCondition(null)}
                  className={`rounded-md px-2 py-1 transition-colors ${
                    isHighlighted ? 'bg-slate-50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className={`font-medium ${style.text}`}>{condition}</span>
                    <span className="font-mono text-slate-700 tabular-nums">
                      {count.toLocaleString()} units ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-sm bg-slate-100">
                    <div
                      className={`h-full transition-all duration-200 ${style.bar}`}
                      style={{ width: `${Math.max(count > 0 ? 1.5 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart 2: Room Verification Status & Floor Progress */}
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Room Verification Status</h2>
              <p className="text-xs text-slate-500 tabular-nums">
                Physical inspection coverage across {metrics.totalRooms} rooms
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('verification')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Inspect Rooms
            </button>
          </div>

          <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
            {/* SVG Donut Chart */}
            <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
              <svg viewBox="0 0 140 140" className="h-40 w-40 -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r="56"
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="16"
                />
                {verificationSlices.map((slice) => (
                  <circle
                    key={slice.key}
                    cx="70"
                    cy="70"
                    r={slice.radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={hoveredVerSlice === slice.key ? '19' : '16'}
                    strokeDasharray={`${slice.dashLength} ${slice.circumference}`}
                    strokeDashoffset={slice.dashOffset}
                    className="transition-all duration-150 cursor-pointer"
                    onMouseEnter={() => setHoveredVerSlice(slice.key)}
                    onMouseLeave={() => setHoveredVerSlice(null)}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {verificationPct}%
                </span>
                <span className="text-[11px] font-medium text-slate-500">Completed</span>
              </div>
            </div>

            {/* Legend & Floor Breakdown */}
            <div className="flex-1 w-full space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                {verificationSlices.map((slice) => (
                  <div
                    key={slice.key}
                    onMouseEnter={() => setHoveredVerSlice(slice.key)}
                    onMouseLeave={() => setHoveredVerSlice(null)}
                    className={`rounded-md border px-3 py-2 transition-colors ${
                      hoveredVerSlice === slice.key
                        ? 'border-slate-300 bg-slate-50'
                        : 'border-slate-100 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-xs"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="truncate">{slice.label}</span>
                    </div>
                    <p className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {slice.value} rooms ({slice.percentage}%)
                    </p>
                  </div>
                ))}
              </div>

              {/* Floor-by-floor stacked horizontal bars */}
              <div className="pt-2 border-t border-slate-100">
                <p className="mb-2 text-xs font-medium text-slate-600">Floor-wise Verification</p>
                <div className="space-y-2">
                  {metrics.floorStats.map((fs) => {
                    const t = Math.max(1, fs.totalRooms);
                    return (
                      <div key={fs.floor} className="flex items-center gap-3 text-xs">
                        <span className="w-14 shrink-0 font-mono text-slate-600 tabular-nums">
                          Floor {fs.floor}
                        </span>
                        <div className="flex h-2.5 flex-1 overflow-hidden rounded-sm bg-slate-100">
                          <div
                            className="bg-emerald-600"
                            style={{ width: `${(fs.completed / t) * 100}%` }}
                            title={`Completed: ${fs.completed}`}
                          />
                          <div
                            className="bg-red-600"
                            style={{ width: `${(fs.issuesFound / t) * 100}%` }}
                            title={`Issues Found: ${fs.issuesFound}`}
                          />
                          <div
                            className="bg-amber-500"
                            style={{ width: `${(fs.inProgress / t) * 100}%` }}
                            title={`In Progress: ${fs.inProgress}`}
                          />
                        </div>
                        <span className="w-12 shrink-0 text-right font-mono text-slate-500 tabular-nums">
                          {fs.completed}/{fs.totalRooms}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Rooms Requiring Attention Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Rooms Flagged for Action</h2>
            <p className="text-xs text-slate-500">
              Rooms with missing, damaged, or under-repair fixed assets requiring resolution
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
            {attentionRooms.length} rooms flagged
          </span>
        </div>

        {attentionRooms.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
            <p className="mt-2 text-sm font-medium text-slate-900">No Open Asset Discrepancies</p>
            <p className="mt-1 text-xs text-slate-500">
              All saved room inventory records report zero missing, damaged, or under-repair items.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Floor / Type</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3 text-right">Missing</th>
                  <th className="px-4 py-3 text-right">Damaged</th>
                  <th className="px-4 py-3 text-right">Under Repair</th>
                  <th className="px-4 py-3">Last Inspection</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attentionRooms.map(({ room, counts, verificationStatus, lastDate }) => (
                  <tr key={room.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                      {room.roomNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      Floor {room.floor} · {room.roomType}
                    </td>
                    <td className="px-4 py-3">
                      <VerificationStatusTag status={verificationStatus} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      <span className={counts.missing > 0 ? 'font-semibold text-red-700' : 'text-slate-400'}>
                        {counts.missing}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      <span className={counts.damaged > 0 ? 'font-semibold text-orange-700' : 'text-slate-400'}>
                        {counts.damaged}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      <span className={counts.underRepair > 0 ? 'font-semibold text-amber-700' : 'text-slate-400'}>
                        {counts.underRepair}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                      {lastDate}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onNavigate('inventory', room.id)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          Inventory
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('verification', room.id)}
                          className="inline-flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                        >
                          <span>Inspect</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
