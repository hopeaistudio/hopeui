// SPDX-License-Identifier: MIT
import { getThemeState, type ThemeState } from '@hopeui/tokens';
import * as React from 'react';

const SERVER_SNAPSHOT: ThemeState = {
  theme: 'dark',
  accent: 'crimson',
  density: 'default',
};

let cachedSnapshot: ThemeState = SERVER_SNAPSHOT;

function getClientSnapshot(): ThemeState {
  const next = getThemeState();
  const nextDensity = next.density ?? 'default';
  const prevDensity = cachedSnapshot.density ?? 'default';
  if (
    cachedSnapshot.theme === next.theme &&
    cachedSnapshot.accent === next.accent &&
    prevDensity === nextDensity &&
    cachedSnapshot.followSystem === next.followSystem
  ) {
    return cachedSnapshot;
  }
  cachedSnapshot = {
    theme: next.theme,
    accent: next.accent,
    density: nextDensity,
    followSystem: next.followSystem,
  };
  return cachedSnapshot;
}

function getServerSnapshot(): ThemeState {
  return SERVER_SNAPSHOT;
}

function subscribeTheme(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  window.addEventListener('hopeui:theme-change', onStoreChange);
  return () => {
    window.removeEventListener('hopeui:theme-change', onStoreChange);
  };
}

export function useHopeThemeState(): ThemeState {
  return React.useSyncExternalStore(subscribeTheme, getClientSnapshot, getServerSnapshot);
}
