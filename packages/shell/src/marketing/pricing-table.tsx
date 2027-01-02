'use client';
// SPDX-License-Identifier: MIT

import { useControllableState } from '@hopeui/hooks/use-controllable-state';
import { Badge } from '@hopeui/ui/badge';
import { useHope } from '@hopeui/ui/provider';
import { SegmentedControl } from '@hopeui/ui/segmented-control';
import { Heading, type HeadingProps } from '@hopeui/ui/typography';
import { cn } from '@hopeui/ui/utils';
import { Check } from 'lucide-react';
import * as React from 'react';

/** Billing cycle values supported by {@link PricingTable}. */
export type BillingPeriod = 'monthly' | 'annual';

/** Price specification accepting either a static node or monthly/annual values. */
export type PricingPlanPrice =
  | React.ReactNode
  | {
      /** Price rendered when the monthly billing cycle is active. */
      monthly: React.ReactNode;
      /** Price rendered when the annual billing cycle is active. */
      annual: React.ReactNode;
    };

/** Subscription tier definition displayed in {@link PricingTable}. */
export interface PricingPlan {
  /** Stable unique identifier for the pricing tier. */
  id: string;
  /** Visible tier name. */
  name: React.ReactNode;
  /** Optional short summary of the tier. */
  description?: React.ReactNode;
  /** Static price node or `{ monthly, annual }` period map. */
  price?: PricingPlanPrice;
  /** Shorthand monthly price used when `price` is omitted. */
  monthlyPrice?: React.ReactNode;
  /** Shorthand annual price used when `price` is omitted. */
  annualPrice?: React.ReactNode;
  /** Optional billing cadence suffix rendered next to the price. */
  priceSuffix?: React.ReactNode;
  /** Optional badge label; defaults to `messages.marketing.recommended` when `recommended` is true. */
  badge?: React.ReactNode;
  /** Highlights this plan as the recommended option. */
  recommended?: boolean;
  /** Ordered list of included features rendered in an accessible list. */
  features: readonly React.ReactNode[];
  /** Optional call-to-action slot rendered at the bottom of the card. */
  action?: React.ReactNode;
}

/** Props for the marketing {@link PricingTable} comparison block. */
export interface PricingTableProps extends React.HTMLAttributes<HTMLElement> {
  /** Ordered list of subscription plans to compare. */
  plans: readonly PricingPlan[];
  /** Controlled active billing cycle (`'monthly' | 'annual'`). */
  billingPeriod?: BillingPeriod;
  /** Initial billing cycle in uncontrolled mode. Defaults to `'monthly'`. */
  defaultBillingPeriod?: BillingPeriod;
  /** Callback invoked when the active billing cycle changes. */
  onBillingPeriodChange?: (period: BillingPeriod) => void;
  /** Renders the monthly/annual segmented toggle when true. Defaults to `true`. */
  showBillingToggle?: boolean;
  /** Optional heading rendered above the pricing comparison grid. */
  heading?: React.ReactNode;
  /** Semantic heading level for the optional section heading. Defaults to `2`. */
  headingLevel?: HeadingProps['level'];
  /** Optional supporting description rendered below the heading. */
  description?: React.ReactNode;
}

function isPeriodPriceMap(
  value: PricingPlanPrice,
): value is { monthly: React.ReactNode; annual: React.ReactNode } {
  return (
    typeof value === 'object' &&
    value !== null &&
    !React.isValidElement(value) &&
    'monthly' in value &&
    'annual' in value
  );
}

function resolvePlanPrice(plan: PricingPlan, period: BillingPeriod): React.ReactNode {
  if (plan.price !== undefined) {
    return isPeriodPriceMap(plan.price) ? plan.price[period] : plan.price;
  }
  return period === 'annual'
    ? (plan.annualPrice ?? plan.monthlyPrice)
    : (plan.monthlyPrice ?? plan.annualPrice);
}

function resolvePlanHeadingLevel(parentLevel: HeadingProps['level']): HeadingProps['level'] {
  const next = (parentLevel ?? 2) + 1;
  if (next >= 6) {
    return 6;
  }
  return next as 1 | 2 | 3 | 4 | 5 | 6;
}

