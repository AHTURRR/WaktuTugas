import 'package:flutter/material.dart';
import '../../app/theme.dart';
import '../../data/local_reminder_service.dart';
import '../../data/whatsapp_api.dart';
import '../../state/auth_controller.dart';
import '../../state/planner_controller.dart';
import '../shared.dart';
import 'whatsapp_screen.dart';

class AccountScreen extends StatelessWidget {
  final AuthController auth;
  final ValueNotifier<ThemeMode> themeMode;
  final WhatsAppApi? whatsapp;
  final PlannerController? planner;
  const AccountScreen({
    super.key,
    required this.auth,
    required this.themeMode,
    this.whatsapp,
    this.planner,
  });

  Future<void> _pickQuietTime(
    BuildContext context, {
    required bool isStart,
    required PlannerController p,
  }) async {
    final prefs = p.localReminderPrefs;
    final currentMinute = isStart
        ? prefs.quietStartMinute
        : prefs.quietEndMinute;
    final picked = await showAppDialog<TimeOfDay>(
      context,
      (_) => TimePickerDialog(
        initialTime: TimeOfDay(
          hour: currentMinute ~/ 60,
          minute: currentMinute % 60,
        ),
      ),
    );
    if (picked == null) return;
    final nextMinute = picked.hour * 60 + picked.minute;
    await p.updateLocalReminderPrefs(
      isStart
          ? prefs.copyWith(quietStartMinute: nextMinute)
          : prefs.copyWith(quietEndMinute: nextMinute),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppColors.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Akun Anda')),
      body: ListenableBuilder(
        listenable: auth,
        builder: (context, _) => PageContent(
          children: [
            FocusPanel(
              eyebrow: 'RUANG PRIBADI',
              icon: 'imgUserCircle',
              title: auth.userName ?? 'Mahasiswa demo',
              description:
                  auth.email ?? 'Coba, atur, dan jelajahi perencanaan lokal.',
              footer: Align(
                alignment: Alignment.centerLeft,
                child: StatusBadge(
                  auth.isCloud ? 'Akun daring' : 'Demo lokal',
                  tone: auth.isCloud ? StatusTone.success : StatusTone.neutral,
                  icon: 'imgUserCircle',
                ),
              ),
            ),
            const SectionHeader(title: 'Tampilan'),
            PaperCard(
              padding: EdgeInsets.zero,
              child: ValueListenableBuilder(
                valueListenable: themeMode,
                builder: (context, mode, _) => Material(
                  type: MaterialType.transparency,
                  child: RadioGroup<ThemeMode>(
                    groupValue: mode,
                    onChanged: (value) {
                      if (value != null) themeMode.value = value;
                    },
                    child: Column(
                      children: [
                        for (final (value, label) in const [
                          (ThemeMode.system, 'Ikuti sistem'),
                          (ThemeMode.light, 'Terang'),
                          (ThemeMode.dark, 'Gelap'),
                        ])
                          KeyboardFocusOutline(
                            child: RadioListTile(
                              value: value,
                              title: Text(label),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            if (planner != null && planner!.reminderService != null) ...[
              const SectionHeader(
                title: 'Pengingat sesi lokal',
                subtitle:
                    'Notifikasi Android terpisah dari pengingat WhatsApp.',
              ),
              ListenableBuilder(
                listenable: planner!,
                builder: (context, _) {
                  final p = planner!;
                  final prefs = p.localReminderPrefs;
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      PaperCard(
                        padding: EdgeInsets.zero,
                        child: Material(
                          type: MaterialType.transparency,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              SwitchListTile(
                                title: Text(
                                  'Pengingat ${prefs.leadMinutes} menit sebelum sesi',
                                ),
                                subtitle: const Text(
                                  'Aktifkan notifikasi lokal perangkat untuk sesi yang dikonfirmasi.',
                                ),
                                value: p.localReminderEnabled,
                                onChanged: (value) =>
                                    p.setLocalReminderEnabled(value),
                              ),
                              if (p.localReminderEnabled) ...[
                                const Divider(height: 1),
                                Padding(
                                  padding: const EdgeInsets.fromLTRB(
                                    16,
                                    12,
                                    16,
                                    8,
                                  ),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        'Waktu pengingat sebelum sesi',
                                        style: Theme.of(context)
                                            .textTheme
                                            .bodySmall
                                            ?.copyWith(
                                              fontWeight: FontWeight.w700,
                                              color: colors.inkSecondary,
                                            ),
                                      ),
                                      const SizedBox(height: AppLayout.space8),
                                      Wrap(
                                        spacing: AppLayout.space8,
                                        runSpacing: AppLayout.space4,
                                        children: [
                                          for (final minutes
                                              in LocalReminderPrefs
                                                  .allowedLeadMinutes)
                                            ChoiceChip(
                                              key: Key(
                                                'reminder-lead-$minutes',
                                              ),
                                              label: Text('$minutes mnt'),
                                              selected:
                                                  prefs.leadMinutes == minutes,
                                              onSelected: (_) =>
                                                  p.updateLocalReminderPrefs(
                                                    prefs.copyWith(
                                                      leadMinutes: minutes,
                                                    ),
                                                  ),
                                            ),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                                CheckboxListTile(
                                  key: const Key('quiet-hours-toggle'),
                                  title: const Text('Jam tenang (Quiet Hours)'),
                                  subtitle: Text(
                                    prefs.quietHoursEnabled
                                        ? 'Notifikasi tidak dikirim pukul ${timeLabel(prefs.quietStartMinute)}–${timeLabel(prefs.quietEndMinute)} WIB.'
                                        : 'Jaga jam tidur Anda bebas dari notifikasi sesi.',
                                  ),
                                  value: prefs.quietHoursEnabled,
                                  onChanged: (checked) =>
                                      p.updateLocalReminderPrefs(
                                        prefs.copyWith(
                                          quietHoursEnabled: checked ?? false,
                                        ),
                                      ),
                                ),
                                if (prefs.quietHoursEnabled)
                                  Padding(
                                    padding: const EdgeInsets.fromLTRB(
                                      16,
                                      0,
                                      16,
                                      16,
                                    ),
                                    child: ResponsiveFields(
                                      first: PickerField(
                                        label: 'Mulai tenang (WIB)',
                                        value: timeLabel(
                                          prefs.quietStartMinute,
                                        ),
                                        icon: 'imgClock',
                                        onTap: () => _pickQuietTime(
                                          context,
                                          isStart: true,
                                          p: p,
                                        ),
                                      ),
                                      second: PickerField(
                                        label: 'Selesai tenang (WIB)',
                                        value: timeLabel(prefs.quietEndMinute),
                                        icon: 'imgClock',
                                        onTap: () => _pickQuietTime(
                                          context,
                                          isStart: false,
                                          p: p,
                                        ),
                                      ),
                                    ),
                                  ),
                              ],
                            ],
                          ),
                        ),
                      ),
                      if (p.localReminderError != null) ...[
                        const SizedBox(height: AppLayout.space8),
                        Notice(
                          title: 'Izin notifikasi diperlukan',
                          message: p.localReminderError!,
                          color: colors.warningBg,
                        ),
                      ],
                    ],
                  );
                },
              ),
              const SizedBox(height: AppLayout.space16),
            ],
            if (auth.signedIn && auth.isCloud && whatsapp != null) ...[
              AppButton(
                label: 'Pengingat WhatsApp',
                icon: 'imgClock',
                secondary: true,
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => WhatsAppScreen(auth: auth, api: whatsapp!),
                  ),
                ),
              ),
              const SizedBox(height: AppLayout.space16),
            ],
            const SectionHeader(
              title: 'Akun & penyimpanan',
              subtitle: 'Kejelasan tentang data yang Anda gunakan.',
            ),
            Notice(
              title: auth.isCloud
                  ? 'Data terikat ke akun ini'
                  : 'Data contoh sementara',
              message: auth.isCloud
                  ? 'Cache akun lain tidak ditampilkan. Setelah keluar, masuk kembali untuk memuat data Anda.'
                  : 'Perubahan demo hanya tersimpan selama aplikasi terbuka.',
              color: auth.isCloud ? colors.primarySoft : colors.warningBg,
              icon: auth.isCloud ? 'imgCheckCircle' : 'imgAlertCircle',
            ),
            ErrorNotice(auth.error),
            AppButton(
              label: 'Keluar',
              icon: 'imgLogOut',
              secondary: true,
              onPressed: () async {
                final ok = await auth.logout();
                if (ok && context.mounted) Navigator.of(context).pop();
              },
            ),
          ],
        ),
      ),
    );
  }
}
