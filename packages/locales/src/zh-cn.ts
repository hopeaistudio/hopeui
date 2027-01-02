// SPDX-License-Identifier: MIT

import type { HopeLocaleMessages } from './types.js';
import zhCNJson from './messages/zh-CN.json' with { type: 'json' };

/** Complete Simplified Chinese (zh-CN) message dictionary for HopeUI components. */
export const zhCN: HopeLocaleMessages = zhCNJson satisfies HopeLocaleMessages;
