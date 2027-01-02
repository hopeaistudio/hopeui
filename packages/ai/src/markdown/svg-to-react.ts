// SPDX-License-Identifier: MIT

import { HopeUIError } from '@hopeui/core';
import * as React from 'react';

/** Options controlling SVG-to-React sanitization and security violation reporting. */
export interface ParseSvgOptions {
  onSecurityViolation?: (error: HopeUIError) => void;
  strict?: boolean;
}

const ALLOWED_SVG_TAGS: Readonly<Record<string, string>> = {
  svg: 'svg',
  g: 'g',
  defs: 'defs',
  symbol: 'symbol',
  use: 'use',
  marker: 'marker',
  clippath: 'clipPath',
  mask: 'mask',
  lineargradient: 'linearGradient',
  radialgradient: 'radialGradient',
  stop: 'stop',
  path: 'path',
  rect: 'rect',
  circle: 'circle',
  ellipse: 'ellipse',
  line: 'line',
  polyline: 'polyline',
  polygon: 'polygon',
  text: 'text',
  tspan: 'tspan',
  title: 'title',
  desc: 'desc',
  a: 'a',
  pattern: 'pattern',
};

const DANGEROUS_SVG_TAGS = new Set([
  'script',
  'foreignobject',
  'style',
  'iframe',
  'image',
  'object',
  'embed',
  'audio',
  'video',
  'animate',
  'animatetransform',
  'animatemotion',
  'set',
  'handler',
]);

const SVG_ATTR_MAP: Readonly<Record<string, string>> = {
  id: 'id',
  class: 'className',
  role: 'role',
  tabindex: 'tabIndex',
  xmlns: 'xmlns',
  'xml:space': 'xmlSpace',
  'xml:lang': 'xmlLang',
  viewbox: 'viewBox',
  preserveaspectratio: 'preserveAspectRatio',
  width: 'width',
  height: 'height',
  x: 'x',
  y: 'y',
  x1: 'x1',
  y1: 'y1',
  x2: 'x2',
  y2: 'y2',
  cx: 'cx',
  cy: 'cy',
  r: 'r',
  rx: 'rx',
  ry: 'ry',
  dx: 'dx',
  dy: 'dy',
  d: 'd',
  points: 'points',
  transform: 'transform',
  fill: 'fill',
  'fill-opacity': 'fillOpacity',
  'fill-rule': 'fillRule',
  stroke: 'stroke',
  'stroke-width': 'strokeWidth',
  'stroke-dasharray': 'strokeDasharray',
  'stroke-dashoffset': 'strokeDashoffset',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-miterlimit': 'strokeMiterlimit',
  'stroke-opacity': 'strokeOpacity',
  opacity: 'opacity',
  'clip-path': 'clipPath',
  'clip-rule': 'clipRule',
  mask: 'mask',
  'marker-start': 'markerStart',
  'marker-mid': 'markerMid',
  'marker-end': 'markerEnd',
  markerwidth: 'markerWidth',
  markerheight: 'markerHeight',
  markerunits: 'markerUnits',
  refx: 'refX',
  refy: 'refY',
  orient: 'orient',
  'font-family': 'fontFamily',
  'font-size': 'fontSize',
  'font-weight': 'fontWeight',
  'font-style': 'fontStyle',
  'text-anchor': 'textAnchor',
  'dominant-baseline': 'dominantBaseline',
  'alignment-baseline': 'alignmentBaseline',
  'letter-spacing': 'letterSpacing',
  'word-spacing': 'wordSpacing',
  'text-decoration': 'textDecoration',
  textlength: 'textLength',
  lengthadjust: 'lengthAdjust',
  offset: 'offset',
  'stop-color': 'stopColor',
  'stop-opacity': 'stopOpacity',
  gradientunits: 'gradientUnits',
  gradienttransform: 'gradientTransform',
  patternunits: 'patternUnits',
  patterncontentunits: 'patternContentUnits',
  patterntransform: 'patternTransform',
  maskunits: 'maskUnits',
  clippathunits: 'clipPathUnits',
  spreadmethod: 'spreadMethod',
  fx: 'fx',
  fy: 'fy',
  'pointer-events': 'pointerEvents',
  'shape-rendering': 'shapeRendering',
  'color-interpolation': 'colorInterpolation',
  'color-interpolation-filters': 'colorInterpolationFilters',
  'vector-effect': 'vectorEffect',
  'paint-order': 'paintOrder',
  color: 'color',
  visibility: 'visibility',
  display: 'display',
  overflow: 'overflow',
  href: 'href',
  'xlink:href': 'href',
  'xlink:title': 'xlinkTitle',
};

const PAINT_REF_ATTRS = new Set([
  'fill',
  'stroke',
  'clip-path',
  'mask',
  'marker-start',
  'marker-mid',
  'marker-end',
]);

