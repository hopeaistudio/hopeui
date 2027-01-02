// SPDX-License-Identifier: MIT

import type { useRender } from '@base-ui/react/use-render';
import { HopeUIError } from '@hopeui/core';
import * as React from 'react';

/** Props supporting both legacy `asChild` and Base UI `render` element composition. */
export interface PolymorphicProps<Render = useRender.RenderProp<Record<string, unknown>>> {
  asChild?: boolean;
  render?: Render;
  children?: React.ReactNode;
}

/** Normalized `render` / `children` pair ready to pass to Base UI primitives or `useRender`. */
export interface ResolvedRenderProps<Render = useRender.RenderProp<Record<string, unknown>>> {
  render: Render | React.ReactElement | undefined;
  children: React.ReactNode;
  isNonButtonIntrinsic: boolean;
}

/**
 * Bridge legacy `asChild` composition onto Base UI's `render` prop.
 * Throws `HopeUIError` (`HUI-UI-RENDER-001`) when `asChild` is true without a single valid
 * non-Fragment React element child.
 */
export function resolveRenderProps<Render = useRender.RenderProp<Record<string, unknown>>>({
  asChild,
  render,
  children,
}: PolymorphicProps<Render>): ResolvedRenderProps<Render> {
  if (render !== undefined || !asChild) {
    const isNonButtonIntrinsic =
      React.isValidElement(render) && typeof render.type === 'string' && render.type !== 'button';
    return { render, children, isNonButtonIntrinsic };
  }

  if (
    React.Children.count(children) !== 1 ||
    !React.isValidElement(children) ||
    children.type === React.Fragment
  ) {
    throw new HopeUIError(
      'HUI-UI-RENDER-001',
      'asChild requires a single valid ReactElement child (not a Fragment). Pass a single element or use the render prop.',
    );
  }

  const child = children as React.ReactElement<{ children?: React.ReactNode }>;
  const isNonButtonIntrinsic = typeof child.type === 'string' && child.type !== 'button';

  return {
    render: child,
    children: child.props.children,
    isNonButtonIntrinsic,
  };
}
