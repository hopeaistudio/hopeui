// SPDX-License-Identifier: MIT
'use client';

import { useEffect } from 'react';
import { getWindow } from './internal/dom.js';
import { useLatest } from './use-latest.js';

/**
 * Options for {@link useHotkeys}.
 */
export interface UseHotkeysOptions {
  /** Whether the shortcut is active. Defaults to `true`. */
  enabled?: boolean;
  /** Call `event.preventDefault()` when the shortcut matches. Defaults to `true`. */
  preventDefault?: boolean;
  /**
   * Ignore key presses that originate from `input`, `textarea`, `select`, or content-editable
   * elements. Defaults to `true`.
   */
  ignoreInputs?: boolean;
}

interface ParsedHotkey {
  key: string;
  mod: boolean;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
}

const KEY_ALIASES: Readonly<Record<string, string>> = {
  esc: 'escape',
  return: 'enter',
  space: ' ',
  spacebar: ' ',
  plus: '+',
  up: 'arrowup',
  down: 'arrowdown',
  left: 'arrowleft',
  right: 'arrowright',
  del: 'delete',
};

const SYMBOL_CODES: Readonly<Record<string, string>> = {
  '/': 'Slash',
  '.': 'Period',
  ',': 'Comma',
  ';': 'Semicolon',
  "'": 'Quote',
  '[': 'BracketLeft',
  ']': 'BracketRight',
  '\\': 'Backslash',
  '-': 'Minus',
  '=': 'Equal',
  '`': 'Backquote',
};

function parseHotkey(combo: string): ParsedHotkey | null {
  const normalized = combo.trim().toLowerCase();
  if (normalized === '') {
    return null;
  }
  let parts: string[];
  if (normalized === '+') {
    parts = ['+'];
  } else if (normalized.endsWith('++')) {
    parts = [...normalized.slice(0, -2).split('+'), '+'];
  } else {
    parts = normalized.split('+');
  }
  const parsed: ParsedHotkey = {
    key: '',
    mod: false,
    ctrl: false,
    meta: false,
    alt: false,
    shift: false,
  };
  for (const rawPart of parts) {
    const part = rawPart.trim();
    switch (part) {
      case 'mod':
        parsed.mod = true;
        break;
      case 'ctrl':
      case 'control':
        parsed.ctrl = true;
        break;
      case 'meta':
      case 'cmd':
      case 'command':
        parsed.meta = true;
        break;
      case 'alt':
      case 'option':
        parsed.alt = true;
        break;
      case 'shift':
        parsed.shift = true;
        break;
      default:
        if (part === '' || parsed.key !== '') {
          return null;
        }
        parsed.key = KEY_ALIASES[part] ?? part;
    }
  }
  return parsed.key === '' ? null : parsed;
}

function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const userAgentData = (navigator as Navigator & { userAgentData?: { platform?: string } })
    .userAgentData;
  const platform = userAgentData?.platform || navigator.platform || navigator.userAgent || '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

function codeForKey(key: string): string | undefined {
  if (/^[a-z]$/.test(key)) {
    return `Key${key.toUpperCase()}`;
  }
  if (/^[0-9]$/.test(key)) {
    return `Digit${key}`;
  }
  return SYMBOL_CODES[key];
}

function isPrintableAscii(key: string): boolean {
  return key.length === 1 && key >= ' ' && key <= '~';
}

function isSymbolKey(key: string): boolean {
  return isPrintableAscii(key) && !/^[a-z0-9 ]$/.test(key);
}

function matchesHotkey(hotkey: ParsedHotkey, event: KeyboardEvent, apple: boolean): boolean {
  const wantCtrl = hotkey.ctrl || (hotkey.mod && !apple);
  const wantMeta = hotkey.meta || (hotkey.mod && apple);
  if (event.ctrlKey !== wantCtrl || event.metaKey !== wantMeta || event.altKey !== hotkey.alt) {
    return false;
  }
  const eventKey = typeof event.key === 'string' ? event.key.toLowerCase() : '';
  const keyMatches = eventKey === hotkey.key;
  // Fall back to the physical key code when the produced character is not plain ASCII (for
  // example Option-modified keys on macOS or non-Latin layouts), or when a shifted symbol such as
  // `shift+/` produces a different character (`?` on US layouts).
  const codeFallbackAllowed =
    !isPrintableAscii(eventKey) || (hotkey.shift && isSymbolKey(hotkey.key));
  const code = codeForKey(hotkey.key);
  const codeMatches = codeFallbackAllowed && code !== undefined && event.code === code;
  if (!keyMatches && !codeMatches) {
    return false;
  }
  if (event.shiftKey === hotkey.shift) {
    return true;
  }
  // A symbol written without `shift` (for example `?`) may require Shift on the active layout.
  return !hotkey.shift && keyMatches && isSymbolKey(hotkey.key);
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).tagName !== 'string') {
    return false;
  }
  const element = target as HTMLElement;
  const tagName = element.tagName.toUpperCase();
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  if (element.isContentEditable) {
    return true;
  }
  const editableHost = element.closest('[contenteditable]');
  return editableHost !== null && editableHost.getAttribute('contenteditable') !== 'false';
}

/**
 * Registers a global keyboard shortcut on `window` (`keydown`).
 *
 * Combo syntax: modifiers and one key joined by `+`, case-insensitive, for example `mod+k`,
 * `shift+/`, `ctrl+alt+delete`, or `escape`. Supported modifiers are `mod`, `ctrl`, `meta`
 * (aliases `cmd`, `command`), `alt` (alias `option`), and `shift`. `mod` maps to the Meta (Command)
 * key on Apple platforms and to Control elsewhere; the platform is detected lazily at key press
 * time from `navigator.userAgentData`, `navigator.platform`, or `navigator.userAgent`. Key aliases
 * include `esc`, `return`, `space`, `plus`, `up`, `down`, `left`, `right`, and `del`; use `mod++`
 * or `mod+plus` for the plus key.
 *
 * Modifiers must match exactly. A symbol key written without `shift` (such as `?`) also matches
 * when the active layout requires Shift to produce it. Key presses during IME composition are
 * ignored. An empty or malformed combo never matches.
 *
 * @param combo - Shortcut description such as `mod+k`.
 * @param handler - Called with the keyboard event when the shortcut matches.
 * @param options - `enabled`, `preventDefault`, and `ignoreInputs` flags.
 */
export function useHotkeys(
  combo: string,
  handler: (event: KeyboardEvent) => void,
  options: UseHotkeysOptions = {},
): void {
  const { enabled = true, preventDefault = true, ignoreInputs = true } = options;
  const handlerRef = useLatest(handler);

  useEffect(() => {
    const win = getWindow();
    const hotkey = parseHotkey(combo);
    if (!enabled || !win || !hotkey) {
      return undefined;
    }
    const listener = (event: KeyboardEvent) => {
      if (event.isComposing) {
        return;
      }
      if (ignoreInputs && isEditableTarget(event.target)) {
        return;
      }
      if (!matchesHotkey(hotkey, event, isApplePlatform())) {
        return;
      }
      if (preventDefault) {
        event.preventDefault();
      }
      handlerRef.current(event);
    };
    win.addEventListener('keydown', listener);
    return () => win.removeEventListener('keydown', listener);
  }, [combo, enabled, preventDefault, ignoreInputs, handlerRef]);
}
