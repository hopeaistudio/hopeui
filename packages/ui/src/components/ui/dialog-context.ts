// SPDX-License-Identifier: MIT
'use client';

import * as React from 'react';

/** Internal dismissal callback registry shared between Dialog and Drawer panels. */
export interface DialogEventHandlers {
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  onPointerDownOutside?: (event: Event) => void;
  onInteractOutside?: (event: Event) => void;
}

/** Internal context connecting Dialog/Drawer roots with content-level dismissal handlers. */
export const DialogEventContext = React.createContext<React.RefObject<DialogEventHandlers> | null>(
  null,
);
