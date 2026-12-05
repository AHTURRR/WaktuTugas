import type { SupabaseClient } from '@supabase/supabase-js';

export async function fetchEmailReminderEnabled(
  client: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from('email_settings')
    .select('enabled')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Gagal memuat pengaturan pengingat email.');
  }
  return Boolean(data?.enabled);
}

export async function saveEmailReminderEnabled(
  client: SupabaseClient,
  userId: string,
  enabled: boolean,
): Promise<boolean> {
  const { data, error } = await client
    .from('email_settings')
    .upsert(
      {
        user_id: userId,
        enabled,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select('enabled')
    .single();

  if (error) {
    throw new Error(error.message || 'Gagal menyimpan pengaturan pengingat email.');
  }
  return Boolean(data?.enabled);
}
