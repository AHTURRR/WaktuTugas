import type { Href } from 'expo-router';

export interface SafeBackRouter {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: Href) => void;
}

export function safeGoBack(
  router: SafeBackRouter,
  fallback: Href = '/(tabs)/home',
): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
