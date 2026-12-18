import React, { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
} from 'lucide-react';
import { getLatestRoomInspectionMap } from '../services/storageService';
import { HotelInventoryDatabase, ReportType } from '../types/inventory';
import {
  exportToCsv,
  exportToExcelCompatible,
  exportToPdf,
} from '../utils/exportUtils';

interface ReportsViewProps {
  db: HotelInventoryDatabase;
}

const REPORT_TABS: Array<{ id: ReportType; label: string; description: string }> = [
  {
    id: 'complete_register',
    label: 'Complete Asset Register',
    description: 'Consolidated hotel fixed asset ledger across all registered rooms',
  },
  {
    id: 'room_inventory',
    label: 'Room-wise Inventory',
    description: 'Itemized room inventory breakdown with expected, actual, and condition data',
  },
  {
    id: 'missing_items',
    label: 'Missing Items',
    description: 'All room asset entries with missing quantities or missing condition status',
  },
  {
    id: 'damaged_items',
    label: 'Damaged Items',
    description: 'Fixed assets flagged in Damaged condition requiring replacement or repair',
  },
  {
    id: 'under_repair_items',
    label: 'Under Repair Items',
    description: 'Fixed assets currently undergoing maintenance or workshop repair',
  },
  {
    id: 'room_verification',
    label: 'Room Verification',
    description: 'Physical inspection status, completion percentage, and latest audit dates per room',
  },
  {
    id: 'category_wise',
    label: 'Category-wise Assets',
    description: 'Summary totals grouped by asset category across the entire property',
  },
];