/** Marketing pricing comparison table with controlled or uncontrolled monthly/annual billing toggle. */
export const PricingTable = React.forwardRef<HTMLElement, PricingTableProps>(function PricingTable(
  {
    plans,
    billingPeriod,
    defaultBillingPeriod = 'monthly',
    onBillingPeriodChange,
    showBillingToggle = true,
    heading,
    headingLevel = 2,
    description,
    className,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    ...props
  },
  ref,
) {
  const { messages } = useHope();
  const headingId = React.useId();
  const [activePeriod, setActivePeriod] = useControllableState<BillingPeriod>({
    value: billingPeriod,
    defaultValue: defaultBillingPeriod,
    onChange: onBillingPeriodChange,
  });

  const planHeadingLevel = heading ? resolvePlanHeadingLevel(headingLevel) : 3;
  const gridColsClass =
    plans.length === 1
      ? 'mx-auto max-w-md grid-cols-1'
      : plans.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <section
      ref={ref}
      aria-label={ariaLabel}
      aria-labelledby={
        ariaLabel ? undefined : (ariaLabelledBy ?? (heading ? headingId : undefined))
      }
      data-billing-period={activePeriod}
      className={cn('w-full bg-canvas py-12 text-fg sm:py-16', className)}
      {...props}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {heading || description || showBillingToggle ? (
          <div className="mb-10 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
            {heading || description ? (
              <div className="max-w-2xl">
                {heading ? (
                  <Heading id={headingId} level={headingLevel} size="2xl">
                    {heading}
                  </Heading>
                ) : null}
                {description ? (
                  <p className="mt-3 text-base leading-relaxed text-fg-muted">{description}</p>
                ) : null}
              </div>
            ) : null}

            {showBillingToggle ? (
              <SegmentedControl
                aria-label={messages.marketing.billingPeriod}
                value={activePeriod}
                onValueChange={(next) => {
                  if (next === 'monthly' || next === 'annual') {
                    setActivePeriod(next);
                  }
                }}
                items={[
                  { value: 'monthly', label: messages.marketing.monthly },
                  { value: 'annual', label: messages.marketing.annual },
                ]}
              />
            ) : null}
          </div>
        ) : null}

        <div className={cn('grid gap-6', gridColsClass)}>
          {plans.map((plan) => {
            const displayPrice = resolvePlanPrice(plan, activePeriod);
            const showBadge = Boolean(plan.recommended || plan.badge);
            const badgeContent = plan.badge ?? messages.marketing.recommended;

            return (
              <article
                key={plan.id}
                data-recommended={plan.recommended ? 'true' : undefined}
                className={cn(
                  'flex flex-col rounded-lg border bg-panel p-6 text-fg shadow-raised',
                  plan.recommended ? 'border-primary ring-1 ring-primary' : 'border-line',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <Heading level={planHeadingLevel} size="lg" className="text-lg font-semibold">
                    {plan.name}
                  </Heading>
                  {showBadge ? (
                    <Badge
                      variant="default"
                      className={cn(
                        plan.recommended && 'border-transparent bg-primary text-on-primary',
                      )}
                    >
                      {badgeContent}
                    </Badge>
                  ) : null}
                </div>

                {plan.description ? (
                  <p className="mt-2 text-sm leading-relaxed text-fg-muted">{plan.description}</p>
                ) : null}

                {displayPrice !== undefined ? (
                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold tracking-tight text-fg">
                      {displayPrice}
                    </span>
                    {plan.priceSuffix ? (
                      <span className="text-sm text-fg-muted">{plan.priceSuffix}</span>
                    ) : null}
                  </div>
                ) : null}

                <ul
                  aria-label={messages.marketing.includedFeatures}
                  className="mt-6 flex flex-1 flex-col gap-2.5 border-t border-line pt-6 text-sm text-fg-muted"
                >
                  {plan.features.map((feature, index) => (
                    <li key={`${plan.id}-feature-${index}`} className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-primary-text"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                {plan.action ? <div className="mt-8">{plan.action}</div> : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
});
PricingTable.displayName = 'PricingTable';
