import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts, AppLayout } from '../theme/tokens';
import { DesignIcon, DesignIconName } from './DesignIcon';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export function PageContent({
  children,
  actions,
  contentContainerStyle,
}: {
  children: React.ReactNode;
  actions?: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.canvas }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: actions ? AppLayout.space16 : AppLayout.section + insets.bottom },
          contentContainerStyle,
        ]}
      >
        <View style={styles.constrained}>{children}</View>
      </ScrollView>
      {actions ? (
        <View
          style={[
            styles.stickyActions,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: Math.max(AppLayout.space12, insets.bottom),
            },
          ]}
        >
          <View style={styles.constrained}>{actions}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function FocusPanel({
  eyebrow,
  title,
  description,
  footer,
  icon = 'clock',
}: {
  eyebrow: string;
  title: string;
  description?: string;
  footer?: React.ReactNode;
  icon?: DesignIconName;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.focusPanel,
        { backgroundColor: colors.panel },
      ]}
    >
      <View style={styles.rowCenter}>
        <View style={[styles.focusIconCircle, { backgroundColor: colors.accent }]}>
          <DesignIcon name={icon} size={20} color={colors.onAccent} />
        </View>
        <Text
          style={[
            styles.eyebrow,
            { color: colors.onPanel, marginLeft: AppLayout.space12 },
          ]}
        >
          {eyebrow}
        </Text>
      </View>
      <Text
        style={[
          styles.displayTitle,
          { color: colors.onPanel, marginTop: AppLayout.section },
        ]}
      >
        {title}
      </Text>
      {description ? (
        <Text
          style={[
            styles.bodyMedium,
            { color: colors.onPanel, marginTop: AppLayout.space12, opacity: 0.92 },
          ]}
        >
          {description}
        </Text>
      ) : null}
      {footer ? <View style={{ marginTop: AppLayout.section }}>{footer}</View> : null}
    </View>
  );
}

export function PageHeading({
  title,
  subtitle,
  trailing,
}: {
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.rowStart, { marginBottom: AppLayout.space16 }]}>
      <View style={styles.flex}>
        <Text style={[styles.headlineMedium, { color: colors.ink }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[
              styles.bodyMedium,
              { color: colors.inkSecondary, marginTop: AppLayout.space8 },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ? <View style={{ marginLeft: AppLayout.space8 }}>{trailing}</View> : null}
    </View>
  );
}

