import { fireEvent, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useHotkeys, type UseHotkeysOptions } from '../index.js';
import { overrideProperty } from './helpers.js';

const restorers: Array<() => void> = [];

function setPlatform(platform: string, userAgentDataPlatform?: string): void {
  restorers.push(overrideProperty(navigator, 'platform', platform));
  restorers.push(
    overrideProperty(
      navigator,
      'userAgentData',
      userAgentDataPlatform === undefined ? undefined : { platform: userAgentDataPlatform },
    ),
  );
}

function press(
  init: KeyboardEventInit,
  target: Document | Element | Window = document.body,
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  fireEvent(target, event);
  return event;
}

function bind(combo: string, options?: UseHotkeysOptions) {
  const handler = vi.fn();
  const view = renderHook(
    ({ c, o }: { c: string; o?: UseHotkeysOptions }) => useHotkeys(c, handler, o),
    { initialProps: { c: combo, o: options } },
  );
  return { handler, ...view };
}

beforeEach(() => {
  setPlatform('Win32');
});

afterEach(() => {
  while (restorers.length > 0) {
    restorers.pop()?.();
  }
  document.body.innerHTML = '';
});

describe('useHotkeys', () => {
  it('maps mod to Control outside Apple platforms', () => {
    const { handler } = bind('mod+k');
    press({ key: 'k', code: 'KeyK', metaKey: true });
    expect(handler).not.toHaveBeenCalled();
    const event = press({ key: 'k', code: 'KeyK', ctrlKey: true });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('maps mod to Meta on Apple platforms via navigator.platform', () => {
    setPlatform('MacIntel');
    const { handler } = bind('Mod+K');
    press({ key: 'k', code: 'KeyK', ctrlKey: true });
    expect(handler).not.toHaveBeenCalled();
    press({ key: 'K', code: 'KeyK', metaKey: true });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('prefers navigator.userAgentData when available', () => {
    setPlatform('Win32', 'macOS');
    const { handler } = bind('mod+s');
    press({ key: 's', code: 'KeyS', metaKey: true });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('matches plain keys, aliases, and arrow keys', () => {
    const escape = bind('escape');
    const esc = bind('esc');
    const up = bind('up');
    const space = bind('space');
    press({ key: 'Escape', code: 'Escape' });
    press({ key: 'ArrowUp', code: 'ArrowUp' });
    press({ key: ' ', code: 'Space' });
    expect(escape.handler).toHaveBeenCalledTimes(1);
    expect(esc.handler).toHaveBeenCalledTimes(1);
    expect(up.handler).toHaveBeenCalledTimes(1);
    expect(space.handler).toHaveBeenCalledTimes(1);
  });

  it('matches shifted symbols through the physical key code', () => {
    const { handler } = bind('shift+/');
    press({ key: '/', code: 'Slash' });
    expect(handler).not.toHaveBeenCalled();
    press({ key: '?', code: 'Slash', shiftKey: true });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('lets a symbol written without shift match when the layout needs Shift', () => {
    const { handler } = bind('?');
    press({ key: '?', code: 'Slash', shiftKey: true });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('requires exact modifiers for letters', () => {
    const { handler } = bind('k');
    press({ key: 'K', code: 'KeyK', shiftKey: true });
    press({ key: 'k', code: 'KeyK', altKey: true });
    expect(handler).not.toHaveBeenCalled();
    press({ key: 'k', code: 'KeyK' });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('falls back to the key code for non-ASCII characters', () => {
    setPlatform('MacIntel');
    const { handler } = bind('alt+a');
    press({ key: '\u00e5', code: 'KeyA', altKey: true });
    expect(handler).toHaveBeenCalledTimes(1);
    const digits = bind('ctrl+1');
    press({ key: '\u00a1', code: 'Digit1', ctrlKey: true });
    expect(digits.handler).toHaveBeenCalledTimes(1);
    const named = bind('alt+enter');
    press({ key: '\u00e9', code: 'KeyE', altKey: true });
    expect(named.handler).not.toHaveBeenCalled();
  });

  it('supports the plus key and full modifier names', () => {
    const plus = bind('mod++');
    const plusAlias = bind('ctrl+plus');
    const bare = bind('+');
    const full = bind('control+option+command+shift+x');
    press({ key: '+', code: 'Equal', ctrlKey: true });
    press({ key: '+', code: 'Equal' });
    press({ key: 'X', code: 'KeyX', ctrlKey: true, altKey: true, metaKey: true, shiftKey: true });
    expect(plus.handler).toHaveBeenCalledTimes(1);
    expect(plusAlias.handler).toHaveBeenCalledTimes(1);
    expect(bare.handler).toHaveBeenCalledTimes(1);
    expect(full.handler).toHaveBeenCalledTimes(1);
  });

  it('never matches malformed combos', () => {
    const handlers = ['', '   ', 'ctrl+', 'a+b', 'ctrl+shift'].map((combo) => bind(combo).handler);
    press({ key: 'a', code: 'KeyA', ctrlKey: true });
    press({ key: 'b', code: 'KeyB' });
    press({ key: 'Shift', code: 'ShiftLeft', ctrlKey: true, shiftKey: true });
    for (const handler of handlers) {
      expect(handler).not.toHaveBeenCalled();
    }
  });

  it('ignores key presses inside inputs, textareas, selects, and content-editable elements by default', () => {
    const { handler } = bind('escape');
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const select = document.createElement('select');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    const editableChild = document.createElement('span');
    editable.append(editableChild);
    document.body.append(input, textarea, select, editable);

    for (const target of [input, textarea, select, editableChild]) {
      press({ key: 'Escape' }, target);
    }
    expect(handler).not.toHaveBeenCalled();

    press({ key: 'Escape' }, document.body);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('treats isContentEditable and contenteditable="false" correctly', () => {
    const { handler } = bind('escape');
    const native = document.createElement('div');
    Object.defineProperty(native, 'isContentEditable', { value: true });
    const disabled = document.createElement('div');
    disabled.setAttribute('contenteditable', 'false');
    document.body.append(native, disabled);
    press({ key: 'Escape' }, native);
    expect(handler).not.toHaveBeenCalled();
    press({ key: 'Escape' }, disabled);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('handles inputs when ignoreInputs is false', () => {
    const { handler } = bind('escape', { ignoreInputs: false });
    const input = document.createElement('input');
    document.body.append(input);
    press({ key: 'Escape' }, input);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('handles events dispatched directly on window', () => {
    const { handler } = bind('escape');
    press({ key: 'Escape' }, window);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('can skip preventDefault and be disabled', () => {
    const { handler, rerender } = bind('escape', { preventDefault: false });
    const event = press({ key: 'Escape' });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(false);
    rerender({ c: 'escape', o: { enabled: false } });
    press({ key: 'Escape' });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('ignores IME composition and cleans up on unmount', () => {
    const { handler, unmount } = bind('enter');
    press({ key: 'Enter', isComposing: true });
    expect(handler).not.toHaveBeenCalled();
    unmount();
    press({ key: 'Enter' });
    expect(handler).not.toHaveBeenCalled();
  });

  it('treats a missing navigator platform as non-Apple', () => {
    restorers.push(overrideProperty(navigator, 'platform', ''));
    restorers.push(overrideProperty(navigator, 'userAgent', ''));
    const { handler } = bind('mod+k');
    press({ key: 'k', code: 'KeyK', ctrlKey: true });
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
