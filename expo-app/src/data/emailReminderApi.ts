import type { SupabaseClient } from '@supabase/supabase-js';

export interface EmailReminderPrefs {
  readonly enabled: boolean;
  readonly morningBriefEnabled: boolean;
}

export async function fetchEmailReminderPrefs(
  client: SupabaseClient,
  userId: string,
): Promise<EmailReminderPrefs> {
  const { data, error } = await client
    .from('email_settings')
    .select('enabled, morning_brief_enabled')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Gagal memuat pengaturan pengingat email.');
  }
  return {
    enabled: Boolean(data?.enabled),
    morningBriefEnabled:
      typeof data?.morning_brief_enabled === 'boolean'
        ? data.morning_brief_enabled
        : true,
  };
}

export async function saveEmailReminderPrefs(
  client: SupabaseClient,
  userId: string,
  prefs: EmailReminderPrefs,
): Promise<EmailReminderPrefs> {
  const { data, error } = await client
    .from('email_settings')
    .upsert(
      {
        user_id: userId,
        enabled: prefs.enabled,
        morning_brief_enabled: prefs.morningBriefEnabled,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select('enabled, morning_brief_enabled')
    .single();

  if (error) {
    throw new Error(error.message || 'Gagal menyimpan pengaturan pengingat email.');
  }
  return {
    enabled: Boolean(data?.enabled),
    morningBriefEnabled: Boolean(data?.morning_brief_enabled),
  };
}
