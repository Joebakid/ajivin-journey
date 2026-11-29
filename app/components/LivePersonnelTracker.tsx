// app/components/LivePersonnelTracker.tsx
'use client';

import { useState, useEffect, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getLivePresenceAction } from '@/app/actions/presence';

interface Personnel {
  id: number;
  name: string;
  email: string;
  role: string;
  phone: string | null;
  license_number: string | null;
  plate_number?: string | null;
  vehicle_model?: string | null;
  is_online: boolean;
  is_banned?: boolean;
}

interface LivePersonnelTrackerProps {
  initialPersonnel: Personnel[];
  onToggleBan?: (formData: FormData) => Promise<void>;
  onDeleteUser?: (formData: FormData) => Promise<void>;
}

export default function LivePersonnelTracker({
  initialPersonnel,
  onToggleBan,
  onDeleteUser,
}: LivePersonnelTrackerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedUserId = searchParams.get('userId');

  const [personnel, setPersonnel] = useState<Personnel[]>(initialPersonnel);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [, startTransition] = useTransition();

  // Sync state when initialPersonnel changes (e.g. after adding/banning/deleting a user)
  useEffect(() => {
    setPersonnel(initialPersonnel);
  }, [initialPersonnel]);

  // Poll for live presence status every 2 seconds without overwriting vehicle & plate details
  useEffect(() => {
    const fetchPresence = async () => {
      const updatedList = await getLivePresenceAction();
      if (updatedList && updatedList.length > 0) {
        setPersonnel((prev) =>
          prev.map((p) => {
            const updated = (updatedList as any[]).find((u) => u.id === p.id);
            return updated
              ? {
                  ...p,
                  is_online: Boolean(updated.is_online),
                  last_seen: updated.last_seen,
                }
              : p;
          })
        );
      }
    };

    fetchPresence();
    const interval = setInterval(fetchPresence, 2000);
    return () => clearInterval(interval);
  }, []);

  const handleSelectUser = (id: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('userId', id.toString());

    router.push(`?${params.toString()}`, { scroll: false });
    router.refresh();
  };

  const handleBanToggle = (e: React.MouseEvent, user: Personnel) => {
    e.stopPropagation();
    if (!onToggleBan) return;

    const nextBan = !Boolean(user.is_banned);
    setBusyId(user.id);
    const fd = new FormData();
    fd.append('target_user_id', String(user.id));
    fd.append('next_ban_state', String(nextBan));

    startTransition(async () => {
      try {
        await onToggleBan(fd);
        setPersonnel((prev) =>
          prev.map((p) =>
            p.id === user.id
              ? { ...p, is_banned: nextBan, is_online: nextBan ? false : p.is_online }
              : p
          )
        );
      } finally {
        setBusyId(null);
      }
    });
  };

  const handleDelete = (e: React.MouseEvent, userId: number) => {
    e.stopPropagation();
    if (!onDeleteUser) return;

    setBusyId(userId);
    const fd = new FormData();
    fd.append('target_user_id', String(userId));

    startTransition(async () => {
      try {
        await onDeleteUser(fd);
        setPersonnel((prev) => prev.filter((p) => p.id !== userId));
        setConfirmDeleteId(null);
      } finally {
        setBusyId(null);
      }
    });
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
        <h2 className="font-bold text-slate-900 text-sm">Live Personnel Tracking</h2>
        <span className="text-xs text-slate-500 font-semibold">{personnel.length} Total Users</span>
      </div>

      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {personnel.map((user) => {
          const isSelected = selectedUserId === user.id.toString();
          const isManager = (user.role || '').toLowerCase() === 'manager';
          const isBanned = Boolean(user.is_banned);
          const isBusy = busyId === user.id;

          return (
            <div
              key={user.id}
              role="button"
              tabIndex={0}
              onClick={() => handleSelectUser(user.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectUser(user.id);
                }
              }}
              className={`flex flex-col justify-between p-4 rounded-xl border text-left transition-all cursor-pointer active:scale-[0.99] ${
                isSelected
                  ? 'border-[#0a7337] bg-green-50/80 shadow-sm ring-2 ring-[#0a7337]/20'
                  : isBanned
                  ? 'border-red-200 bg-red-50/40 hover:border-red-300'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between w-full gap-2">
                <div className="min-w-0">
                  <h4 className="font-bold text-slate-900 text-sm flex flex-wrap items-center gap-1.5">
                    <span className="truncate">{user.name}</span>
                    <span
                      className={`text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded font-bold ${
                        isManager
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {user.role}
                    </span>
                    {isBanned && (
                      <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded font-bold bg-red-600 text-white">
                        Banned
                      </span>
                    )}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">{user.phone || 'No phone set'}</p>
                </div>

                {/* Online / Offline Status Badge */}
                <div className="flex items-center gap-2 shrink-0">
                  {user.is_online && !isBanned ? (
                    <span className="flex items-center gap-1.5 bg-green-100 text-green-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                      </span>
                      Online
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 bg-slate-100 text-slate-500 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      <span className="h-2 w-2 rounded-full bg-slate-400"></span>
                      Offline
                    </span>
                  )}
                </div>
              </div>

              {/* Driver Primary Identifier: Assigned Plate Number */}
              {user.role === 'driver' && (
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between w-full">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Assigned Plate
                  </span>
                  <span className="font-mono text-xs font-black text-slate-900 bg-white border border-slate-300 px-2 py-0.5 rounded shadow-sm">
                    {user.plate_number ? user.plate_number : 'NO CAR'}
                  </span>
                </div>
              )}

              {/* Manager Moderation Controls (Drivers & Staff only) */}
              {!isManager && (onToggleBan || onDeleteUser) && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2 w-full"
                >
                  {onToggleBan && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => handleBanToggle(e, user)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer active:scale-95 disabled:opacity-50 ${
                        isBanned
                          ? 'bg-emerald-50 hover:bg-emerald-100 text-[#0a7337] border border-emerald-200'
                          : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {isBusy ? 'Working...' : isBanned ? 'Unban' : 'Ban'}
                    </button>
                  )}

                  {onDeleteUser &&
                    (confirmDeleteId !== user.id ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(user.id);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={(e) => handleDelete(e, user.id)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer active:scale-95 disabled:opacity-50"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}