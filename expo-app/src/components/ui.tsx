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
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts, AppLayout } from '../theme/tokens';
import { BrandLogo } from './BrandLogo';
import { DesignIcon, DesignIconName } from './DesignIcon';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export function useIsDesktopWeb() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= AppLayout.desktopBreakpoint;
}

export function PageContent({
  children,
  actions,
  wide = false,
  refreshControl,
  contentContainerStyle,
}: {
  children: React.ReactNode;
  actions?: React.ReactNode;
  wide?: boolean;
  refreshControl?: React.ReactElement<React.ComponentProps<typeof ScrollView>['refreshControl'] extends infer R ? (R extends React.ReactElement<infer P> ? P : never) : never>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const isDesktop = useIsDesktopWeb();
  const maxWidth =
    wide && isDesktop ? AppLayout.webContentWidth : AppLayout.contentWidth;
  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.canvas }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.flex}
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.scrollContent,
          isDesktop && styles.scrollContentDesktop,
          {
            paddingBottom: actions
              ? AppLayout.space16
              : (isDesktop ? 36 : 108) + insets.bottom,
          },
          contentContainerStyle,
        ]}
      >
        <View style={[styles.constrained, { maxWidth }]}>{children}</View>
      </ScrollView>
      {actions ? (
        <View
          style={[
            styles.stickyActions,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: Math.max(12, insets.bottom + 8),
            },
          ]}
        >
          <View style={[styles.constrained, { maxWidth }]}>{actions}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function ResponsiveColumns({
  primary,
  secondary,
}: {
  primary: React.ReactNode;
  secondary: React.ReactNode;
}) {
  const isDesktop = useIsDesktopWeb();
  if (!isDesktop) {
    return (
      <>
        {primary}
        {secondary}
      </>
    );
  }
  return (
    <View style={styles.desktopColumns}>
      <View style={styles.desktopPrimaryCol}>{primary}</View>
      <View style={styles.desktopSecondaryCol}>{secondary}</View>
    </View>
  );
}

export function KpiStrip({
  items,
}: {
  items: ReadonlyArray<{
    label: string;
    value: string;
    hint?: string;
    tone?: StatusTone;
    icon?: DesignIconName;
  }>;
}) {
  const { colors, isDark } = useAppTheme();
  return (
    <View style={styles.kpiRow}>
      {items.map((item) => {
        const valueColor =
          item.tone === 'danger'
            ? colors.dangerInk
            : item.tone === 'warning'
              ? colors.warningInk
              : item.tone === 'success'
                ? colors.successInk
                : colors.ink;
        const [iconBg, iconFg, fallbackIcon] =
          item.tone === 'danger'
            ? [colors.dangerBg, colors.dangerInk, 'alertCircle' as DesignIconName]
            : item.tone === 'warning'
              ? [colors.warningBg, colors.warningInk, 'clock' as DesignIconName]
              : item.tone === 'success'
                ? [colors.primarySoft, colors.primary, 'checkCircle' as DesignIconName]
                : [colors.primarySoft, colors.primary, 'tasks' as DesignIconName];
        return (
          <View
            key={item.label}
            style={[
              styles.kpiTile,
              !isDark && styles.paperCardLightShadow,
              {
                backgroundColor: colors.surface,
                borderWidth: isDark ? 1 : 0,
                borderColor: colors.border,
                overflow: 'hidden',
              },
            ]}
          >
            {/* Soft geometric corner shape accent (no stroke) */}
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                right: -14,
                bottom: -14,
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: iconBg,
                opacity: isDark ? 0.35 : 0.7,
              }}
            />
            <View style={styles.kpiTopRow}>
              <View style={[styles.kpiIconCircle, { backgroundColor: iconBg }]}>
                <DesignIcon
                  name={item.icon ?? fallbackIcon}
                  size={15}
                  color={iconFg}
                  filled
                />
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.kpiValue, { color: valueColor }]}
              >
                {item.value}
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={[styles.kpiLabel, { color: colors.ink }]}
            >
              {item.label}
            </Text>
            {item.hint ? (
              <Text
                numberOfLines={1}
                style={[styles.kpiHint, { color: colors.inkMuted }]}
              >
                {item.hint}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export function SessionListRow({
  startClock,
  durationLabel,
  title,
  subtitle,
  statusText,
  statusTone = 'info',
  onPress,
}: {
  startClock: string;
  durationLabel: string;
  title: string;
  subtitle?: string;
  statusText: string;
  statusTone?: StatusTone;
  onPress?: () => void;
}) {
  const { colors } = useAppTheme();
  const interactive = Boolean(onPress);
  return (
    <Pressable
      onPress={onPress}
      disabled={!interactive}
      accessibilityRole={interactive ? 'button' : undefined}
      accessibilityLabel={`${title}, ${startClock}, ${statusText}`}
      style={({ pressed }) => [
        styles.sessionRow,
        {
          backgroundColor:
            interactive && pressed ? colors.surfaceMuted : 'transparent',
          borderRadius: 14,
        },
        Platform.OS === 'web' && interactive
          ? ({ cursor: 'pointer' } as ViewStyle)
          : null,
      ]}
    >
      <View
        style={[
          styles.sessionTimeBadge,
          {
            backgroundColor: colors.primarySoft,
            borderColor: `${colors.primary}22`,
          },
        ]}
      >
        <Text
          style={[
            styles.sessionTimeStart,
            { color: colors.onPrimarySoft },
          ]}
        >
          {startClock}
        </Text>
        <Text
          style={[
            styles.sessionTimeDur,
            { color: colors.onPrimarySoft, opacity: 0.78 },
          ]}
        >
          {durationLabel}
        </Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={1}
          style={[styles.titleMedium, { color: colors.ink }]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={1}
            style={[styles.bodySmall, { color: colors.inkSecondary, marginTop: 2 }]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <StatusBadge label={statusText} tone={statusTone} />
      </View>
    </Pressable>
  );
}

export function FocusPanel({
  eyebrow,
  title,
  description,
  footer,
  icon = 'clock',
  useBrandLogo = false,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  footer?: React.ReactNode;
  icon?: DesignIconName;
  useBrandLogo?: boolean;
}) {
  const { colors, isDark } = useAppTheme();
  return (
    <View
      style={[
        styles.focusPanel,
        {
          backgroundColor: isDark ? colors.panel : colors.primary,
          borderWidth: 0,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          borderBottomRightRadius: 28,
          borderBottomLeftRadius: 12,
        },
        Platform.OS === 'web'
          ? ({
              boxShadow: isDark
                ? '0 10px 24px rgba(0, 0, 0, 0.35)'
                : '0 10px 24px rgba(59, 73, 255, 0.16)',
            } as unknown as ViewStyle)
          : styles.paperCardLightShadow,
      ]}
    >
      {/* Sculpted Geometric Shape Combo (Zero Strokes) */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -36,
          right: -28,
          width: 148,
          height: 148,
          borderRadius: 48,
          backgroundColor: 'rgba(255, 255, 255, 0.09)',
          transform: [{ rotate: '18deg' }],
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: -34,
          right: 26,
          width: 112,
          height: 54,
          borderRadius: 27,
          backgroundColor: 'rgba(255, 212, 38, 0.18)',
          transform: [{ rotate: '-14deg' }],
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 24,
          right: 112,
          width: 18,
          height: 18,
          borderRadius: 9,
          backgroundColor: 'rgba(255, 214, 236, 0.32)',
        }}
      />

      {/* Enlarged Floating WaktuTugas Logo in Top-Right Corner */}
      {useBrandLogo ? (
        <View pointerEvents="none" style={styles.heroLogoCorner}>
          <BrandLogo
            size={76}
            style={[
              styles.heroLogoCard,
              {
                borderWidth: 0,
              },
              Platform.OS === 'web'
                ? ({
                    boxShadow: '0 8px 20px rgba(19, 18, 41, 0.24)',
                  } as unknown as ViewStyle)
                : null,
            ]}
          />
        </View>
      ) : null}

      <View
        style={[
          styles.rowCenter,
          useBrandLogo ? { paddingRight: 88 } : undefined,
        ]}
      >
        <View
          style={[
            styles.focusIconCircle,
            {
              backgroundColor: 'rgba(255, 255, 255, 0.16)',
              borderWidth: 0,
            },
          ]}
        >
          <DesignIcon
            name={icon}
            size={16}
            color={colors.accent}
            filled
          />
        </View>
        <View
          style={[
            styles.eyebrowPill,
            {
              backgroundColor: 'rgba(255, 255, 255, 0.14)',
              borderWidth: 0,
              marginLeft: 10,
            },
          ]}
        >
          <Text style={[styles.eyebrow, { color: '#FFFFFF' }]}>
            {eyebrow}
          </Text>
        </View>
      </View>

      <Text
        style={[
          styles.displayTitle,
          {
            color: colors.onPanel,
            marginTop: 8,
            paddingRight: useBrandLogo ? 76 : 0,
          },
        ]}
      >
        {title}
      </Text>
      {description ? (
        <Text
          style={[
            styles.bodySmall,
            {
              color: colors.onPanel,
              marginTop: 3,
              opacity: 0.84,
            },
          ]}
        >
          {description}
        </Text>
      ) : null}
      {footer ? <View style={{ marginTop: 10 }}>{footer}</View> : null}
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
    <View
      style={[
        styles.rowStart,
        { marginBottom: 10, flexWrap: 'wrap', gap: AppLayout.space8 },
      ]}
    >
      <View style={[styles.flex, { minWidth: 160 }]}>
        <Text style={[styles.headlineMedium, { color: colors.ink }]}>
          {title}
        </Text>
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
      {trailing ? <View style={{ flexShrink: 0 }}>{trailing}</View> : null}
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
    <View style={[styles.rowCenter, { marginBottom: 8 }]}>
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
  const { colors, isDark } = useAppTheme();
  return (
    <View
      style={[
        styles.paperCard,
        !isDark && styles.paperCardLightShadow,
        {
          backgroundColor: color ?? colors.surface,
          borderWidth: borderColor || isDark ? 1 : 0,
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
    <View
      style={[
        styles.badge,
        { backgroundColor: bg, borderColor: `${fg}26`, borderWidth: 1 },
      ]}
    >
      {icon ? (
        <View style={{ marginRight: 5 }}>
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
        ? colors.surfaceMuted
        : colors.primary;
  const pressedFill = destructive
    ? colors.dangerPressed
    : highlighted
      ? colors.accentPressed
      : secondary
        ? colors.border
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
          transform: [{ scale: pressed && !isDisabled ? 0.97 : 1 }],
        },
        Platform.OS === 'web'
          ? ({
              transition: 'transform 160ms ease, box-shadow 160ms ease',
            } as unknown as ViewStyle)
          : null,
        highlighted && !isDisabled && Platform.OS === 'web'
          ? ({
              boxShadow: '0 6px 16px rgba(255, 212, 38, 0.35)',
            } as unknown as ViewStyle)
          : null,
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
  const { colors, isDark } = useAppTheme();
  const isDisabled = disabled || !onPress;
  const defaultFg = isDark ? colors.onPrimarySoft : colors.primary;
  const fg = isDisabled ? colors.inkMuted : (color ?? defaultFg);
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
            ? colors.panel
            : pressed
              ? colors.primarySoft
              : colors.surfaceMuted,
          borderColor: selected ? colors.panel : colors.border,
          opacity: disabled ? 0.55 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.labelMedium,
          { color: selected ? colors.onPanel : colors.ink },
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
    paddingHorizontal: 12,
    paddingTop: 6,
    alignItems: 'center',
  },
  scrollContentDesktop: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  constrained: {
    width: '100%',
    maxWidth: AppLayout.contentWidth,
  },
  desktopColumns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  desktopPrimaryCol: {
    flex: 1.55,
    minWidth: 0,
  },
  desktopSecondaryCol: {
    flex: 1,
    minWidth: 300,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  kpiTile: {
    flex: 1,
    borderRadius: AppLayout.miniCardRadius,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 7,
    minWidth: 0,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginBottom: 4,
  },
  kpiIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  kpiLabel: {
    fontFamily: AppFonts.sans,
    fontSize: 11.5,
    fontWeight: '700',
  },
  kpiValue: {
    fontFamily: AppFonts.mono,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
    textAlign: 'right',
  },
  kpiHint: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
  heroAmbientGlow: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    top: -64,
    right: -46,
  },
  heroOrbitRing: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 1.5,
    top: -28,
    right: -28,
  },
  heroLogoCorner: {
    position: 'absolute',
    top: 18,
    right: 18,
    zIndex: 2,
  },
  heroLogoCard: {
    borderWidth: 2,
    transform: [{ rotate: '4deg' }],
  },
  eyebrowPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  sessionTimeBadge: {
    minWidth: 62,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionTimeStart: {
    fontFamily: AppFonts.mono,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sessionTimeDur: {
    fontFamily: AppFonts.mono,
    fontSize: 10.5,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  organicAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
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
    padding: 12,
    marginBottom: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  focusRingOuter: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    top: -88,
    right: -68,
    opacity: 0.55,
  },
  focusRingInner: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    top: -38,
    right: -18,
    opacity: 0.35,
  },
  focusIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 7,
  },
  eyebrow: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  displayTitle: {
    fontFamily: AppFonts.sans,
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '800',
    letterSpacing: -0.45,
  },
  headlineMedium: {
    fontFamily: AppFonts.sans,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '800',
    letterSpacing: -0.35,
  },
  titleLarge: {
    fontFamily: AppFonts.sans,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  titleMedium: {
    fontFamily: AppFonts.sans,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  bodyLarge: {
    fontFamily: AppFonts.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  bodyMedium: {
    fontFamily: AppFonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  bodySmall: {
    fontFamily: AppFonts.sans,
    fontSize: 11.5,
    lineHeight: 15,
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
    padding: 11,
    marginBottom: 8,
  },
  paperCardLightShadow: {
    shadowColor: '#131229',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: AppLayout.pillRadius,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontFamily: AppFonts.sans,
    fontSize: 10.5,
    fontWeight: '700',
  },
  notice: {
    borderRadius: AppLayout.radius,
    borderWidth: 1,
    padding: 10,
    marginBottom: 8,
  },
  button: {
    minHeight: AppLayout.fieldHeight,
    borderRadius: AppLayout.controlRadius,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonCompact: {
    minHeight: 36,
    paddingHorizontal: 11,
    paddingVertical: 6,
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
    minHeight: 32,
    paddingHorizontal: 11,
    paddingVertical: 5,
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