export const ReportsView: React.FC<ReportsViewProps> = ({ db }) => {
  const [activeReport, setActiveReport] = useState<ReportType>('complete_register');
  const [searchQuery, setSearchQuery] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const roomMap = useMemo(() => new Map(db.rooms.map((r) => [r.id, r])), [db.rooms]);
  const latestInspections = useMemo(() => getLatestRoomInspectionMap(db), [db]);

  const sortedRooms = useMemo(
    () =>
      [...db.rooms].sort((a, b) =>
        a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })
      ),
    [db.rooms]
  );

  const uniqueCategoryNames = useMemo(
    () =>
      Array.from(
        new Set([
          ...db.categories.map((c) => c.name),
          ...db.roomInventories.map((r) => r.categoryName),
        ])
      ).sort(),
    [db.categories, db.roomInventories]
  );

  const matchesDateRange = (isoDate: string | undefined) => {
    if (!dateFrom && !dateTo) return true;
    if (!isoDate) return false;
    const day = isoDate.slice(0, 10);
    if (dateFrom && day < dateFrom) return false;
    if (dateTo && day > dateTo) return false;
    return true;
  };

  // Filtered base room inventory records
  const filteredInventory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.roomInventories.filter((rec) => {
      const room = roomMap.get(rec.roomId);
      if (!room) return false;
      if (roomFilter !== 'all' && rec.roomId !== roomFilter) return false;
      if (categoryFilter !== 'all' && rec.categoryName !== categoryFilter) return false;
      if (!matchesDateRange(rec.lastUpdated)) return false;

      if (q) {
        const match =
          room.roomNumber.toLowerCase().includes(q) ||
          rec.assetName.toLowerCase().includes(q) ||
          rec.assetCode.toLowerCase().includes(q) ||
          rec.categoryName.toLowerCase().includes(q) ||
          rec.remarks.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [db.roomInventories, roomMap, roomFilter, categoryFilter, dateFrom, dateTo, searchQuery]);

  // Build tabular dataset { headers, rows } for active report
  const reportTable = useMemo((): {
    headers: string[];
    rows: Array<Array<string | number>>;
  } => {
    const q = searchQuery.trim().toLowerCase();

    switch (activeReport) {
      case 'complete_register': {
        const byAsset = new Map<
          string,
          {
            code: string;
            name: string;
            category: string;
            roomsTracked: Set<string>;
            expected: number;
            actual: number;
            missing: number;
            damagedRows: number;
            repairRows: number;
            status: string;
          }
        >();

        for (const asset of db.assets) {
          if (categoryFilter !== 'all' && asset.categoryName !== categoryFilter) continue;
          if (
            q &&
            !asset.name.toLowerCase().includes(q) &&
            !asset.assetCode.toLowerCase().includes(q) &&
            !asset.categoryName.toLowerCase().includes(q)
          ) {
            continue;
          }
          byAsset.set(asset.id, {
            code: asset.assetCode,
            name: asset.name,
            category: asset.categoryName,
            roomsTracked: new Set(),
            expected: 0,
            actual: 0,
            missing: 0,
            damagedRows: 0,
            repairRows: 0,
            status: asset.isActive ? 'Active' : 'Inactive',
          });
        }

        for (const rec of filteredInventory) {
          let entry = byAsset.get(rec.assetId);
          if (!entry) {
            entry = {
              code: rec.assetCode,
              name: rec.assetName,
              category: rec.categoryName,
              roomsTracked: new Set(),
              expected: 0,
              actual: 0,
              missing: 0,
              damagedRows: 0,
              repairRows: 0,
              status: 'Archived',
            };
            byAsset.set(rec.assetId, entry);
          }
          entry.roomsTracked.add(rec.roomId);
          entry.expected += rec.expectedQuantity;
          entry.actual += rec.actualQuantity;
          entry.missing += Math.max(0, rec.expectedQuantity - rec.actualQuantity);
          if (rec.condition === 'Damaged') entry.damagedRows += 1;
          if (rec.condition === 'Under Repair') entry.repairRows += 1;
        }

        const rows = Array.from(byAsset.values())
          .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
          .map((e) => [
            e.code,
            e.name,
            e.category,
            e.status,
            e.roomsTracked.size,
            e.expected,
            e.actual,
            e.missing,
            e.damagedRows,
            e.repairRows,
          ]);

        return {
          headers: [
            'Asset Code',
            'Asset Name',
            'Category',
            'Master Status',
            'Rooms',
            'Total Expected',
            'Total Actual',
            'Missing Qty',
            'Damaged Entries',
            'Under Repair Entries',
          ],
          rows,
        };
      }

      case 'room_inventory': {
        const sorted = [...filteredInventory].sort((a, b) => {
          const rA = roomMap.get(a.roomId)?.roomNumber || '';
          const rB = roomMap.get(b.roomId)?.roomNumber || '';
          const cmp = rA.localeCompare(rB, undefined, { numeric: true });
          return cmp !== 0 ? cmp : a.assetName.localeCompare(b.assetName);
        });

        return {
          headers: [
            'Room No',
            'Floor',
            'Asset Code',
            'Asset Name',
            'Category',
            'Expected',
            'Actual',
            'Missing',
            'Condition',
            'Last Updated',
            'Remarks',
          ],
          rows: sorted.map((rec) => {
            const room = roomMap.get(rec.roomId);
            return [
              room?.roomNumber || '—',
              room ? `Floor ${room.floor}` : '—',
              rec.assetCode,
              rec.assetName,
              rec.categoryName,
              rec.expectedQuantity,
              rec.actualQuantity,
              Math.max(0, rec.expectedQuantity - rec.actualQuantity),
              rec.condition,
              rec.lastUpdated.slice(0, 10),
              rec.remarks || '—',
            ];
          }),
        };
      }

      case 'missing_items': {
        const missing = filteredInventory
          .filter((r) => r.missingQuantity > 0 || r.condition === 'Missing')
          .sort((a, b) => {
            const rA = roomMap.get(a.roomId)?.roomNumber || '';
            const rB = roomMap.get(b.roomId)?.roomNumber || '';
            return rA.localeCompare(rB, undefined, { numeric: true });
          });

        return {
          headers: [
            'Room No',
            'Floor',
            'Asset Code',
            'Asset Name',
            'Category',
            'Expected',
            'Actual',
            'Missing Qty',
            'Last Updated',
            'Remarks',
          ],
          rows: missing.map((rec) => {
            const room = roomMap.get(rec.roomId);
            const missingQty = Math.max(0, rec.expectedQuantity - rec.actualQuantity);
            return [
              room?.roomNumber || '—',
              room ? `Floor ${room.floor}` : '—',
              rec.assetCode,
              rec.assetName,
              rec.categoryName,
              rec.expectedQuantity,
              rec.actualQuantity,
              missingQty,
              rec.lastUpdated.slice(0, 10),
              rec.remarks || '—',
            ];
          }),
        };
      }

      case 'damaged_items': {
        const damaged = filteredInventory
          .filter((r) => r.condition === 'Damaged')
          .sort((a, b) => {
            const rA = roomMap.get(a.roomId)?.roomNumber || '';
            const rB = roomMap.get(b.roomId)?.roomNumber || '';
            return rA.localeCompare(rB, undefined, { numeric: true });
          });

        return {
          headers: [
            'Room No',
            'Floor',
            'Asset Code',
            'Asset Name',
            'Category',
            'Actual Qty',
            'Condition',
            'Last Updated',
            'Remarks',
          ],
          rows: damaged.map((rec) => {
            const room = roomMap.get(rec.roomId);
            return [
              room?.roomNumber || '—',
              room ? `Floor ${room.floor}` : '—',
              rec.assetCode,
              rec.assetName,
              rec.categoryName,
              rec.actualQuantity,
              rec.condition,
              rec.lastUpdated.slice(0, 10),
              rec.remarks || '—',
            ];
          }),
        };
      }

      case 'under_repair_items': {
        const underRepair = filteredInventory
          .filter((r) => r.condition === 'Under Repair')
          .sort((a, b) => {
            const rA = roomMap.get(a.roomId)?.roomNumber || '';
            const rB = roomMap.get(b.roomId)?.roomNumber || '';
            return rA.localeCompare(rB, undefined, { numeric: true });
          });

        return {
          headers: [
            'Room No',
            'Floor',
            'Asset Code',
            'Asset Name',
            'Category',
            'Actual Qty',
            'Condition',
            'Last Updated',
            'Remarks',
          ],
          rows: underRepair.map((rec) => {
            const room = roomMap.get(rec.roomId);
            return [
              room?.roomNumber || '—',
              room ? `Floor ${room.floor}` : '—',
              rec.assetCode,
              rec.assetName,
              rec.categoryName,
              rec.actualQuantity,
              rec.condition,
              rec.lastUpdated.slice(0, 10),
              rec.remarks || '—',
            ];
          }),
        };
      }

      case 'room_verification': {
        const filteredRooms = sortedRooms.filter((room) => {
          if (roomFilter !== 'all' && room.id !== roomFilter) return false;
          const latest = latestInspections.get(room.id);
          if ((dateFrom || dateTo) && !matchesDateRange(latest?.inspectionDate)) {
            return false;
          }
          if (q) {
            const match =
              room.roomNumber.toLowerCase().includes(q) ||
              room.roomType.toLowerCase().includes(q) ||
              (latest?.status || 'Not Started').toLowerCase().includes(q) ||
              (latest?.inspectedBy || '').toLowerCase().includes(q);
            if (!match) return false;
          }
          return true;
        });

        return {
          headers: [
            'Room No',
            'Floor',
            'Room Type',
            'Verification Status',
            'Completion %',
            'Inspection Date',
            'Inspector',
            'Missing Qty',
            'Damaged',
            'Under Repair',
          ],
          rows: filteredRooms.map((room) => {
            const latest = latestInspections.get(room.id);
            return [
              room.roomNumber,
              `Floor ${room.floor}`,
              room.roomType,
              latest ? latest.status : 'Not Started',
              latest ? `${latest.completionPercentage}%` : '0%',
              latest ? latest.inspectionDate : '—',
              latest ? latest.inspectedBy : '—',
              latest ? latest.missingTotal : 0,
              latest ? latest.damagedCount : 0,
              latest ? latest.underRepairCount : 0,
            ];
          }),
        };
      }

      case 'category_wise': {
        const catMap = new Map<
          string,
          {
            category: string;
            assetTypes: Set<string>;
            expected: number;
            actual: number;
            missing: number;
            goodOrNew: number;
            damaged: number;
            underRepair: number;
          }
        >();

        for (const catName of uniqueCategoryNames) {
          if (categoryFilter !== 'all' && catName !== categoryFilter) continue;
          if (q && !catName.toLowerCase().includes(q)) continue;
          catMap.set(catName, {
            category: catName,
            assetTypes: new Set(),
            expected: 0,
            actual: 0,
            missing: 0,
            goodOrNew: 0,
            damaged: 0,
            underRepair: 0,
          });
        }

        for (const rec of filteredInventory) {
          let entry = catMap.get(rec.categoryName);
          if (!entry) {
            if (categoryFilter !== 'all' && rec.categoryName !== categoryFilter) continue;
            entry = {
              category: rec.categoryName,
              assetTypes: new Set(),
              expected: 0,
              actual: 0,
              missing: 0,
              goodOrNew: 0,
              damaged: 0,
              underRepair: 0,
            };
            catMap.set(rec.categoryName, entry);
          }
          entry.assetTypes.add(rec.assetId);
          entry.expected += rec.expectedQuantity;
          entry.actual += rec.actualQuantity;
          entry.missing += Math.max(0, rec.expectedQuantity - rec.actualQuantity);
          if (['New', 'Good', 'Average'].includes(rec.condition)) {
            entry.goodOrNew += rec.actualQuantity;
          } else if (rec.condition === 'Damaged') {
            entry.damaged += 1;
          } else if (rec.condition === 'Under Repair') {
            entry.underRepair += 1;
          }
        }

        return {
          headers: [
            'Category',
            'Asset Types',
            'Total Expected',
            'Total Actual',
            'Good/New/Avg Qty',
            'Missing Qty',
            'Damaged Entries',
            'Under Repair Entries',
          ],
          rows: Array.from(catMap.values())
            .sort((a, b) => a.category.localeCompare(b.category))
            .map((c) => [
              c.category,
              c.assetTypes.size,
              c.expected,
              c.actual,
              c.goodOrNew,
              c.missing,
              c.damaged,
              c.underRepair,
            ]),
        };
      }
    }
  }, [
    activeReport,
    db.assets,
    filteredInventory,
    latestInspections,
    roomFilter,
    categoryFilter,
    dateFrom,
    dateTo,
    roomMap,
    searchQuery,
    sortedRooms,
    uniqueCategoryNames,
  ]);

  const currentTabMeta = REPORT_TABS.find((t) => t.id === activeReport)!;
  const fileBase = `${activeReport}_${new Date().toISOString().slice(0, 10)}`;

  const filterSummary = [
    roomFilter !== 'all' ? `Room: ${roomMap.get(roomFilter)?.roomNumber}` : 'All Rooms',
    categoryFilter !== 'all' ? `Category: ${categoryFilter}` : 'All Categories',
    dateFrom || dateTo ? `Date: ${dateFrom || '...'} to ${dateTo || '...'}` : 'All Dates',
  ].join(' · ');

  return (
    <div className="space-y-5">
      {/* Report Type Selector */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{currentTabMeta.label}</h2>
            <p className="text-xs text-slate-500">{currentTabMeta.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportToCsv(reportTable.headers, reportTable.rows, fileBase)}
              disabled={reportTable.rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportToExcelCompatible(
                  `${db.settings.hotelName} - ${currentTabMeta.label}`,
                  reportTable.headers,
                  reportTable.rows,
                  fileBase
                )
              }
              disabled={reportTable.rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportToPdf(
                  db.settings.hotelName,
                  currentTabMeta.label,
                  filterSummary,
                  reportTable.headers,
                  reportTable.rows,
                  fileBase
                )
              }
              disabled={reportTable.rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print hidden sm:inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* 7 Report Tabs */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {REPORT_TABS.map((tab) => {
            const active = tab.id === activeReport;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveReport(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0B192C] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="no-print grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search report..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <select
          value={roomFilter}
          onChange={(e) => setRoomFilter(e.target.value)}
          aria-label="Filter by room"
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="all">All Rooms ({db.rooms.length})</option>
          {sortedRooms.map((r) => (
            <option key={r.id} value={r.id}>
              Room {r.roomNumber} (Floor {r.floor})
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="all">All Categories</option>
          {uniqueCategoryNames.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 shrink-0">From</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 shrink-0">To</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Report Data Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
          <span className="tabular-nums font-medium">
            {reportTable.rows.length} records matched
          </span>
          <span className="text-slate-500">{filterSummary}</span>
        </div>

        {reportTable.rows.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            No matching saved records found for this report and filter combination.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  {reportTable.headers.map((h) => (
                    <th key={h} className="px-4 py-3 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportTable.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {row.map((cell, cIdx) => {
                      const isNumeric = typeof cell === 'number';
                      const header = reportTable.headers[cIdx];
                      const isMissingCol =
                        (header === 'Missing Qty' || header === 'Missing') &&
                        typeof cell === 'number' &&
                        cell > 0;
                      const isDamagedCell = cell === 'Damaged';
                      const isMissingCell = cell === 'Missing' || cell === 'Issues Found';
                      const isCompletedCell = cell === 'Completed';

                      return (
                        <td
                          key={cIdx}
                          className={`px-4 py-2.5 ${
                            isNumeric ? 'font-mono tabular-nums' : ''
                          } ${
                            isMissingCol || isMissingCell
                              ? 'font-semibold text-red-700'
                              : isDamagedCell
                              ? 'font-semibold text-orange-700'
                              : isCompletedCell
                              ? 'font-semibold text-emerald-700'
                              : 'text-slate-800'
                          }`}
                        >
                          {cell}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
