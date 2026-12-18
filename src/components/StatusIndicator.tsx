import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MinusCircle,
  Wrench,
  XCircle,
} from 'lucide-react';
import { AssetCondition, RoomStatus, VerificationStatus } from '../types/inventory';

export const ConditionTag: React.FC<{ condition: AssetCondition }> = ({ condition }) => {
  switch (condition) {
    case 'New':
    case 'Good':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>{condition}</span>
        </span>
      );
    case 'Average':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap">
          <MinusCircle className="h-3.5 w-3.5 shrink-0 text-slate-500" />
          <span>{condition}</span>
        </span>
      );
    case 'Damaged':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 whitespace-nowrap">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-orange-600" />
          <span>{condition}</span>
        </span>
      );
    case 'Under Repair':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <Wrench className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>{condition}</span>
        </span>
      );
    case 'Missing':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <XCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
          <span>{condition}</span>
        </span>
      );
  }
};

export const VerificationStatusTag: React.FC<{ status: VerificationStatus }> = ({ status }) => {
  switch (status) {
    case 'Completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>Completed</span>
        </span>
      );
    case 'Issues Found':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
          <span>Issues Found</span>
        </span>
      );
    case 'In Progress':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>In Progress</span>
        </span>
      );
    case 'Not Started':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
          <MinusCircle className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>Not Started</span>
        </span>
      );
  }
};

export const RoomStatusText: React.FC<{ status: RoomStatus }> = ({ status }) => {
  switch (status) {
    case 'Available':
      return <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">Available</span>;
    case 'Occupied':
      return <span className="text-xs font-medium text-blue-700 whitespace-nowrap">Occupied</span>;
    case 'Maintenance':
      return <span className="text-xs font-medium text-orange-700 whitespace-nowrap">Maintenance</span>;
    case 'Out of Service':
      return <span className="text-xs font-medium text-red-700 whitespace-nowrap">Out of Service</span>;
  }
};
