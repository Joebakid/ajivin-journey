// app/actions/moderation.ts
'use server';

import { sql } from '@/src/lib/db';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

async function ensureBanColumn() {
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE`;
}

async function requireManagerId(): Promise<number | null> {
  const cookieStore = await cookies();
  const rawUserId = cookieStore.get('userId')?.value || cookieStore.get('ajivin_session_id')?.value;
  const authUserId = rawUserId ? parseInt(rawUserId, 10) : null;
  if (!authUserId || isNaN(authUserId)) return null;

  const rows = await sql`
    SELECT id FROM users WHERE id = ${authUserId} AND LOWER(role) = 'manager' LIMIT 1
  `;
  return rows.length > 0 ? authUserId : null;
}

export async function toggleBanUserAction(formData: FormData) {
  const managerId = await requireManagerId();
  if (!managerId) redirect('/login');

  const targetUserId = parseInt(formData.get('target_user_id') as string, 10);
  const nextBanState = formData.get('next_ban_state') === 'true';
  if (!targetUserId || isNaN(targetUserId)) return;

  await ensureBanColumn();

  const updated = await sql`
    UPDATE users
    SET is_banned = ${nextBanState},
        is_online = CASE WHEN ${nextBanState} THEN FALSE ELSE is_online END
    WHERE id = ${targetUserId}
      AND LOWER(role) <> 'manager'
    RETURNING id, name, email, role, is_banned
  `;

  console.log('[MODERATION] Updated user in Neon:', updated[0] ?? 'NO ROW UPDATED');

  revalidatePath('/dashboard/manager');
  revalidatePath('/dashboard/driver');
  revalidatePath('/dashboard/staff');
}

export async function deleteUserAction(formData: FormData) {
  const managerId = await requireManagerId();
  if (!managerId) redirect('/login');

  const targetUserId = parseInt(formData.get('target_user_id') as string, 10);
  if (!targetUserId || isNaN(targetUserId)) return;

  const targetRows = await sql`SELECT id, role FROM users WHERE id = ${targetUserId} LIMIT 1`;
  if (targetRows.length === 0 || (targetRows[0].role || '').toLowerCase() === 'manager') {
    return;
  }

  const cleanupQueries = [
    () => sql`UPDATE vehicles SET driver_id = NULL, is_active = FALSE WHERE driver_id = ${targetUserId}`,
    () => sql`DELETE FROM panic_alerts WHERE driver_id = ${targetUserId}`,
    () => sql`DELETE FROM expenses WHERE driver_id = ${targetUserId}`,
    () => sql`DELETE FROM messages WHERE sender_id = ${targetUserId} OR receiver_id = ${targetUserId}`,
    () => sql`DELETE FROM trips WHERE driver_id = ${targetUserId} OR requester_id = ${targetUserId}`,
  ];

  for (const run of cleanupQueries) {
    try {
      await run();
    } catch {
      /* table or column may not exist */
    }
  }

  await sql`DELETE FROM users WHERE id = ${targetUserId} AND LOWER(role) <> 'manager'`;
  console.log('[MODERATION] Permanently deleted user ID:', targetUserId);

  revalidatePath('/dashboard/manager');
  redirect('/dashboard/manager?view=personnel');
}