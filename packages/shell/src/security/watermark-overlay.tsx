'use client';
// SPDX-License-Identifier: MIT

import { cn } from '@hopeui/ui';
import * as React from 'react';

/** Props for the CSP-safe inline SVG {@link WatermarkOverlay} component. */
export interface WatermarkOverlayProps {
  /** Single line or ordered lines of watermark text rendered across the overlay pattern. */
  text: string | readonly string[];
  /** Opacity applied to the watermark overlay between `0` and `1`. Defaults to `0.09`. */
  opacity?: number;
  /** Clockwise rotation angle in degrees applied to the repeating pattern. Defaults to `-22`. */
  rotate?: number;
  /** Horizontal tile spacing in pixels. Defaults to `220`. */
  gapX?: number;
  /** Vertical tile spacing in pixels. Defaults to `140`. */
  gapY?: number;
  /** Watermark font size in pixels. Defaults to `14`. */
  fontSize?: number;
  /** Additional CSS classes merged onto the outer relative wrapper. */
  className?: string;
  /** Protected content rendered beneath the non-interactive watermark overlay. */
  children?: React.ReactNode;
}

/**
 * CSP-compatible operator watermark overlay rendered with pure React JSX inline SVG
 * `<pattern id={useId()}>` and `currentColor` fill (zero `data:` URIs, zero `<canvas>`,
 * and zero `dangerouslySetInnerHTML`).
 */
export function WatermarkOverlay({
  text,
  opacity = 0.09,
  rotate = -22,
  gapX = 220,
  gapY = 140,
  fontSize = 14,
  className,
  children,
}: WatermarkOverlayProps) {
  const reactId = React.useId();
  const patternId = `hopeui-watermark-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const lines: readonly string[] = Array.isArray(text) ? text : [text];

  const clampedOpacity = Number.isFinite(opacity) ? Math.min(1, Math.max(0, opacity)) : 0.09;
  const safeGapX = Number.isFinite(gapX) && gapX > 0 ? gapX : 220;
  const safeGapY = Number.isFinite(gapY) && gapY > 0 ? gapY : 140;
  const safeFontSize = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 14;
  const safeRotate = Number.isFinite(rotate) ? rotate : -22;
  const lineHeight = safeFontSize * 1.4;
  const startY = safeGapY / 2 - ((lines.length - 1) * lineHeight) / 2;

  return (
    <div className={cn('relative', className)}>
      {children}
      <svg
        aria-hidden="true"
        focusable="false"
        data-watermark-overlay="true"
        opacity={clampedOpacity}
        className="pointer-events-none select-none absolute inset-0 h-full w-full z-(--token-z-raised) text-fg"
      >
        <defs>
          <pattern
            id={patternId}
            width={safeGapX}
            height={safeGapY}
            patternUnits="userSpaceOnUse"
            patternTransform={`rotate(${safeRotate})`}
          >
            <text
              x={safeGapX / 2}
              y={startY}
              textAnchor="middle"
              dominantBaseline="central"
              fill="currentColor"
              fontSize={safeFontSize}
              fontFamily="inherit"
            >
              {lines.map((line, index) => (
                <tspan key={`${index}-${line}`} x={safeGapX / 2} dy={index === 0 ? 0 : lineHeight}>
                  {line}
                </tspan>
              ))}
            </text>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}
WatermarkOverlay.displayName = 'WatermarkOverlay';
