// SPDX-License-Identifier: MIT
'use client';

import { Avatar as BaseAvatar } from '@base-ui/react/avatar';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** CVA class generator for Avatar sizing variants. */
export const avatarVariants = cva(
  'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-panel-2 align-middle font-medium text-fg select-none',
  {
    variants: {
      size: {
        sm: 'h-7 w-7 text-xs',
        md: 'h-9 w-9 text-sm',
        lg: 'h-12 w-12 text-base',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
);

/** Image element rendered inside {@link Avatar} when a media source is available. */
export const AvatarImage = React.forwardRef<
  HTMLImageElement,
  React.ComponentPropsWithoutRef<typeof BaseAvatar.Image>
>(function AvatarImage({ className, ...props }, ref) {
  return (
    <BaseAvatar.Image
      ref={ref}
      className={
        typeof className === 'function'
          ? (state) => cn('h-full w-full object-cover', className(state))
          : cn('h-full w-full object-cover', className)
      }
      {...props}
    />
  );
});
AvatarImage.displayName = 'AvatarImage';

/** Fallback initials or placeholder rendered inside {@link Avatar} when no image is loaded. */
export const AvatarFallback = React.forwardRef<
  HTMLSpanElement,
  React.ComponentPropsWithoutRef<typeof BaseAvatar.Fallback>
>(function AvatarFallback({ className, ...props }, ref) {
  return (
    <BaseAvatar.Fallback
      ref={ref}
      className={
        typeof className === 'function'
          ? (state) =>
              cn(
                'flex h-full w-full items-center justify-center rounded-full bg-panel-2 font-medium text-fg',
                className(state),
              )
          : cn(
              'flex h-full w-full items-center justify-center rounded-full bg-panel-2 font-medium text-fg',
              className,
            )
      }
      {...props}
    />
  );
});
AvatarFallback.displayName = 'AvatarFallback';

/** Props for the {@link Avatar} primitive supporting both shorthand props and explicit children. */
export interface AvatarProps
  extends
    Omit<React.ComponentPropsWithoutRef<typeof BaseAvatar.Root>, 'className'>,
    VariantProps<typeof avatarVariants> {
  src?: string;
  alt: string;
  fallback?: React.ReactNode;
  className?: string;
}

/** Accessible user avatar built on Base UI Avatar with image loading states and fallback initials. */
export const Avatar = React.forwardRef<HTMLSpanElement, AvatarProps>(function Avatar(
  { src, alt, fallback, size, className, children, ...props },
  ref,
) {
  const resolvedFallback = fallback ?? alt.trim().slice(0, 2).toUpperCase();

  return (
    <BaseAvatar.Root ref={ref} className={cn(avatarVariants({ size }), className)} {...props}>
      {children ?? (
        <>
          {src ? <AvatarImage src={src} alt={alt} /> : null}
          <AvatarFallback>{resolvedFallback}</AvatarFallback>
        </>
      )}
    </BaseAvatar.Root>
  );
});
Avatar.displayName = 'Avatar';
