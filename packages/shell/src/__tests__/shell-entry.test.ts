// SPDX-License-Identifier: MIT

import { describe, expect, it } from 'vitest';
import { HOPEUI_SHELL_NAMESPACE } from '../index.js';

describe('@hopeui/shell entry', () => {
  it('exposes the shell storage namespace constant', () => {
    expect(HOPEUI_SHELL_NAMESPACE).toBe('hopeui-shell');
  });
});
