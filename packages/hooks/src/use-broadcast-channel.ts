// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLatest } from './use-latest.js';

/**
 * Result of {@link useBroadcastChannel}.
 */
export interface UseBroadcastChannelResult<T> {
  /**
   * Posts a message to every other same-origin context subscribed to the channel. Returns `false`
   * when the channel is unavailable or the message cannot be cloned; never throws.
   */
  post: (message: T) => boolean;
}

/**
 * Subscribes to a same-origin `BroadcastChannel` and returns a function to post messages.
 *
 * The channel is opened in an effect and closed on unmount or when `channelName` changes. Pass
 * `null` to disable it. When `BroadcastChannel` is unavailable (server rendering or older
 * browsers), the hook silently degrades: no messages are received and `post` returns `false`.
 * Messages posted by this instance are not delivered back to it. Incoming data is typed as `T` for
 * convenience but should be validated before use.
 *
 * @param channelName - Channel name, or `null` to disable.
 * @param onMessage - Called with the message data and the original event.
 * @returns A stable `post` function.
 */
export function useBroadcastChannel<T = unknown>(
  channelName: string | null,
  onMessage?: (message: T, event: MessageEvent<T>) => void,
): UseBroadcastChannelResult<T> {
  const handlerRef = useLatest(onMessage);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (channelName === null || typeof BroadcastChannel === 'undefined') {
      return undefined;
    }
    let channel: BroadcastChannel;
    try {
      channel = new BroadcastChannel(channelName);
    } catch {
      return undefined;
    }
    channel.onmessage = (event: MessageEvent<T>) => {
      handlerRef.current?.(event.data, event);
    };
    channelRef.current = channel;
    return () => {
      channel.onmessage = null;
      channel.close();
      if (channelRef.current === channel) {
        channelRef.current = null;
      }
    };
  }, [channelName, handlerRef]);

  const post = useCallback((message: T) => {
    const channel = channelRef.current;
    if (!channel) {
      return false;
    }
    try {
      channel.postMessage(message);
      return true;
    } catch {
      return false;
    }
  }, []);

  return useMemo(() => ({ post }), [post]);
}
