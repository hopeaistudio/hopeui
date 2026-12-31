// SPDX-License-Identifier: MIT
'use client';

import * as React from 'react';
import type { AiInterruptDecision, AiSendOptions, AiThreadState, AiThreadStore } from './store.js';

/** Reactive state and bound actions returned by {@link useAiThread}. */
export interface UseAiThreadResult {
  state: AiThreadState;
  send: (content: string, options?: AiSendOptions) => Promise<void>;
  stop: () => void;
  regenerate: (options?: AiSendOptions) => Promise<void>;
  resolveInterrupt: (interruptId: string, decision: AiInterruptDecision) => Promise<void>;
}

/**
 * Subscribes a React component to an {@link AiThreadStore} using `useSyncExternalStore`
 * with full SSR snapshot safety and zero external state-library dependencies.
 */
export function useAiThread(store: AiThreadStore): UseAiThreadResult {
  const state = React.useSyncExternalStore(store.subscribe, store.getState, store.getState);
  return {
    state,
    send: store.send,
    stop: store.stop,
    regenerate: store.regenerate,
    resolveInterrupt: store.resolveInterrupt,
  };
}
