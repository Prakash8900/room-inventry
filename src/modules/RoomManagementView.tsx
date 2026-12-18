import React, { useMemo, useState } from 'react';
import {
  BedDouble,
  Edit2,
  Layers,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { RoomStatusText, VerificationStatusTag } from '../components/StatusIndicator';
import { generateUid, HOTEL_FLOORS } from '../data/defaultSeed';
import { getLatestRoomInspectionMap } from '../services/storageService';
import {
  HotelInventoryDatabase,
  NavSection,
  Room,
  RoomStatus,
} from '../types/inventory';

interface RoomManagementViewProps {
  db: HotelInventoryDatabase;
  onUpdateDb: (updater: (prev: HotelInventoryDatabase) => HotelInventoryDatabase) => void;
  onNavigateToRoom: (section: NavSection, roomId: string) => void;
}

const ROOM_STATUS_OPTIONS: RoomStatus[] = [
  'Available',
  'Occupied',
  'Maintenance',
  'Out of Service',
];

export const RoomManagementView: React.FC<RoomManagementViewProps> = ({
  db,
  onUpdateDb,
  onNavigateToRoom,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [floorFilter, setFloorFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Single Room Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [formRoomNumber, setFormRoomNumber] = useState('');
  const [formFloor, setFormFloor] = useState('1');
  const [formRoomType, setFormRoomType] = useState(db.settings.roomTypes[0] || 'Standard');
  const [formStatus, setFormStatus] = useState<RoomStatus>('Available');
  const [formRemarks, setFormRemarks] = useState('');
  const [formError, setFormError] = useState('');

  // Bulk Add Rooms Modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkFloor, setBulkFloor] = useState('1');
  const [bulkStartNum, setBulkStartNum] = useState('101');
  const [bulkEndNum, setBulkEndNum] = useState('110');
  const [bulkType, setBulkType] = useState(db.settings.roomTypes[0] || 'Standard');
  const [bulkError, setBulkError] = useState('');

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const latestInspections = useMemo(() => getLatestRoomInspectionMap(db), [db]);

  const uniqueFloors = useMemo(() => {
    const set = new Set<number>([...HOTEL_FLOORS, ...db.rooms.map((r) => r.floor)]);
    return Array.from(set).sort((a, b) => a - b);
  }, [db.rooms]);

  const floorCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const fl of uniqueFloors) counts.set(fl, 0);
    for (const r of db.rooms) {
      counts.set(r.floor, (counts.get(r.floor) || 0) + 1);
    }
    return counts;
  }, [db.rooms, uniqueFloors]);

  const uniqueTypes = useMemo(() => {
    const set = new Set([...db.settings.roomTypes, ...db.rooms.map((r) => r.roomType)]);
    return Array.from(set);
  }, [db.settings.roomTypes, db.rooms]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...db.rooms]
      .filter((room) => {
        if (floorFilter !== 'all' && String(room.floor) !== floorFilter) return false;
        if (typeFilter !== 'all' && room.roomType !== typeFilter) return false;
        if (statusFilter !== 'all' && room.status !== statusFilter) return false;
        if (q) {
          const matchNum = room.roomNumber.toLowerCase().includes(q);
          const matchRemarks = room.remarks.toLowerCase().includes(q);
          const matchType = room.roomType.toLowerCase().includes(q);
          if (!matchNum && !matchRemarks && !matchType) return false;
        }
        return true;
      })
      .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));
  }, [db.rooms, floorFilter, typeFilter, statusFilter, searchQuery]);

  const openAddModal = (defaultFloor?: string) => {
    setEditingRoom(null);
    setFormRoomNumber('');
    setFormFloor(defaultFloor || (floorFilter !== 'all' ? floorFilter : '1'));
    setFormRoomType(db.settings.roomTypes[0] || 'Standard');
    setFormStatus('Available');
    setFormRemarks('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (room: Room) => {
    setEditingRoom(room);
    setFormRoomNumber(room.roomNumber);
    setFormFloor(String(room.floor));
    setFormRoomType(room.roomType);
    setFormStatus(room.status);
    setFormRemarks(room.remarks);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNumber = formRoomNumber.trim();
    const parsedFloor = parseInt(formFloor, 10);

    if (!trimmedNumber) {
      setFormError('Room number is required.');
      return;
    }
    if (isNaN(parsedFloor) || parsedFloor < 0 || parsedFloor > 99) {
      setFormError('Floor must be a valid number between 0 and 99.');
      return;
    }

    const duplicate = db.rooms.find(
      (r) =>
        r.roomNumber.trim().toLowerCase() === trimmedNumber.toLowerCase() &&
        r.id !== editingRoom?.id
    );
    if (duplicate) {
      setFormError(`Room "${trimmedNumber}" already exists. Duplicate room numbers are not allowed.`);
      return;
    }

    const now = new Date().toISOString();

    if (editingRoom) {
      onUpdateDb((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) =>
          r.id === editingRoom.id
            ? {
                ...r,
                roomNumber: trimmedNumber,
                floor: parsedFloor,
                roomType: formRoomType,
                status: formStatus,
                remarks: formRemarks.trim(),
                updatedAt: now,
              }
            : r
        ),
        inspections: prev.inspections.map((insp) =>
          insp.roomId === editingRoom.id ? { ...insp, roomNumber: trimmedNumber } : insp
        ),
      }));
      setFeedback(`Room ${trimmedNumber} updated.`);
    } else {
      const newRoom: Room = {
        id: generateUid('room'),
        roomNumber: trimmedNumber,
        floor: parsedFloor,
        roomType: formRoomType,
        status: formStatus,
        remarks: formRemarks.trim(),
        createdAt: now,
        updatedAt: now,
      };
      onUpdateDb((prev) => ({
        ...prev,
        rooms: [...prev.rooms, newRoom],
      }));
      setFeedback(`Room ${trimmedNumber} added.`);
    }

    setModalOpen(false);
  };

  const handleBulkCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const floor = parseInt(bulkFloor, 10);
    const start = parseInt(bulkStartNum, 10);
    const end = parseInt(bulkEndNum, 10);

    if (isNaN(floor) || floor < 0 || floor > 99) {
      setBulkError('Please enter a valid floor number.');
      return;
    }
    if (isNaN(start) || isNaN(end) || end < start) {
      setBulkError('End room number must be greater than or equal to start room number.');
      return;
    }
    if (end - start + 1 > 50) {
      setBulkError('Please generate at most 50 rooms per batch.');
      return;
    }

    const existingNumbers = new Set(db.rooms.map((r) => r.roomNumber.trim().toLowerCase()));
    const now = new Date().toISOString();
    const newRooms: Room[] = [];
    let skipped = 0;

    for (let num = start; num <= end; num++) {
      const roomNumber = String(num);
      if (existingNumbers.has(roomNumber.toLowerCase())) {
        skipped += 1;
        continue;
      }
      existingNumbers.add(roomNumber.toLowerCase());
      newRooms.push({
        id: generateUid('room'),
        roomNumber,
        floor,
        roomType: bulkType,
        status: 'Available',
        remarks: '',
        createdAt: now,
        updatedAt: now,
      });
    }

    if (newRooms.length === 0) {
      setBulkError('All room numbers in that range already exist.');
      return;
    }

    onUpdateDb((prev) => ({
      ...prev,
      rooms: [...prev.rooms, ...newRooms],
    }));

    setBulkOpen(false);
    setBulkError('');
    setFeedback(
      `Added ${newRooms.length} rooms on Floor ${floor}${skipped > 0 ? ` (${skipped} duplicates skipped)` : ''}.`
    );
  };

  const confirmDeleteRoom = () => {
    if (!deleteTarget) return;
    const roomId = deleteTarget.id;
    const roomNum = deleteTarget.roomNumber;

    onUpdateDb((prev) => ({
      ...prev,
      rooms: prev.rooms.filter((r) => r.id !== roomId),
      roomInventories: prev.roomInventories.filter((inv) => inv.roomId !== roomId),
      inspections: prev.inspections.filter((insp) => insp.roomId !== roomId),
    }));

    setDeleteTarget(null);
    setFeedback(`Room ${roomNum} and its associated room records were deleted.`);
  };

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {db.settings.hotelName} Room Directory ({db.rooms.length} Rooms)
          </h2>
          <p className="text-xs text-slate-500">
            Floors 1–6 configured · Duplicate room numbers blocked automatically
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setBulkError('');
              if (floorFilter !== 'all') {
                setBulkFloor(floorFilter);
                setBulkStartNum(`${floorFilter}01`);
                setBulkEndNum(`${floorFilter}10`);
              }
              setBulkOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Layers className="h-4 w-4" />
            <span>Bulk Add</span>
          </button>
          <button
            type="button"
            onClick={() => openAddModal()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Room</span>
          </button>
        </div>
      </div>

      {/* Floor Quick-Switch Tabs (Touch-friendly) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFloorFilter('all')}
          className={`min-h-[40px] rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            floorFilter === 'all'
              ? 'bg-[#0B192C] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          All Floors ({db.rooms.length})
        </button>
        {uniqueFloors.map((fl) => {
          const active = floorFilter === String(fl);
          const count = floorCounts.get(fl) || 0;
          return (
            <button
              key={fl}
              type="button"
              onClick={() => setFloorFilter(String(fl))}
              className={`min-h-[40px] rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Floor {fl} ({count})
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 hover:text-emerald-900"
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search and Filter Controls */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search room number or remarks..."
            className="w-full min-h-[44px] rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <select
          value={floorFilter}
          onChange={(e) => setFloorFilter(e.target.value)}
          aria-label="Filter by floor"
          className="min-h-[44px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="all">All Floors ({uniqueFloors.length})</option>
          {uniqueFloors.map((fl) => (
            <option key={fl} value={String(fl)}>
              Floor {fl} ({floorCounts.get(fl) || 0} rooms)
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter by room type"
          className="min-h-[44px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="all">All Room Types</option>
          {uniqueTypes.map((rt) => (
            <option key={rt} value={rt}>
              {rt}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by room status"
          className="min-h-[44px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          {ROOM_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Empty State */}
      {filteredRooms.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
          <BedDouble className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-900">
            {floorFilter !== 'all'
              ? `No Rooms on Floor ${floorFilter} Yet`
              : 'No Matching Rooms Found'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {floorFilter !== 'all'
              ? `Use Add Room or Bulk Add to register rooms on Floor ${floorFilter}.`
              : 'Adjust your search filters or add a new room to the ledger.'}
          </p>
          {floorFilter !== 'all' && (
            <button
              type="button"
              onClick={() => openAddModal(floorFilter)}
              className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Add Room to Floor {floorFilter}</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
              <span className="tabular-nums">
                Showing {filteredRooms.length} of {db.rooms.length} rooms
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">Room No.</th>
                    <th className="px-4 py-3">Floor</th>
                    <th className="px-4 py-3">Room Type</th>
                    <th className="px-4 py-3">Room Status</th>
                    <th className="px-4 py-3">Verification</th>
                    <th className="px-4 py-3">Remarks</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRooms.map((room) => {
                    const latest = latestInspections.get(room.id);
                    return (
                      <tr key={room.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                          {room.roomNumber}
                        </td>
                        <td className="px-4 py-3 text-slate-700 tabular-nums">Floor {room.floor}</td>
                        <td className="px-4 py-3 text-slate-700">{room.roomType}</td>
                        <td className="px-4 py-3">
                          <RoomStatusText status={room.status} />
                        </td>
                        <td className="px-4 py-3">
                          <VerificationStatusTag status={latest ? latest.status : 'Not Started'} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">
                          {room.remarks || '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onNavigateToRoom('inventory', room.id)}
                              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              Inventory
                            </button>
                            <button
                              type="button"
                              onClick={() => onNavigateToRoom('verification', room.id)}
                              className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(room)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              aria-label={`Edit room ${room.roomNumber}`}
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(room)}
                              className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete room ${room.roomNumber}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Touch-Friendly Room Cards */}
          <div className="space-y-3 md:hidden">
            <p className="px-1 text-xs text-slate-500 tabular-nums">
              Showing {filteredRooms.length} of {db.rooms.length} rooms
            </p>
            {filteredRooms.map((room) => {
              const latest = latestInspections.get(room.id);
              return (
                <div
                  key={room.id}
                  className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                          Room {room.roomNumber}
                        </span>
                        <span className="text-xs text-slate-500">
                          · Floor {room.floor} · {room.roomType}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-3">
                        <RoomStatusText status={room.status} />
                        <span className="text-slate-300">·</span>
                        <VerificationStatusTag status={latest ? latest.status : 'Not Started'} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(room)}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
                        aria-label={`Edit room ${room.roomNumber}`}
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(room)}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete room ${room.roomNumber}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {room.remarks && (
                    <p className="text-xs text-slate-500">{room.remarks}</p>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigateToRoom('inventory', room.id)}
                      className="min-h-[44px] rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Room Inventory
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateToRoom('verification', room.id)}
                      className="min-h-[44px] rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Verify Room
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Single Room Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                {editingRoom ? `Edit Room ${editingRoom.roomNumber}` : 'Add New Room'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRoom} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Room Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={formRoomNumber}
                    onChange={(e) => setFormRoomNumber(e.target.value)}
                    placeholder="e.g. 101"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Floor *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={99}
                    value={formFloor}
                    onChange={(e) => setFormFloor(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Room Type *
                  </label>
                  <select
                    value={formRoomType}
                    onChange={(e) => setFormRoomType(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {uniqueTypes.map((rt) => (
                      <option key={rt} value={rt}>
                        {rt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Room Status *
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as RoomStatus)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {ROOM_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Remarks</label>
                <textarea
                  rows={2}
                  value={formRemarks}
                  onChange={(e) => setFormRemarks(e.target.value)}
                  placeholder="Optional room notes or wing location..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  {editingRoom ? 'Save Changes' : 'Create Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Add Rooms Modal */}
      {bulkOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">Bulk Add Room Range</h3>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleBulkCreate} className="mt-4 space-y-4">
              {bulkError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {bulkError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Floor *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={99}
                    value={bulkFloor}
                    onChange={(e) => setBulkFloor(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Room Type</label>
                  <select
                    value={bulkType}
                    onChange={(e) => setBulkType(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {uniqueTypes.map((rt) => (
                      <option key={rt} value={rt}>
                        {rt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Start Room No. *
                  </label>
                  <input
                    type="number"
                    required
                    value={bulkStartNum}
                    onChange={(e) => setBulkStartNum(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    End Room No. *
                  </label>
                  <input
                    type="number"
                    required
                    value={bulkEndNum}
                    onChange={(e) => setBulkEndNum(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <p className="text-xs text-slate-500">
                Existing room numbers in this range will be automatically skipped to prevent duplicates.
              </p>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="min-h-[44px] rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Generate Rooms
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Room Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete Room ${deleteTarget?.roomNumber}?`}
        message="Deleting this room will permanently remove the room record along with its saved room-wise inventory and physical inspection history."
        confirmLabel="Delete Room"
        onConfirm={confirmDeleteRoom}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
