'use client';
// SPDX-License-Identifier: MIT

import type { zodResolver } from '@hookform/resolvers/zod';
import { HopeUIError } from '@hopeui/core';
import * as React from 'react';
import {
  useForm,
  type FieldValues,
  type Resolver,
  type UseFormProps,
  type UseFormReturn,
} from 'react-hook-form';
import type { z } from 'zod';

/** Type of the `zodResolver` factory exported by `@hookform/resolvers/zod`. */
export type ZodResolverFactory = typeof zodResolver;

let cachedZodResolver: ZodResolverFactory | null = null;
let inFlightZodResolver: Promise<ZodResolverFactory> | null = null;

/** Options accepted by {@link useZodForm} binding a Zod v4 schema to `react-hook-form`. */
export interface UseZodFormOptions<TSchema extends z.ZodType<unknown, FieldValues>> extends Omit<
  UseFormProps<z.input<TSchema>, unknown, z.output<TSchema>>,
  'resolver'
> {
  /** Zod v4 schema validating input values and transforming parsed output values. */
  schema: TSchema;
  /** Optional pre-built resolver overriding the lazy-loaded `zodResolver(schema)`. */
  resolver?: Resolver<z.input<TSchema>, unknown, z.output<TSchema>>;
}

/**
 * Dynamically loads `@hookform/resolvers/zod` on demand and caches its `zodResolver` helper.
 * Throws `HopeUIError('HUI-SHELL-FORM-001')` when optional peer dependencies
 * `@hookform/resolvers` or `zod` are unavailable at runtime.
 */
export async function loadZodResolver(): Promise<ZodResolverFactory> {
  if (cachedZodResolver) {
    return cachedZodResolver;
  }
  if (!inFlightZodResolver) {
    inFlightZodResolver = (async (): Promise<ZodResolverFactory> => {
      try {
        const mod = await import('@hookform/resolvers/zod');
        if (typeof mod?.zodResolver !== 'function') {
          throw new Error('zodResolver export was not found in @hookform/resolvers/zod.');
        }
        cachedZodResolver = mod.zodResolver;
        return mod.zodResolver;
      } catch (error) {
        throw new HopeUIError(
          'HUI-SHELL-FORM-001',
          'Optional peers @hookform/resolvers and zod are required for loadZodResolver().',
          { cause: error instanceof Error ? error.message : String(error) },
        );
      }
    })().catch((error: unknown) => {
      inFlightZodResolver = null;
      throw error;
    });
  }
  return inFlightZodResolver;
}

function createLazyZodResolver<TSchema extends z.ZodType<unknown, FieldValues>>(
  schema: TSchema,
): Resolver<z.input<TSchema>, unknown, z.output<TSchema>> {
  let resolvedInner: Resolver<z.input<TSchema>, unknown, z.output<TSchema>> | null = null;
  return async (values, context, options) => {
    if (!resolvedInner) {
      const factory = await loadZodResolver();
      resolvedInner = factory(schema) as unknown as Resolver<
        z.input<TSchema>,
        unknown,
        z.output<TSchema>
      >;
    }
    return resolvedInner(values, context, options);
  };
}

/**
 * Strongly typed `react-hook-form` wrapper binding a Zod v4 schema's distinct `z.input<TSchema>`
 * and `z.output<TSchema>` types (such as `z.coerce.*` and `z.pipe`). Lazily loads
 * `@hookform/resolvers/zod` via {@link loadZodResolver} on first validation when no custom
 * `resolver` is supplied so consumers without `@hookform/resolvers` can still import other
 * `@hopeui/shell/form` primitives without an ESM module-resolution crash.
 */
export function useZodForm<TSchema extends z.ZodType<unknown, FieldValues>>({
  schema,
  resolver,
  ...formProps
}: UseZodFormOptions<TSchema>): UseFormReturn<z.input<TSchema>, unknown, z.output<TSchema>> {
  const lazyResolver = React.useMemo(() => createLazyZodResolver(schema), [schema]);

  const resolvedResolver = resolver ?? lazyResolver;

  return useForm<z.input<TSchema>, unknown, z.output<TSchema>>({
    ...formProps,
    resolver: resolvedResolver,
  });
}
