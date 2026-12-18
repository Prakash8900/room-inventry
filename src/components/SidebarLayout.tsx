import React, { useState } from 'react';
import {
  AlertTriangle,
  ArchiveRestore,
  BedDouble,
  Building2,
  ClipboardCheck,
  FileBarChart2,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { NavSection } from '../types/inventory';

interface NavItem {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'rooms', label: 'Room Management', shortLabel: 'Rooms', icon: BedDouble },
  { id: 'assets', label: 'Asset Master', shortLabel: 'Assets', icon: Package },
  { id: 'inventory', label: 'Room Inventory', shortLabel: 'Inventory', icon: SlidersHorizontal },
  { id: 'verification', label: 'Physical Verification', shortLabel: 'Inspect', icon: ClipboardCheck },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: FileBarChart2 },
  { id: 'backup', label: 'Backup & Restore', shortLabel: 'Backup', icon: ArchiveRestore },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const MOBILE_TAB_IDS: NavSection[] = ['dashboard', 'rooms', 'inventory', 'verification'];

interface SidebarLayoutProps {
  hotelName: string;
  adminName: string;
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  showBackupReminder: boolean;
  onDismissBackupReminder: () => void;
  corruptedWarning: boolean;
  onDismissCorruptedWarning: () => void;
  roomCount: number;
  children: React.ReactNode;
}

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({
  hotelName,
  adminName,
  activeSection,
  onNavigate,
  showBackupReminder,
  onDismissBackupReminder,
  corruptedWarning,
  onDismissCorruptedWarning,
  roomCount,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeSection) || NAV_ITEMS[0];
  const mobilePrimaryTabs = NAV_ITEMS.filter((item) => MOBILE_TAB_IDS.includes(item.id));
  const isMoreSectionActive = !MOBILE_TAB_IDS.includes(activeSection);

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Dark Navy Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0B192C] text-slate-100 border-r border-[#162A45]">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/10">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-white">
              {hotelName}
            </p>
            <p className="truncate text-xs text-slate-400">Fixed Asset Ledger</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeSection;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 px-5 py-4 text-xs text-slate-400">
          <p className="truncate font-medium text-slate-200">{adminName}</p>
          <p className="mt-0.5 tabular-nums">{roomCount} Registered Rooms</p>
        </div>
      </aside>

      {/* Mobile Slide-Out Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative flex w-72 max-w-[85vw] flex-col bg-[#0B192C] text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-blue-600 text-white">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{hotelName}</p>
                  <p className="truncate text-[11px] text-slate-400">Asset Management</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeSection;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-white/10 px-5 py-3 text-xs text-slate-400">
              <p className="font-medium text-slate-200">{adminName}</p>
              <p className="mt-0.5 tabular-nums">{roomCount} Rooms</p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Bar Contract: Non-sticky on mobile (keeps sticky height <= 15% cap with bottom tab bar), sticky on desktop */}
        <header className="no-print lg:sticky lg:top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-900 truncate lg:font-normal lg:text-slate-500 whitespace-nowrap">
                {hotelName}
              </span>
              <span className="hidden lg:inline text-slate-300">/</span>
              <h1 className="hidden lg:block truncate text-base font-semibold text-slate-900">
                {currentNav.label}
              </h1>
              <span className="text-slate-300 lg:hidden">/</span>
              <span className="truncate text-sm font-medium text-slate-700 lg:hidden">
                {currentNav.shortLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeSection !== 'verification' ? (
              <button
                type="button"
                onClick={() => handleSelect('verification')}
                className="min-h-[40px] rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                Inspect Room
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSelect('reports')}
                className="min-h-[40px] rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                Reports
              </button>
            )}
          </div>
        </header>

        {/* Corrupted Storage Warning */}
        {corruptedWarning && (
          <div className="no-print mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:mx-6">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
              <span>
                Corrupted LocalStorage data was detected on load. A clean baseline was restored while preserving the raw payload for recovery.
              </span>
            </div>
            <button
              type="button"
              onClick={onDismissCorruptedWarning}
              className="rounded px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Backup Reminder Banner */}
        {showBackupReminder && activeSection !== 'backup' && (
          <div className="no-print mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs sm:text-sm text-amber-900 sm:mx-6">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Local storage reminder: export a JSON backup regularly to safeguard {hotelName} data.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSelect('backup')}
                className="min-h-[36px] rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
              >
                Backup Now
              </button>
              <button
                type="button"
                onClick={onDismissBackupReminder}
                className="min-h-[36px] rounded-md px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 whitespace-nowrap"
              >
                Later
              </button>
            </div>
          </div>
        )}

        {/* Page Viewport - bottom padding on mobile clears fixed bottom tab bar */}
        <main className="flex-1 p-4 pb-24 sm:p-6 lg:pb-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Thumb-Zone Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
      >
        {mobilePrimaryTabs.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                active ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[11px] font-medium tracking-tight">{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
            isMoreSectionActive ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Menu className="h-5 w-5" />
          <span className="text-[11px] font-medium tracking-tight">More</span>
        </button>
      </nav>
    </div>
  );
};
