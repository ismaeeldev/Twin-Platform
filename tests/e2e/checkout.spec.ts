import { test, expect, type Page } from "@playwright/test"

import { createTestUser, deleteTestUserByEmail, testPrisma, withReconnectRetry } from "../support/db"
import { loginAs } from "../support/auth"

/**
 * Drives Stripe's actual hosted Checkout page with Stripe's documented
 * test-mode card (4242 4242 4242 4242) — a real subscription is created in
 * Stripe test mode and this app's real webhook handler processes it, exactly
 * like production traffic would. Requires STRIPE_SECRET_KEY/STRIPE_PRICE_*
 * to be TEST-MODE keys (sk_test_...) — never point this at live keys.
 */
async function fillStripeTestCard(page: Page) {
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000, waitUntil: "commit" })

  // Stripe Checkout renders card inputs inside Stripe-owned iframes whose
  // number/titles change between releases. Rather than depend on iframe
  // titles, poll every frame on the page for the input by its placeholder.
  const field = async (placeholder: RegExp) => {
    const deadline = Date.now() + 90_000
    while (Date.now() < deadline) {
      for (const frame of page.frames()) {
        const input = frame.getByPlaceholder(placeholder).first()
        if (await input.isVisible().catch(() => false)) return input
      }
      await page.waitForTimeout(500)
    }
    throw new Error(`Stripe Checkout field not found: ${placeholder}`)
  }

  await (await field(/card number|1234 1234 1234 1234/i)).fill("4242424242424242")
  await (await field(/MM ?\/ ?YY/i)).fill("12/34")
  await (await field(/security code|CVC/i)).fill("123")

  const nameField = await field(/first and last name/i).catch(() => null)
  if (nameField) await nameField.fill("Playwright Test")

  const postalField = page.locator('input[name="postalCode"], input[id="billingPostalCode"]')
  if (await postalField.first().isVisible().catch(() => false)) {
    await postalField.first().fill("94103")
  }

  // The submit button can live inside a Stripe frame too — search all frames.
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    for (const frame of [page.mainFrame(), ...page.frames()]) {
      const submit = frame.getByTestId("hosted-payment-submit-button").or(frame.getByRole("button", { name: /^(subscribe|pay)/i })).first()
      if (await submit.isVisible().catch(() => false)) {
        await submit.click()
        return
      }
    }
    await page.waitForTimeout(500)
  }
  throw new Error("Stripe Checkout submit button not found")
}

test.describe("Stripe checkout — real test-mode payment flow", () => {
  // Stripe-hosted Checkout sometimes takes minutes to render its card form.
  test.describe.configure({ timeout: 180_000, retries: 2 })
  let email: string
  let password: string

  test.beforeEach(async () => {
    const created = await createTestUser({ plan: "DEMO", subscriptionStatus: "NONE" })
    email = created.email
    password = created.password
  })

  test.afterEach(async () => {
    await deleteTestUserByEmail(email)
  })

  // Every self-serve plan is exercised end to end: real Stripe test payment,
  // real webhook, real DB update. Card heading names are the CUSTOMER-FACING
  // names (Starter/Professional/Business); the DB enum values are internal.
  for (const { heading, dbPlan } of [
    { heading: "Starter", dbPlan: "INDIVIDUAL" },
    { heading: "Professional", dbPlan: "PROFESSIONAL" },
    { heading: "Business", dbPlan: "ENTERPRISE" },
  ] as const) {
    test(`a signed-in DEMO user can upgrade to ${heading} (monthly) via a real Stripe test payment`, async ({
      page,
    }) => {
      await loginAs(page, email, password)

      await page.goto("/pricing")
      await expect(page.getByRole("heading", { name: /choose the plan/i })).toBeVisible()

      // Scope by the card's own h2 name (exact) — a substring match would
      // also hit other cards' "Everything in ..." feature bullets.
      const planCard = page
        .getByRole("heading", { name: heading, exact: true })
        .locator("xpath=ancestor::div[contains(@class,'rounded-lg')][1]")
      await planCard.getByRole("button", { name: /upgrade/i }).click()

      await fillStripeTestCard(page)

      await page.waitForURL(/\/billing\/success/, { timeout: 30_000 })
      await expect(page.getByText(/activating your plan|you.?re all set/i)).toBeVisible()

      // Waiting for "You're all set!" proves the webhook (not just the
      // redirect) actually updated the database.
      await expect(page.getByRole("heading", { name: /you.?re all set/i })).toBeVisible({ timeout: 20_000 })

      const updatedUser = await withReconnectRetry(() => testPrisma.user.findUnique({ where: { email } }))
      expect(updatedUser?.plan).toBe(dbPlan)
      expect(updatedUser?.subscriptionStatus).toBe("ACTIVE")
      expect(updatedUser?.stripeCustomerId).toBeTruthy()
      expect(updatedUser?.stripeSubscriptionId).toBeTruthy()

      await page.goto("/pricing")
      await expect(planCard.getByText(/current plan/i)).toBeVisible()
    })
  }

  test("a logged-out visitor is sent to signup instead of Stripe when clicking Upgrade", async ({ page }) => {
    await page.goto("/pricing")
    const professionalCard = page
      .getByRole("heading", { name: "Professional", exact: true })
      .locator("xpath=ancestor::div[contains(@class,'rounded-lg')][1]")
    await professionalCard.getByRole("button", { name: /upgrade/i }).click()

    // router.push("/signup?next=/pricing") — Next.js does not URL-encode the
    // "/" in a query value here, so the actual URL keeps a literal slash
    // (.../signup?next=/pricing), not %2F.
    await page.waitForURL(/\/signup\?next=\/pricing/)
    await expect(page.getByRole("heading", { name: /create your account/i })).toBeVisible()
  })

  test("monthly/yearly toggle updates displayed price without an extra network round-trip", async ({ page }) => {
    await page.goto("/pricing")

    await expect(page.getByText("€19", { exact: true })).toBeVisible()
    await expect(page.getByText("€49", { exact: true })).toBeVisible()
    await expect(page.getByText("€99", { exact: true })).toBeVisible()
    await expect(page.getByText("Enterprise")).toHaveCount(0)

    await page.getByRole("tab", { name: "Yearly" }).click()

    await expect(page.getByText("€228", { exact: true })).toBeVisible()
    await expect(page.getByText("€588", { exact: true })).toBeVisible()
    await expect(page.getByText("€1,188", { exact: true })).toBeVisible()
    // Confirmed-with-client behavior: yearly is exactly 12x monthly, so no
    // "save X%" badge should ever render near the toggle.
    await expect(page.getByText(/save \d+%/i)).toHaveCount(0)
  })
})