const UNSAFE_SCHEME_RE = /^\s*(?:javascript|data|vbscript)\s*:/i;
const LOCAL_FRAGMENT_HREF_RE = /^#[A-Za-z0-9_.:-]+$/;
const SAFE_HREF_RE = /^(?:#[^\s]*|https?:\/\/[^\s]+|\/(?![/\\])[^\s]*|\.\.?\/[^\s]*)$/i;
const DANGEROUS_CSS_VALUE_RE =
  /(?:url\s*\(|expression\s*\(|javascript\s*:|vbscript\s*:|data\s*:|@import|-moz-binding)/i;
const SAFE_CSS_PROPERTIES = new Set([
  'color',
  'background',
  'background-color',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-opacity',
  'opacity',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-anchor',
  'text-decoration',
  'dominant-baseline',
  'alignment-baseline',
  'white-space',
  'display',
  'visibility',
  'overflow',
  'max-width',
  'max-height',
  'min-width',
  'min-height',
  'width',
  'height',
  'transform',
  'transform-origin',
  'pointer-events',
  'shape-rendering',
  'vector-effect',
]);

function stripControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      out += input[i];
    }
  }
  return out.trim();
}

function cssPropToCamel(prop: string): string {
  if (prop.startsWith('--')) {
    return prop;
  }
  return prop.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
}

function reportViolation(
  message: string,
  details: Record<string, unknown>,
  options?: ParseSvgOptions,
): void {
  const err = new HopeUIError('HUI-AI-XSS-001', message, details);
  options?.onSecurityViolation?.(err);
  if (options?.strict) {
    throw err;
  }
}

