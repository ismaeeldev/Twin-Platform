"use client"

import { useState } from "react"
import { Check } from "lucide-react"

import { cn } from "@/lib/utils"
import { UpgradeButton } from "@/app/(marketing)/pricing/UpgradeButton"
import type { BillingInterval } from "@/lib/stripe"

/**
 * Client-confirmed pricing (EUR): Starter €19/mo, Professional €49/mo,
 * Business €99/mo — three self-serve plans. Yearly is 10x monthly (two
 * months free): €190 / €490 / €990, saving €38 / €98 / €198 a year. Internal
 * plan ids: INDIVIDUAL = Starter, ENTERPRISE = Business.
 */
function PricingCards({ isLoggedIn, currentPlan }: { isLoggedIn: boolean; currentPlan?: string }) {
  const [interval, setInterval] = useState<BillingInterval>("monthly")

  return (
    <div className="flex flex-col items-center gap-10">
      <div
        role="tablist"
        aria-label="Billing interval"
        className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-bg-surface-2 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={interval === "monthly"}
          onClick={() => setInterval("monthly")}
          className={cn(
            "rounded-full px-4 py-1.5 text-meta font-medium transition-colors duration-150",
            interval === "monthly"
              ? "bg-accent-primary text-text-on-accent"
              : "text-text-secondary hover:text-text-primary"
          )}
        >
          Monthly
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={interval === "yearly"}
          onClick={() => setInterval("yearly")}
          className={cn(
            "rounded-full px-4 py-1.5 text-meta font-medium transition-colors duration-150",
            interval === "yearly"
              ? "bg-accent-primary text-text-on-accent"
              : "text-text-secondary hover:text-text-primary"
          )}
        >
          Yearly
        </button>
      </div>

      <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-3">
        <PricingCard
          name="Starter"
          description="For a single reviewer getting started with AI-assisted drafting."
          price={interval === "monthly" ? "€19" : "€190"}
          period={interval === "monthly" ? "/month" : "/year"}
          savings={interval === "yearly" ? "€38" : undefined}
          features={[
            "Unlimited task creation",
            "Full decision audit trail",
            "30-day activity history",
            "Approval rate & edit rate tracking",
          ]}
        >
          {currentPlan === "INDIVIDUAL" ? (
            <CurrentPlanBadge />
          ) : (
            <UpgradeButton
              plan="INDIVIDUAL"
              billingInterval={interval}
              isLoggedIn={isLoggedIn}
              variant="secondary"
            />
          )}
        </PricingCard>

        <PricingCard
          name="Professional"
          description="For teams that need deeper history and reporting."
          price={interval === "monthly" ? "€49" : "€490"}
          period={interval === "monthly" ? "/month" : "/year"}
          savings={interval === "yearly" ? "€98" : undefined}
          features={[
            "Everything in Starter",
            "Full, unlimited history",
            "Eval Dashboard & CSV export",
            "Priority support",
          ]}
          highlighted
        >
          {currentPlan === "PROFESSIONAL" ? (
            <CurrentPlanBadge />
          ) : (
            <UpgradeButton plan="PROFESSIONAL" billingInterval={interval} isLoggedIn={isLoggedIn} />
          )}
        </PricingCard>

        <PricingCard
          name="Business"
          description="For growing organisations that want the full product and hands-on onboarding."
          price={interval === "monthly" ? "€99" : "€990"}
          period={interval === "monthly" ? "/month" : "/year"}
          savings={interval === "yearly" ? "€198" : undefined}
          features={["Everything in Professional", "Dedicated onboarding", "Direct line to our team"]}
        >
          {currentPlan === "ENTERPRISE" ? (
            <CurrentPlanBadge />
          ) : (
            <UpgradeButton
              plan="ENTERPRISE"
              billingInterval={interval}
              isLoggedIn={isLoggedIn}
              variant="secondary"
            />
          )}
        </PricingCard>
      </div>

      <p className="text-meta text-text-tertiary">
        Need something custom?{" "}
        <a
          href="mailto:support@twin-platform.co?subject=Custom%20Plan%20Inquiry"
          className="text-accent-primary hover:underline"
        >
          Contact us
        </a>
        .
      </p>
    </div>
  )
}

function CurrentPlanBadge() {
  return (
    <div className="flex w-full items-center justify-center gap-2 rounded-md border border-border-subtle bg-bg-surface-2 py-2.5 text-meta font-medium text-text-secondary">
      <Check className="size-4 text-status-approved" strokeWidth={2} />
      Current Plan
    </div>
  )
}

function PricingCard({
  name,
  description,
  price,
  period,
  savings,
  features,
  highlighted,
  children,
}: {
  name: string
  description: string
  price: string
  period?: string
  savings?: string
  features: string[]
  highlighted?: boolean
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6 rounded-lg border p-8",
        highlighted ? "border-accent-primary bg-accent-soft-bg" : "border-border-subtle bg-bg-surface"
      )}
    >
      <div className="flex flex-col gap-2">
        <h2 className="text-h3 text-text-primary">{name}</h2>
        <p className="text-meta text-text-secondary">{description}</p>
      </div>

      <div className="flex items-baseline gap-1">
        <span className="text-h1 text-text-primary">{price}</span>
        {period && <span className="text-meta text-text-secondary">{period}</span>}
        {savings && (
          <span className="ml-2 rounded-full bg-status-approved-bg px-2 py-0.5 text-micro font-medium text-status-approved">
            Save {savings}/year
          </span>
        )}
      </div>

      <ul className="flex flex-1 flex-col gap-3">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-body text-text-secondary">
            <Check className="mt-0.5 size-4 shrink-0 text-status-approved" strokeWidth={2} />
            {feature}
          </li>
        ))}
      </ul>

      {children}
    </div>
  )
}

export { PricingCards }
