import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts, AppLayout } from '../theme/tokens';
import { DesignIcon } from './DesignIcon';
import type { StatusTone } from './ui';

export interface ToastOptions {
  message: string;
  tone?: StatusTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => void;
  hideToast: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastOptions | null>(null);
  const translateY = useRef(new Animated.Value(24)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 16,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) setToast(null);
    });
  }, [opacity, translateY]);

  const showToast = useCallback(
    (options: ToastOptions) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setToast(options);
      translateY.setValue(24);
      opacity.setValue(0);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();

      const duration = options.durationMs ?? (options.onAction ? 5000 : 3200);
      timerRef.current = setTimeout(() => {
        hideToast();
      }, duration);
    },
    [hideToast, opacity, translateY],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const iconName =
    toast?.tone === 'success'
      ? 'checkCircle'
      : toast?.tone === 'danger' || toast?.tone === 'warning'
        ? 'alertCircle'
        : 'bell';
  const iconColor =
    toast?.tone === 'success'
      ? '#7CE8A8'
      : toast?.tone === 'danger'
        ? '#FF9EC2'
        : toast?.tone === 'warning'
          ? '#FFD426'
          : '#B8C0FF';

  const contextValue = React.useMemo(
    () => ({ showToast, hideToast }),
    [showToast, hideToast],
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {toast ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.overlay,
            { bottom: Math.max(88, insets.bottom + 76) },
          ]}
        >
          <Animated.View
            accessibilityLiveRegion="polite"
            style={[
              styles.toastCard,
              {
                backgroundColor: colors.panel,
                borderColor: colors.panelMuted,
                opacity,
                transform: [{ translateY }],
              },
              Platform.OS === 'web'
                ? ({
                    boxShadow: '0 14px 32px rgba(11, 27, 52, 0.25)',
                  } as unknown as ViewStyle)
                : null,
            ]}
          >
            <DesignIcon name={iconName} size={18} color={iconColor} filled />
            <Text
              numberOfLines={2}
              style={[styles.message, { color: colors.onPanel }]}
            >
              {toast.message}
            </Text>
            {toast.actionLabel && toast.onAction ? (
              <Pressable
                onPress={() => {
                  const cb = toast.onAction;
                  hideToast();
                  cb?.();
                }}
                accessibilityRole="button"
                accessibilityLabel={toast.actionLabel}
                style={({ pressed }) => [
                  styles.actionBtn,
                  {
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.8 : 1,
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <Text style={[styles.actionLabel, { color: colors.onAccent }]}>
                  {toast.actionLabel}
                </Text>
              </Pressable>
            ) : null}
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast harus dipanggil di dalam ToastProvider.');
  }
  return ctx;
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 999,
  },
  toastCard: {
    width: '100%',
    maxWidth: 480,
    minHeight: 52,
    borderRadius: AppLayout.controlRadius,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    elevation: 10,
  },
  message: {
    flex: 1,
    fontFamily: AppFonts.sans,
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '600',
  },
  actionBtn: {
    minHeight: 34,
    borderRadius: AppLayout.pillRadius,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontFamily: AppFonts.sans,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
