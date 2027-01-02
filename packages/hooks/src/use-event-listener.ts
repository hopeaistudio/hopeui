// SPDX-License-Identifier: MIT
'use client';

import { useEffect, type RefObject } from 'react';
import { getWindow } from './internal/dom.js';
import { useLatest } from './use-latest.js';

/**
 * Options for {@link useEventListener}.
 */
export interface UseEventListenerOptions {
  /** Register the listener for the capture phase. Defaults to `false`. */
  capture?: boolean;
  /** Mark the listener as passive. Left to the browser default when omitted. */
  passive?: boolean;
  /** Remove the listener after the first event. Defaults to `false`. */
  once?: boolean;
  /** Whether the listener is attached. Defaults to `true`. */
  enabled?: boolean;
}

/**
 * Target accepted by {@link useEventListener}: an event target, a ref to one, or `null` to detach.
 * When omitted, the listener is attached to `window`.
 */
export type EventListenerTarget = EventTarget | RefObject<EventTarget | null> | null;

function isRefObject(target: EventListenerTarget): target is RefObject<EventTarget | null> {
  return target !== null && typeof target === 'object' && 'current' in target;
}

function resolveTarget(target: EventListenerTarget | undefined): EventTarget | null {
  if (target === undefined) {
    return getWindow();
  }
  return isRefObject(target) ? target.current : target;
}

/**
 * Attaches a `window` event listener for the lifetime of the component.
 */
export function useEventListener<K extends keyof WindowEventMap>(
  type: K,
  handler: (event: WindowEventMap[K]) => void,
  target?: Window | null,
  options?: UseEventListenerOptions,
): void;
/**
 * Attaches a `document` event listener for the lifetime of the component.
 */
export function useEventListener<K extends keyof DocumentEventMap>(
  type: K,
  handler: (event: DocumentEventMap[K]) => void,
  target: Document | RefObject<Document | null> | null,
  options?: UseEventListenerOptions,
): void;
/**
 * Attaches an event listener to an HTML element, or to the element held by a ref.
 */
export function useEventListener<K extends keyof HTMLElementEventMap, T extends HTMLElement>(
  type: K,
  handler: (event: HTMLElementEventMap[K]) => void,
  target: T | RefObject<T | null> | null,
  options?: UseEventListenerOptions,
): void;
/**
 * Attaches an event listener to any event target.
 */
export function useEventListener(
  type: string,
  handler: (event: Event) => void,
  target?: EventListenerTarget,
  options?: UseEventListenerOptions,
): void;
/**
 * Attaches an event listener in an effect and removes it on cleanup.
 *
 * The listener always calls the latest `handler`, so the handler does not need to be memoized.
 * When `target` is omitted the listener is attached to `window`; pass `null` to detach it. A ref
 * target is resolved when the effect runs. On the server nothing is attached; to stay SSR-safe,
 * do not reference browser globals such as `document` during render, and prefer omitting the
 * target or passing a ref.
 *
 * @param type - Event type, such as `resize` or `keydown`.
 * @param handler - Event handler.
 * @param target - Event target, ref, `null` to detach, or omitted for `window`.
 * @param options - Listener options and the `enabled` flag.
 */
export function useEventListener(
  type: string,
  handler: (event: Event) => void,
  target?: EventListenerTarget,
  options: UseEventListenerOptions = {},
): void {
  const { capture = false, passive, once = false, enabled = true } = options;
  const handlerRef = useLatest(handler);

  useEffect(() => {
    if (!enabled || target === null) {
      return undefined;
    }
    const element = resolveTarget(target);
    if (!element || typeof element.addEventListener !== 'function') {
      return undefined;
    }
    const listener = (event: Event) => handlerRef.current(event);
    element.addEventListener(type, listener, { capture, passive, once });
    return () => element.removeEventListener(type, listener, { capture });
  }, [type, target, capture, passive, once, enabled, handlerRef]);
}