export function SectionHeader({
  title,
  subtitle,
  trailing,
}: {
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.rowCenter, { marginBottom: AppLayout.space12 }]}>
      <View style={styles.flex}>
        <Text style={[styles.titleLarge, { color: colors.ink }]}>{title}</Text>
        {subtitle ? (
          <Text
            style={[
              styles.bodySmall,
              { color: colors.inkSecondary, marginTop: 2 },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ? <View style={{ marginLeft: AppLayout.space8 }}>{trailing}</View> : null}
    </View>
  );
}

export function PaperCard({
  children,
  color,
  borderColor,
  style,
}: {
  children: React.ReactNode;
  color?: string;
  borderColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.paperCard,
        {
          backgroundColor: color ?? colors.surface,
          borderColor: borderColor ?? colors.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function StatusBadge({
  label,
  tone = 'neutral',
  icon,
}: {
  label: string;
  tone?: StatusTone;
  icon?: DesignIconName;
}) {
  const { colors } = useAppTheme();
  const [bg, fg] =
    tone === 'success'
      ? [colors.successBg, colors.successInk]
      : tone === 'warning'
        ? [colors.warningBg, colors.warningInk]
        : tone === 'danger'
          ? [colors.dangerBg, colors.dangerInk]
          : tone === 'info'
            ? [colors.infoBg, colors.infoInk]
            : [colors.surfaceMuted, colors.inkSecondary];

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon ? (
        <View style={{ marginRight: 6 }}>
          <DesignIcon name={icon} size={13} color={fg} />
        </View>
      ) : null}
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Notice({
  title,
  message,
  tone = 'info',
  icon,
  action,
}: {
  title: string;
  message?: string;
  tone?: StatusTone;
  icon?: DesignIconName;
  action?: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  const [bg, fg] =
    tone === 'danger'
      ? [colors.dangerBg, colors.dangerInk]
      : tone === 'warning'
        ? [colors.warningBg, colors.warningInk]
        : tone === 'success'
          ? [colors.successBg, colors.successInk]
          : tone === 'neutral'
            ? [colors.surfaceMuted, colors.ink]
            : [colors.infoBg, colors.infoInk];

  const resolvedIcon: DesignIconName =
    icon ??
    (tone === 'danger' || tone === 'warning'
      ? 'alertCircle'
      : tone === 'success'
        ? 'checkCircle'
        : 'alertCircle');

  return (
    <View
      style={[
        styles.notice,
        { backgroundColor: bg, borderColor: `${fg}33` },
      ]}
    >
      <View style={styles.rowStart}>
        <View style={{ marginTop: 2, marginRight: AppLayout.space12 }}>
          <DesignIcon name={resolvedIcon} size={18} color={fg} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.labelLarge, { color: fg }]}>{title}</Text>
          {message ? (
            <Text style={[styles.bodySmall, { color: fg, marginTop: 4 }]}>
              {message}
            </Text>
          ) : null}
        </View>
      </View>
      {action ? <View style={{ marginTop: AppLayout.space8 }}>{action}</View> : null}
    </View>
  );
}

export function ErrorNotice({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return <Notice title="Periksa kembali" message={message} tone="danger" />;
}

export function AppButton({
  label,
  onPress,
  icon,
  secondary = false,
  highlighted = false,
  destructive = false,
  disabled = false,
  loading = false,
  compact = false,
  style,
}: {
  label: string;
  onPress?: (() => void) | null;
  icon?: DesignIconName;
  secondary?: boolean;
  highlighted?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const isDisabled = disabled || loading || !onPress;

  const fill = destructive
    ? colors.dangerInk
    : highlighted
      ? colors.accent
      : secondary
        ? colors.surface
        : colors.primary;
  const pressedFill = destructive
    ? colors.dangerPressed
    : highlighted
      ? colors.accentPressed
      : secondary
        ? colors.primarySoft
        : colors.primaryPressed;
  const fg = destructive
    ? colors.onDanger
    : highlighted
      ? colors.onAccent
      : secondary
        ? colors.ink
        : colors.onPrimary;

  return (
    <Pressable
      disabled={isDisabled}
      onPress={onPress ?? undefined}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      aria-disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        Platform.OS === 'web'
          ? ({ cursor: isDisabled ? 'not-allowed' : 'pointer' } as ViewStyle)
          : null,
        {
          backgroundColor: isDisabled
            ? colors.surfaceMuted
            : pressed
              ? pressedFill
              : fill,
          borderColor: isDisabled
            ? colors.border
            : secondary
              ? colors.outline
              : 'transparent',
          borderWidth: secondary || isDisabled ? 1 : 0,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={isDisabled ? colors.inkMuted : fg}
          style={{ marginRight: AppLayout.space8 }}
        />
      ) : icon ? (
        <View style={{ marginRight: AppLayout.space8, flexShrink: 0 }}>
          <DesignIcon
            name={icon}
            size={18}
            color={isDisabled ? colors.inkMuted : fg}
          />
        </View>
      ) : null}
      <Text
        style={[
          styles.labelLarge,
          {
            color: isDisabled ? colors.inkMuted : fg,
            textAlign: 'center',
            flexShrink: 1,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function AppTextButton({
  label,
  onPress,
  disabled = false,
  color,
  icon,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  color?: string;
  icon?: DesignIconName;
}) {
  const { colors } = useAppTheme();
  const isDisabled = disabled || !onPress;
  const fg = isDisabled ? colors.inkMuted : (color ?? colors.primary);
  return (
    <Pressable
      disabled={isDisabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      aria-disabled={isDisabled}
      style={({ pressed }) => [
        styles.textButton,
        Platform.OS === 'web'
          ? ({ cursor: isDisabled ? 'not-allowed' : 'pointer' } as ViewStyle)
          : null,
        pressed && !isDisabled && { opacity: 0.7 },
      ]}
    >
      {icon ? (
        <View style={{ marginRight: 6, flexShrink: 0 }}>
          <DesignIcon name={icon} size={16} color={fg} />
        </View>
      ) : null}
      <Text style={[styles.labelLarge, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function FormActions({
  label,
  onSave,
  onCancel,
  saveDisabled = false,
  cancelDisabled = false,
  loading = false,
}: {
  label: string;
  onSave: () => void;
  onCancel: () => void;
  saveDisabled?: boolean;
  cancelDisabled?: boolean;
  loading?: boolean;
}) {
  return (
    <View style={styles.formActionsRow}>
      <View style={styles.flex}>
        <AppButton
          label="Batal"
          secondary
          disabled={cancelDisabled}
          onPress={onCancel}
        />
      </View>
      <View style={{ width: AppLayout.space8 }} />
      <View style={styles.flex}>
        <AppButton
          label={label}
          icon="check"
          disabled={saveDisabled}
          loading={loading}
          onPress={onSave}
        />
      </View>
    </View>
  );
}

export function AppTextField({
  label,
  helperText,
  errorText,
  trailing,
  style,
  ...rest
}: TextInputProps & {
  label: string;
  helperText?: string;
  errorText?: string | null;
  trailing?: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = React.useState(false);
  const editable = rest.editable !== false;

  return (
    <View style={{ marginBottom: AppLayout.space12 }}>
      <Text
        style={[
          styles.labelMedium,
          {
            color: errorText
              ? colors.dangerInk
              : focused
                ? colors.focus
                : colors.inkSecondary,
            marginBottom: 6,
          },
        ]}
      >
        {label}
      </Text>
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: editable ? colors.surface : colors.surfaceMuted,
            borderColor: errorText
              ? colors.dangerInk
              : focused
                ? colors.focus
                : editable
                  ? colors.outline
                  : colors.border,
            borderWidth: focused || errorText ? 1.5 : 1,
          },
        ]}
      >
        <TextInput
          placeholderTextColor={colors.inkMuted}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[
            styles.input,
            { color: editable ? colors.ink : colors.inkMuted },
            Platform.OS === 'web'
              ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
              : null,
            rest.multiline && { minHeight: 88, textAlignVertical: 'top', paddingTop: 12 },
            style,
          ]}
        />
        {trailing ? <View style={{ paddingRight: 10 }}>{trailing}</View> : null}
      </View>
      {errorText ? (
        <Text style={[styles.bodySmall, { color: colors.dangerInk, marginTop: 4 }]}>
          {errorText}
        </Text>
      ) : helperText ? (
        <Text style={[styles.bodySmall, { color: colors.inkMuted, marginTop: 4 }]}>
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

export function PickerField({
  label,
  value,
  icon = 'calendar',
  onPress,
  disabled = false,
}: {
  label: string;
  value: string;
  icon?: DesignIconName;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ marginBottom: AppLayout.space12 }}>
      <Text
        style={[
          styles.labelMedium,
          { color: colors.inkSecondary, marginBottom: 6 },
        ]}
      >
        {label}
      </Text>
      <Pressable
        disabled={disabled}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityState={{ disabled }}
        aria-disabled={disabled}
        style={({ pressed }) => [
          styles.pickerBox,
          Platform.OS === 'web'
            ? ({ cursor: disabled ? 'not-allowed' : 'pointer' } as ViewStyle)
            : null,
          {
            backgroundColor: disabled
              ? colors.surfaceMuted
              : pressed
                ? colors.primarySoft
                : colors.surface,
            borderColor: disabled ? colors.border : colors.outline,
          },
        ]}
      >
        <Text
          style={[
            styles.bodyLarge,
            {
              color: disabled ? colors.inkMuted : colors.ink,
              fontFamily: AppFonts.mono,
            },
          ]}
        >
          {value}
        </Text>
        <DesignIcon name={icon} size={18} color={colors.inkSecondary} />
      </Pressable>
    </View>
  );
}

export function SelectChip({
  label,
  selected,
  onPress,
  disabled = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      aria-disabled={disabled}
      style={({ pressed }) => [
        styles.chip,
        Platform.OS === 'web'
          ? ({ cursor: disabled ? 'not-allowed' : 'pointer' } as ViewStyle)
          : null,
        {
          backgroundColor: selected
            ? colors.primary
            : pressed
              ? colors.primarySoft
              : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          opacity: disabled ? 0.55 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.labelMedium,
          { color: selected ? colors.onPrimary : colors.ink },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <PaperCard style={{ alignItems: 'center', paddingVertical: AppLayout.section }}>
      <Text
        style={[
          styles.titleMedium,
          { color: colors.ink, textAlign: 'center' },
        ]}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.bodyMedium,
          {
            color: colors.inkSecondary,
            textAlign: 'center',
            marginTop: AppLayout.space8,
          },
        ]}
      >
        {message}
      </Text>
      {action ? <View style={{ marginTop: AppLayout.space12 }}>{action}</View> : null}
    </PaperCard>
  );
}

export function Divider() {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        height: 1,
        backgroundColor: colors.border,
        marginVertical: AppLayout.space12,
      }}
    />
  );
}

export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel,
  destructive = true,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.modalBackdrop}>
        <View
          style={[
            styles.modalCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowCenter}>
            <DesignIcon
              name={destructive ? 'trash' : 'alertCircle'}
              size={22}
              color={destructive ? colors.dangerInk : colors.primary}
            />
            <Text
              style={[
                styles.titleLarge,
                { color: colors.ink, marginLeft: AppLayout.space12, flex: 1 },
              ]}
            >
              {title}
            </Text>
          </View>
          <Text
            style={[
              styles.bodyMedium,
              { color: colors.inkSecondary, marginTop: AppLayout.space12 },
            ]}
          >
            {message}
          </Text>
          <View style={[styles.formActionsRow, { marginTop: AppLayout.space16 }]}>
            <View style={styles.flex}>
              <AppButton label="Batal" secondary onPress={onCancel} />
            </View>
            <View style={{ width: AppLayout.space8 }} />
            <View style={styles.flex}>
              <AppButton
                label={confirmLabel}
                destructive={destructive}
                onPress={onConfirm}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export const uiTextStyles = StyleSheet.create({
  mono: {
    fontFamily: AppFonts.mono,
    fontSize: 13,
    lineHeight: 19,
  },
  bodyLarge: {
    fontFamily: AppFonts.sans,
    fontSize: 16,
    lineHeight: 24,
  },
  bodyMedium: {
    fontFamily: AppFonts.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  bodySmall: {
    fontFamily: AppFonts.sans,
    fontSize: 12,
    lineHeight: 17,
  },
  titleMedium: {
    fontFamily: AppFonts.sans,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  titleLarge: {
    fontFamily: AppFonts.sans,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
  },
  headlineSmall: {
    fontFamily: AppFonts.sans,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    paddingHorizontal: AppLayout.page,
    paddingTop: AppLayout.space16,
    alignItems: 'center',
  },
  constrained: {
    width: '100%',
    maxWidth: AppLayout.contentWidth,
  },
  stickyActions: {
    width: '100%',
    borderTopWidth: 1,
    paddingHorizontal: AppLayout.page,
    paddingTop: AppLayout.space12,
    alignItems: 'center',
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowStart: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  focusPanel: {
    borderRadius: AppLayout.panelRadius,
    padding: AppLayout.section,
    marginBottom: AppLayout.space16,
  },
  focusIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontFamily: AppFonts.sans,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  displayTitle: {
    fontFamily: AppFonts.sans,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  headlineMedium: {
    fontFamily: AppFonts.sans,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  titleLarge: {
    fontFamily: AppFonts.sans,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
  },
  titleMedium: {
    fontFamily: AppFonts.sans,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  bodyLarge: {
    fontFamily: AppFonts.sans,
    fontSize: 16,
    lineHeight: 24,
  },
  bodyMedium: {
    fontFamily: AppFonts.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  bodySmall: {
    fontFamily: AppFonts.sans,
    fontSize: 12,
    lineHeight: 17,
  },
  labelLarge: {
    fontFamily: AppFonts.sans,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  labelMedium: {
    fontFamily: AppFonts.sans,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  paperCard: {
    borderRadius: AppLayout.radius,
    borderWidth: 1,
    padding: AppLayout.space16,
    marginBottom: AppLayout.space12,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: {
    fontFamily: AppFonts.sans,
    fontSize: 12,
    fontWeight: '700',
  },
  notice: {
    borderRadius: AppLayout.radius,
    borderWidth: 1,
    padding: AppLayout.space16,
    marginBottom: AppLayout.space12,
  },
  button: {
    minHeight: AppLayout.fieldHeight,
    borderRadius: AppLayout.controlRadius,
    paddingHorizontal: AppLayout.space16,
    paddingVertical: AppLayout.space12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonCompact: {
    minHeight: AppLayout.control,
    paddingHorizontal: AppLayout.space12,
    paddingVertical: AppLayout.space8,
  },
  textButton: {
    minHeight: 40,
    paddingHorizontal: AppLayout.space12,
    paddingVertical: AppLayout.space8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputWrap: {
    minHeight: AppLayout.fieldHeight,
    borderRadius: AppLayout.controlRadius,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    fontFamily: AppFonts.sans,
    fontSize: 15,
    paddingHorizontal: AppLayout.space16,
    paddingVertical: AppLayout.space12,
  },
  pickerBox: {
    minHeight: AppLayout.fieldHeight,
    borderRadius: AppLayout.controlRadius,
    borderWidth: 1,
    paddingHorizontal: AppLayout.space16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 38, 0.54)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: AppLayout.page,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: AppLayout.navigationRadius,
    borderWidth: 1,
    padding: AppLayout.section,
  },
});
