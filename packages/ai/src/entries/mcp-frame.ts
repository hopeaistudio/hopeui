// SPDX-License-Identifier: MIT
'use client';

export { McpAppFrame } from '../components/mcp-app-frame.js';
export type { McpAppFrameProps } from '../components/mcp-app-frame.js';
export {
  DEFAULT_MCP_SANDBOX,
  MCP_APPS_LEGACY_PROTOCOL_VERSION,
  MCP_APPS_PROTOCOL_VERSION,
  assertSafeMcpSandbox,
  buildMcpHostContextNotification,
  buildMcpInitializeResponse,
  collectHopeMcpHostContext,
  isAllowedMcpOrigin,
} from '../mcp/protocol.js';
