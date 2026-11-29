// app/components/UserModerationControls.tsx
'use client';

import { useState, useTransition } from 'react';

interface UserModerationControlsProps {
  userId: number;
  userName: string;
  userRole: string;
  isBanned: boolean;
  onToggleBan: (formData: FormData) => Promise<void>;
  onDeleteUser: (formData: FormData) => Promise<void>;
}

export default function UserModerationControls({
  userId,
  userName,
  userRole,
  isBanned,
  onToggleBan,
  onDeleteUser,
}: UserModerationControlsProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Managers cannot ban or delete other managers
  if (userRole.toLowerCase() === 'manager') return null;

  const handleToggleBan = () => {
    const fd = new FormData();
    fd.append('target_user_id', String(userId));
    fd.append('next_ban_state', String(!isBanned));
    startTransition(async () => {
      await onToggleBan(fd);
    });
  };

  const handleDelete = () => {
    const fd = new FormData();
    fd.append('target_user_id', String(userId));
    startTransition(async () => {
      await onDeleteUser(fd);
    });
  };

  return (
    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-red-100 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-gray-900">Account Moderation</h4>
            {isBanned && (
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-600 text-white">
                Banned
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            {isBanned
              ? `${userName} is currently banned from accessing the platform.`
              : `Restrict ${userName}'s access or permanently remove their account.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isPending}
            onClick={handleToggleBan}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 disabled:opacity-50 ${
              isBanned
                ? 'bg-emerald-50 hover:bg-emerald-100 text-[#0a7337] border border-emerald-200'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
            }`}
          >
            {isPending ? 'Working...' : isBanned ? 'Unban User' : 'Ban User'}
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => setConfirmDelete(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-all active:scale-95 disabled:opacity-50"
            >
              Delete User
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl">
              <span className="text-[11px] font-bold text-red-700">Delete permanently?</span>
              <button
                type="button"
                disabled={isPending}
                onClick={handleDelete}
                className="px-3 py-1 rounded-lg text-[11px] font-bold bg-red-600 hover:bg-red-700 text-white active:scale-95 disabled:opacity-50"
              >
                Yes, Delete
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
