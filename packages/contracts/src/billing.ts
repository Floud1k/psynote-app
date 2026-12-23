import { z } from 'zod';

/** A plan as offered for purchase. Prices are net: VAT is added at checkout. */
export const OfferPlan = z.object({
  key: z.string(),
  title: z.string(),
  months: z.int(),
  priceMinor: z.int(),
  currency: z.string(),
});
export type OfferPlan = z.infer<typeof OfferPlan>;

/** Public prices for the pricing page. */
export const PricingView = z.object({
  /** Online payments are configured (Stripe). */
  paymentsEnabled: z.boolean(),
  /** Free access every new account gets at sign-up, no card needed; 0 = none. */
  trialDays: z.int(),
  /** Online payments: the first months of the first subscription at this price; null = none. */
  intro: z.object({ months: z.int(), priceMinor: z.int(), currency: z.string() }).nullable(),
  plans: z.array(OfferPlan),
  /** VAT is added on top of the prices, by the buyer's country. */
  taxExclusive: z.boolean(),
  /** Stripe publishable key: the payment form is embedded in the app; null = Stripe's own page. */
  publishableKey: z.string().nullable(),
});
export type PricingView = z.infer<typeof PricingView>;

export const ProviderStatus = z.enum([
  'incomplete',
  'incomplete_expired',
  'trialing',
  'active',
  'past_due',
  'canceled',
  'unpaid',
  'paused',
]);
export type ProviderStatus = z.infer<typeof ProviderStatus>;

/** The signed-in user's online billing: what can be bought and the current Stripe subscription. */
export const BillingView = PricingView.extend({
  /** The user has not had a subscription yet, so the cheap first month is offered. */
  introEligible: z.boolean(),
  /** A Stripe customer exists (invoices and payment methods in the billing portal). */
  hasCustomer: z.boolean(),
  subscription: z
    .object({
      status: ProviderStatus,
      planKey: z.string().nullable(),
      cancelAtPeriodEnd: z.boolean(),
      /** End of the current (or trial) period: next charge, or the end of access when cancelled. */
      periodEnd: z.string().nullable(),
    })
    .nullable(),
});
export type BillingView = z.infer<typeof BillingView>;

/** UI language for Stripe's pages. */
const Locale = z.string().max(10).optional();

/**
 * Where Stripe sends the buyer back. `welcome`: the pay-first sign-up (/start) pays before the
 * onboarding, so it returns to /welcome. A fixed list, never a URL: no open redirect.
 */
export const CheckoutReturn = z.enum(['settings', 'welcome']);
export type CheckoutReturn = z.infer<typeof CheckoutReturn>;

export const CheckoutRequest = z.object({
  planKey: z.string().min(1).max(40),
  locale: Locale,
  returnTo: CheckoutReturn.optional(),
  /** The client can show the payment form itself (Stripe Elements); older clients redirect. */
  embedded: z.boolean().optional(),
});
export type CheckoutRequest = z.infer<typeof CheckoutRequest>;

/** Either a Stripe page to go to, or the session secret for the embedded payment form. */
export const CheckoutResponse = z.object({
  url: z.string().nullable(),
  clientSecret: z.string().nullable(),
});
export type CheckoutResponse = z.infer<typeof CheckoutResponse>;

export const ConfirmCheckoutRequest = z.object({ sessionId: z.string().min(1).max(255) });
export type ConfirmCheckoutRequest = z.infer<typeof ConfirmCheckoutRequest>;

export const PortalRequest = z.object({ locale: Locale });
export type PortalRequest = z.infer<typeof PortalRequest>;

export const RedirectResponse = z.object({ url: z.string() });
export type RedirectResponse = z.infer<typeof RedirectResponse>;

/** Referral program: the user's invite link and how it went. */
export const ReferralView = z.object({
  code: z.string(),
  /** Sign-up link to share: `<origin>/register?ref=<code>`. */
  link: z.string(),
  /** Colleagues who signed up with the link. */
  invited: z.int(),
  /** Of them, those who paid — each brought both sides a free month. */
  rewarded: z.int(),
  /** Free months for each side per paying invitee. */
  rewardMonths: z.int(),
  /** This user came by someone's invitation (their gift comes with the first payment). */
  invitedBy: z.boolean(),
});
export type ReferralView = z.infer<typeof ReferralView>;

export const ClaimReferralRequest = z.object({
  code: z
    .string()
    .trim()
    .min(4)
    .max(16)
    .regex(/^[A-Za-z0-9]+$/),
});
export type ClaimReferralRequest = z.infer<typeof ClaimReferralRequest>;
