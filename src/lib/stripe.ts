import Stripe from "stripe"

/**
 * MonetizationPlan.md Step 3 — single shared Stripe client, same singleton
 * pattern as lib/prisma.ts, for the same reason (avoid creating a new
 * client per request across dev hot-reloads).
 */
const globalForStripe = globalThis as unknown as { stripe?: Stripe }

function createStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) {
    throw new Error(
      "STRIPE_SECRET_KEY is not set. See StripeSetupGuide.md for how to get your test-mode keys."
    )
  }
  return new Stripe(secretKey)
}

export const stripe = globalForStripe.stripe ?? createStripeClient()

if (process.env.NODE_ENV !== "production") {
  globalForStripe.stripe = stripe
}

/**
 * Maps this app's internal plan+interval identifiers to the Stripe Price
 * IDs configured in .env.local (see StripeSetupGuide.md Section 3).
 * Client-confirmed pricing (Dec 2026, EUR): Starter €19/mo, Professional
 * €49/mo, Business €99/mo. Yearly is 10x monthly (two months free):
 * €190 / €490 / €990, saving the customer €38 / €98 / €198 a year. Still just
 * two flat Price IDs per plan — no coupons or percent-off logic.
 * Internal enum names are unchanged: INDIVIDUAL = "Starter",
 * ENTERPRISE = "Business" (see PLAN_LABELS in lib/billing/plan.ts).
 */
export const PLAN_PRICE_IDS = {
  INDIVIDUAL: {
    monthly: process.env.STRIPE_PRICE_INDIVIDUAL_MONTHLY,
    yearly: process.env.STRIPE_PRICE_INDIVIDUAL_YEARLY,
  },
  PROFESSIONAL: {
    monthly: process.env.STRIPE_PRICE_PROFESSIONAL_MONTHLY,
    yearly: process.env.STRIPE_PRICE_PROFESSIONAL_YEARLY,
  },
  ENTERPRISE: {
    monthly: process.env.STRIPE_PRICE_ENTERPRISE_MONTHLY,
    yearly: process.env.STRIPE_PRICE_ENTERPRISE_YEARLY,
  },
} as const

export type SelfServePlan = keyof typeof PLAN_PRICE_IDS
export type BillingInterval = "monthly" | "yearly"
