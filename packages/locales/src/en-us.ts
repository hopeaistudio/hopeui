// SPDX-License-Identifier: MIT

import type { HopeLocaleMessages } from './types.js';
import enUSJson from './messages/en-US.json' with { type: 'json' };

/** Complete English (en-US) message dictionary for HopeUI components. */
export const enUS: HopeLocaleMessages = enUSJson satisfies HopeLocaleMessages;
