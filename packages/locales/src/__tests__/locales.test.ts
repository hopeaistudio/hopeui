// SPDX-License-Identifier: MIT

import { enUS as uiEnUS, type HopeMessages as UiHopeMessages } from '@hopeui/ui';
import { describe, expect, it } from 'vitest';
import { enUS as entryEnUS } from '../entries/en-US.js';
import { zhCN as entryZhCN } from '../entries/zh-CN.js';
import { enUS, zhCN, type HopeLocaleMessages, type HopeMessages } from '../index.js';

type AssertExact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

const _exactTypeParity: AssertExact<HopeMessages, UiHopeMessages> = true;
const _exactLocaleAlias: AssertExact<HopeLocaleMessages, UiHopeMessages> = true;
const _enSatisfiesUi: UiHopeMessages = enUS satisfies UiHopeMessages;
const _zhSatisfiesUi: UiHopeMessages = zhCN satisfies UiHopeMessages;

function extractPlaceholders(value: string): string[] {
  return [...value.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((match) => match[1] ?? '').sort();
}

function validateLocaleDictionary(
  localeName: string,
  candidate: Record<string, unknown>,
  reference: UiHopeMessages,
): void {
  const expectedNamespaces = Object.keys(reference).sort();
  const actualNamespaces = Object.keys(candidate).sort();

  if (actualNamespaces.join(',') !== expectedNamespaces.join(',')) {
    throw new Error(
      `[HUI-REL-LOCALE-001] Locale "${localeName}" namespaces mismatch: expected [${expectedNamespaces.join(', ')}], received [${actualNamespaces.join(', ')}]`,
    );
  }

  for (const namespace of expectedNamespaces as Array<keyof UiHopeMessages>) {
    const refGroup = reference[namespace] as Record<string, string>;
    const candGroup = candidate[namespace];
    if (typeof candGroup !== 'object' || candGroup === null || Array.isArray(candGroup)) {
      throw new Error(
        `[HUI-REL-LOCALE-001] Locale "${localeName}" namespace "${namespace}" must be a plain object`,
      );
    }
    const candRecord = candGroup as Record<string, unknown>;
    const expectedKeys = Object.keys(refGroup).sort();
    const actualKeys = Object.keys(candRecord).sort();
    if (actualKeys.join(',') !== expectedKeys.join(',')) {
      throw new Error(
        `[HUI-REL-LOCALE-001] Locale "${localeName}.${namespace}" keys mismatch: expected [${expectedKeys.join(', ')}], received [${actualKeys.join(', ')}]`,
      );
    }

    for (const [key, refVal] of Object.entries(refGroup)) {
      const candVal = candRecord[key];
      if (typeof candVal !== 'string' || candVal.trim().length === 0) {
        throw new Error(
          `[HUI-REL-LOCALE-001] Locale "${localeName}.${namespace}.${key}" must be a non-empty string`,
        );
      }
      const refPlaceholders = extractPlaceholders(refVal);
      const candPlaceholders = extractPlaceholders(candVal);
      if (candPlaceholders.join(',') !== refPlaceholders.join(',')) {
        throw new Error(
          `[HUI-REL-LOCALE-001] Locale "${localeName}.${namespace}.${key}" placeholder mismatch: expected [${refPlaceholders.join(', ')}], received [${candPlaceholders.join(', ')}]`,
        );
      }
    }
  }
}

describe('@hopeui/locales', () => {
  it('matches @hopeui/ui built-in enUS dictionary and type contract exactly', () => {
    expect(_exactTypeParity).toBe(true);
    expect(_exactLocaleAlias).toBe(true);
    expect(_enSatisfiesUi).toBe(enUS);
    expect(_zhSatisfiesUi).toBe(zhCN);
    expect(enUS).toEqual(uiEnUS);
    expect(entryEnUS).toEqual(enUS);
    expect(entryZhCN).toEqual(zhCN);
  });

  it('has 100% key parity, non-empty strings, and identical placeholder sets between enUS and zhCN', () => {
    expect(() =>
      validateLocaleDictionary('en-US', enUS as unknown as Record<string, unknown>, uiEnUS),
    ).not.toThrow();
    expect(() =>
      validateLocaleDictionary('zh-CN', zhCN as unknown as Record<string, unknown>, uiEnUS),
    ).not.toThrow();

    expect(enUS.slider.label).toBe('Slider');
    expect(enUS.themeSwitcher.crimson).toBe('Crimson');
    expect(enUS.themeSwitcher.violet).toBe('Violet');
    expect(enUS.themeSwitcher.gold).toBe('Gold');
    expect(enUS.themeSwitcher.green).toBe('Green');
    expect(enUS.ai.truncated).toBe('Message truncated at 2 MiB limit.');
    expect(enUS.ai.cancelled).toBe('Generation stopped.');
    expect(enUS.shell.notificationsAll).toBe('All');
    expect(enUS.shell.notificationsUnread).toBe('Unread');
    expect(enUS.security.passwordLabel).toBe('Password');
    expect(enUS.security.secretUnavailable).toBe('This secret is no longer available.');

    expect(zhCN.slider.label.length).toBeGreaterThan(0);
    expect(zhCN.themeSwitcher.crimson.length).toBeGreaterThan(0);
    expect(zhCN.themeSwitcher.violet.length).toBeGreaterThan(0);
    expect(zhCN.themeSwitcher.gold.length).toBeGreaterThan(0);
    expect(zhCN.themeSwitcher.green.length).toBeGreaterThan(0);
    expect(zhCN.ai.truncated.length).toBeGreaterThan(0);
    expect(zhCN.ai.cancelled.length).toBeGreaterThan(0);
    expect(zhCN.shell.notificationsAll.length).toBeGreaterThan(0);
    expect(zhCN.shell.notificationsUnread.length).toBeGreaterThan(0);
    expect(zhCN.security.passwordLabel.length).toBeGreaterThan(0);
    expect(zhCN.security.secretUnavailable.length).toBeGreaterThan(0);
  });

  it('reports [HUI-REL-LOCALE-001] when a locale dictionary is missing keys or mismatches placeholders', () => {
    const missingSlider = { ...enUS } as unknown as Record<string, unknown>;
    delete missingSlider.slider;
    expect(() => validateLocaleDictionary('broken-ns', missingSlider, uiEnUS)).toThrow(
      /\[HUI-REL-LOCALE-001\]/,
    );

    const missingKey = {
      ...enUS,
      themeSwitcher: { ...enUS.themeSwitcher },
    } as unknown as Record<string, Record<string, unknown>>;
    delete missingKey.themeSwitcher?.crimson;
    expect(() => validateLocaleDictionary('broken-key', missingKey, uiEnUS)).toThrow(
      /\[HUI-REL-LOCALE-001\]/,
    );

    const badPlaceholder = {
      ...enUS,
      pagination: { ...enUS.pagination, pageOf: 'Page {page}' },
    } as unknown as Record<string, unknown>;
    expect(() => validateLocaleDictionary('broken-placeholder', badPlaceholder, uiEnUS)).toThrow(
      /\[HUI-REL-LOCALE-001\]/,
    );
  });
});
