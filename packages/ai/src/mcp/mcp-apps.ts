// SPDX-License-Identifier: MIT

import { HopeUIError } from '@hopeui/core';

/** Structural interface for the dynamically loaded `@modelcontextprotocol/ext-apps/app-bridge` peer module. */
export interface McpAppBridgeModuleLike {
  AppBridge: new (...args: unknown[]) => unknown;
  PostMessageTransport: new (...args: unknown[]) => unknown;
  LATEST_PROTOCOL_VERSION?: string;
  [key: string]: unknown;
}

let cachedBridgeModule: McpAppBridgeModuleLike | null = null;
let inFlightBridgeLoad: Promise<McpAppBridgeModuleLike> | null = null;

/**
 * Dynamically loads ONLY the unbundled `@modelcontextprotocol/ext-apps/app-bridge` subpath
 * (never `./app-with-deps` or `./react-with-deps`) with zero static type imports in `.d.ts`.
 * Throws `HopeUIError('HUI-AI-MCP-002')` when the optional peer package is unavailable.
 */
export async function loadMcpAppBridge(): Promise<McpAppBridgeModuleLike> {
  if (cachedBridgeModule) {
    return cachedBridgeModule;
  }
  if (!inFlightBridgeLoad) {
    inFlightBridgeLoad = (async (): Promise<McpAppBridgeModuleLike> => {
      try {
        const mod =
          (await import('@modelcontextprotocol/ext-apps/app-bridge')) as unknown as Partial<McpAppBridgeModuleLike>;
        if (
          !mod ||
          typeof mod.AppBridge !== 'function' ||
          typeof mod.PostMessageTransport !== 'function'
        ) {
          throw new Error(
            'Optional peer "@modelcontextprotocol/ext-apps/app-bridge" did not export AppBridge and PostMessageTransport.',
          );
        }
        const resolved = mod as McpAppBridgeModuleLike;
        cachedBridgeModule = resolved;
        return resolved;
      } catch (err) {
        throw new HopeUIError(
          'HUI-AI-MCP-002',
          'Optional peer dependency "@modelcontextprotocol/ext-apps" could not be loaded.',
          { cause: err },
        );
      }
    })().catch((err: unknown) => {
      inFlightBridgeLoad = null;
      throw err;
    });
  }
  return inFlightBridgeLoad;
}
