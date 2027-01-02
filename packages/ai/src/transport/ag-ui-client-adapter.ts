// SPDX-License-Identifier: MIT

import { HopeUIError } from '@hopeui/core';
import { createAbortError } from './sse-shared.js';
import type { AgUiEvent, AiRunInput, AiTransport } from './types.js';

/** Minimal duck-typed subscription handle returned by an AG-UI observable stream. */
export interface AgUiSubscriptionLike {
  unsubscribe(): void;
}

/** Minimal duck-typed observer callbacks accepted by {@link AgUiObservableLike.subscribe}. */
export interface AgUiObserverLike<T = AgUiEvent> {
  next?: (value: T) => void;
  error?: (err: unknown) => void;
  complete?: () => void;
}

/** Minimal duck-typed Observable interface compatible with RxJS and `@ag-ui/client` streams without importing `rxjs`. */
export interface AgUiObservableLike<T = AgUiEvent> {
  subscribe(
    observerOrNext?: AgUiObserverLike<T> | ((value: T) => void),
    error?: (err: unknown) => void,
    complete?: () => void,
  ): AgUiSubscriptionLike | (() => void);
}

/** Structural duck-typed agent contract matching `@ag-ui/client` `AbstractAgent` with zero external type imports. */
export interface AgUiAgentLike {
  run(input: AiRunInput): AgUiObservableLike<AgUiEvent> | AsyncIterable<AgUiEvent>;
  abortRun?: () => void;
}

/** Structural interface for the dynamically loaded optional `@ag-ui/client` peer module. */
export interface AgUiClientModuleLike {
  AbstractAgent?: unknown;
  HttpAgent?: new (...args: unknown[]) => AgUiAgentLike;
  [key: string]: unknown;
}

let cachedClientModule: AgUiClientModuleLike | null = null;
let inFlightClientLoad: Promise<AgUiClientModuleLike> | null = null;

function isAsyncIterable<T>(value: unknown): value is AsyncIterable<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Symbol.asyncIterator in value &&
    typeof (value as { [Symbol.asyncIterator]?: unknown })[Symbol.asyncIterator] === 'function'
  );
}

function isObservableLike<T>(value: unknown): value is AgUiObservableLike<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'subscribe' in value &&
    typeof (value as { subscribe?: unknown }).subscribe === 'function'
  );
}

/**
 * Dynamically imports the optional `@ag-ui/client` peer package with bundler-analyzable syntax
 * and zero static `rxjs` or `@ag-ui/client` imports. Throws `HUI-AI-ADAPTER-001` if missing.
 */
export async function loadAgUiClient(): Promise<AgUiClientModuleLike> {
  if (cachedClientModule) {
    return cachedClientModule;
  }
  if (!inFlightClientLoad) {
    inFlightClientLoad = (async (): Promise<AgUiClientModuleLike> => {
      try {
        const mod = (await import('@ag-ui/client')) as unknown as AgUiClientModuleLike;
        if (!mod || typeof mod !== 'object') {
          throw new Error('Loaded "@ag-ui/client" module did not export an object.');
        }
        cachedClientModule = mod;
        return mod;
      } catch (err) {
        throw new HopeUIError(
          'HUI-AI-ADAPTER-001',
          'Optional peer dependency "@ag-ui/client" could not be loaded.',
          { cause: err },
        );
      }
    })().catch((err: unknown) => {
      inFlightClientLoad = null;
      throw err;
    });
  }
  return inFlightClientLoad;
}

/**
 * Adapts a structural {@link AgUiAgentLike} (such as an `@ag-ui/client` `AbstractAgent` or
 * `HttpAgent` instance) into a standard zero-RxJS {@link AiTransport}. Throws `HUI-AI-ADAPTER-001`
 * if `agent` does not expose a valid `run(input)` method or returns an unsupported stream.
 */
export function fromAgUiAgent(agent: AgUiAgentLike): AiTransport {
  if (!agent || typeof agent !== 'object' || typeof agent.run !== 'function') {
    throw new HopeUIError(
      'HUI-AI-ADAPTER-001',
      'Invalid AG-UI agent instance: expected an object with a run(input) method.',
    );
  }

  return {
    protocol: 'ag-ui',
    async *run(input: AiRunInput, signal: AbortSignal): AsyncIterable<AgUiEvent> {
      if (signal.aborted) {
        throw createAbortError(signal);
      }

      const stream = agent.run(input);
      if (isAsyncIterable<AgUiEvent>(stream)) {
        const onAbort = () => {
          agent.abortRun?.();
        };
        signal.addEventListener('abort', onAbort, { once: true });
        try {
          for await (const event of stream) {
            if (signal.aborted) {
              throw createAbortError(signal);
            }
            yield event;
          }
        } finally {
          signal.removeEventListener('abort', onAbort);
        }
        return;
      }

      if (!isObservableLike<AgUiEvent>(stream)) {
        throw new HopeUIError(
          'HUI-AI-ADAPTER-001',
          'AG-UI agent run() must return an Observable or AsyncIterable of AG-UI events.',
        );
      }

      const queue: AgUiEvent[] = [];
      let completed = false;
      let failure: unknown = null;
      let hasFailure = false;
      let wakeResolver: (() => void) | null = null;

      const wake = () => {
        if (wakeResolver) {
          const resolve = wakeResolver;
          wakeResolver = null;
          resolve();
        }
      };

      const subHandle = stream.subscribe({
        next(value) {
          queue.push(value);
          wake();
        },
        error(err) {
          failure = err;
          hasFailure = true;
          wake();
        },
        complete() {
          completed = true;
          wake();
        },
      });

      const unsubscribe = () => {
        if (typeof subHandle === 'function') {
          subHandle();
        } else if (subHandle && typeof subHandle.unsubscribe === 'function') {
          subHandle.unsubscribe();
        }
      };

      const onAbort = () => {
        unsubscribe();
        agent.abortRun?.();
        wake();
      };
      signal.addEventListener('abort', onAbort, { once: true });

      try {
        while (true) {
          while (queue.length > 0) {
            if (signal.aborted) {
              throw createAbortError(signal);
            }
            const next = queue.shift();
            if (next) {
              yield next;
            }
          }
          if (signal.aborted) {
            throw createAbortError(signal);
          }
          if (hasFailure) {
            throw failure;
          }
          if (completed) {
            return;
          }
          await new Promise<void>((resolve) => {
            wakeResolver = resolve;
          });
        }
      } finally {
        signal.removeEventListener('abort', onAbort);
        unsubscribe();
      }
    },
  };
}