function parseSafeStyle(
  rawStyle: string,
  options?: ParseSvgOptions,
): Record<string, string> | undefined {
  const result: Record<string, string> = {};
  const declarations = rawStyle.split(';');
  for (const decl of declarations) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx <= 0) {
      continue;
    }
    const rawProp = decl.slice(0, colonIdx).trim().toLowerCase();
    const rawVal = decl.slice(colonIdx + 1).trim();
    if (!rawProp || !rawVal) {
      continue;
    }
    const cleanedVal = stripControlChars(rawVal);
    if (cleanedVal.includes('\\') || DANGEROUS_CSS_VALUE_RE.test(cleanedVal)) {
      reportViolation(
        `Blocked unsafe CSS value in SVG inline style for "${rawProp}".`,
        { property: rawProp },
        options,
      );
      continue;
    }
    if (rawProp.startsWith('--mermaid-') || rawProp.startsWith('--_')) {
      result[rawProp] = cleanedVal;
      continue;
    }
    if (SAFE_CSS_PROPERTIES.has(rawProp)) {
      result[cssPropToCamel(rawProp)] = cleanedVal;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function sanitizeHref(
  rawValue: string,
  canonicalTag: string,
  options?: ParseSvgOptions,
): string | null {
  const cleaned = stripControlChars(rawValue);
  if (canonicalTag !== 'a') {
    if (!LOCAL_FRAGMENT_HREF_RE.test(cleaned)) {
      reportViolation(
        `Blocked non-local SVG href reference on <${canonicalTag}>.`,
        { tagName: canonicalTag, value: cleaned },
        options,
      );
      return null;
    }
    return cleaned;
  }
  if (UNSAFE_SCHEME_RE.test(cleaned)) {
    reportViolation(
      'Blocked unsafe URL scheme in SVG href attribute.',
      { value: cleaned },
      options,
    );
    return null;
  }
  if (!SAFE_HREF_RE.test(cleaned)) {
    reportViolation('Blocked disallowed URL in SVG href attribute.', { value: cleaned }, options);
    return null;
  }
  return cleaned;
}

function sanitizePaintReference(
  attrName: string,
  rawValue: string,
  options?: ParseSvgOptions,
): string | null {
  const cleaned = stripControlChars(rawValue);
  if (/url\s*\(/i.test(cleaned)) {
    // Only allow internal local fragment references such as url(#arrowhead).
    const match = /^url\(\s*['"]?(#[A-Za-z0-9_.:-]+)['"]?\s*\)$/i.exec(cleaned);
    if (!match) {
      reportViolation(
        `Blocked non-local url() reference in SVG "${attrName}" attribute.`,
        { attribute: attrName },
        options,
      );
      return null;
    }
    return `url(${match[1]})`;
  }
  if (UNSAFE_SCHEME_RE.test(cleaned)) {
    reportViolation(
      `Blocked unsafe scheme in SVG "${attrName}" attribute.`,
      { attribute: attrName },
      options,
    );
    return null;
  }
  return cleaned;
}

function convertElement(
  element: Element,
  key: number,
  options?: ParseSvgOptions,
): React.ReactElement | null {
  const lowerTag = (element.localName || element.tagName).toLowerCase();
  if (DANGEROUS_SVG_TAGS.has(lowerTag)) {
    reportViolation(`Blocked forbidden SVG element <${lowerTag}>.`, { tagName: lowerTag }, options);
    return null;
  }
  const canonicalTag = ALLOWED_SVG_TAGS[lowerTag];
  if (!canonicalTag) {
    return null;
  }

  const reactProps: Record<string, unknown> = { key };
  for (let i = 0; i < element.attributes.length; i += 1) {
    const attr = element.attributes[i];
    const lowerName = attr.name.toLowerCase();
    const rawValue = attr.value;

    if (lowerName.startsWith('on')) {
      reportViolation(
        `Blocked inline event handler attribute "${attr.name}" on SVG <${canonicalTag}>.`,
        { attribute: attr.name, tagName: canonicalTag },
        options,
      );
      continue;
    }

    if (lowerName === 'xmlns:xlink') {
      continue;
    }

    if (lowerName === 'style') {
      const safeStyle = parseSafeStyle(rawValue, options);
      if (safeStyle) {
        reactProps.style = safeStyle;
      }
      continue;
    }

    if (lowerName === 'href' || lowerName === 'xlink:href') {
      const safeHref = sanitizeHref(rawValue, canonicalTag, options);
      if (safeHref) {
        reactProps.href = safeHref;
        if (canonicalTag === 'a' && /^https?:\/\//i.test(safeHref)) {
          reactProps.target = '_blank';
          reactProps.rel = 'noopener noreferrer nofollow';
        }
      }
      continue;
    }

    if (PAINT_REF_ATTRS.has(lowerName)) {
      const safePaint = sanitizePaintReference(lowerName, rawValue, options);
      if (safePaint !== null) {
        const mappedKey = SVG_ATTR_MAP[lowerName];
        if (mappedKey) {
          reactProps[mappedKey] = safePaint;
        }
      }
      continue;
    }

    if (lowerName.startsWith('aria-') || lowerName.startsWith('data-')) {
      reactProps[lowerName] = rawValue;
      continue;
    }

    const mappedName = SVG_ATTR_MAP[lowerName];
    if (mappedName) {
      reactProps[mappedName] = rawValue;
    }
  }

  const children: React.ReactNode[] = [];
  for (let i = 0; i < element.childNodes.length; i += 1) {
    const child = element.childNodes[i];
    if (child.nodeType === 3) {
      const text = child.textContent;
      if (text !== null && text.length > 0) {
        children.push(text);
      }
    } else if (child.nodeType === 1) {
      const converted = convertElement(child as Element, i, options);
      if (converted !== null) {
        children.push(converted);
      }
    }
  }

  return React.createElement(canonicalTag, reactProps, ...children);
}

/**
 * Parses an SVG string with `DOMParser('image/svg+xml')`, enforces a strict 24-tag pure
 * geometric/text SVG allowlist, strips executable elements (`<script>`, `<foreignObject>`,
 * `<style>`, `<iframe>`, `<image>`, `<object>`, `<embed>`), `on*` event attributes, unsafe
 * URL schemes, and unsafe CSS expressions (reporting `HUI-AI-XSS-001`), and recursively
 * constructs a pure React element tree via `React.createElement` (zero `dangerouslySetInnerHTML`).
 * Throws `HUI-AI-MERMAID-001` when `DOMParser` is unavailable or XML parsing fails.
 */
export function parseSvgToReactElement(
  svgString: string,
  options?: ParseSvgOptions,
): React.ReactElement {
  if (typeof globalThis.DOMParser !== 'function') {
    throw new HopeUIError(
      'HUI-AI-MERMAID-001',
      'DOMParser is unavailable in the current environment; cannot convert SVG to React elements.',
    );
  }
  if (typeof svgString !== 'string' || svgString.trim().length === 0) {
    throw new HopeUIError('HUI-AI-MERMAID-001', 'SVG input must be a non-empty string.');
  }

  const parser = new globalThis.DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const parserError =
    doc.getElementsByTagName('parsererror').length > 0 || doc.querySelector('parsererror') !== null;
  if (parserError || !doc.documentElement) {
    throw new HopeUIError('HUI-AI-MERMAID-001', 'Failed to parse Mermaid SVG output as valid XML.');
  }

  const rootTag = (doc.documentElement.localName || doc.documentElement.tagName).toLowerCase();
  if (rootTag !== 'svg') {
    throw new HopeUIError(
      'HUI-AI-MERMAID-001',
      `Expected root <svg> element but received <${rootTag}>.`,
    );
  }

  const rootElement = convertElement(doc.documentElement, 0, options);
  if (!rootElement) {
    throw new HopeUIError('HUI-AI-MERMAID-001', 'Failed to convert SVG root element to React.');
  }
  return rootElement;
}
