import type { InvoiceSettings, PaymentMethod } from "./types";

export const PAYMENT_METHODS: { value: PaymentMethod; label: string; note: string }[] = [
  { value: "bank", label: "Bank transfer", note: "You mark it paid" },
  { value: "card", label: "Card (Stripe)", note: "Marked paid automatically" },
  { value: "wise", label: "Wise link", note: "You mark it paid" },
  { value: "paypal", label: "PayPal", note: "You mark it paid" },
  { value: "other", label: "Other", note: "You mark it paid" },
];

/**
 * The part of InvoiceSettings the invoice pages need. A page's loader data
 * ends up in its HTML, so the bank details stay out of it.
 */
export interface PaymentSetup {
  /** Set up, so it can be printed. */
  configured: PaymentMethod[];
  /** Ticked on a new invoice. */
  defaults: PaymentMethod[];
  /** What "Other" is called, e.g. Payoneer. */
  otherName: string;
  bankCurrency?: string;
  paypalCurrencies?: string[];
  stripeCurrencies?: string[];
}

export function paymentSetup(settings: InvoiceSettings): PaymentSetup {
  return {
    configured: settings.configuredMethods,
    defaults: settings.defaultPaymentMethods,
    otherName: settings.otherName,
    bankCurrency: settings.paymentCurrency,
    paypalCurrencies: settings.paypalCurrencies,
    stripeCurrencies: settings.stripeCurrencies,
  };
}

/** The ticked boxes of PaymentMethodFields. */
export function parsePaymentMethods(formData: FormData): PaymentMethod[] {
  const ticked = new Set(formData.getAll("paymentMethods").map(String));
  return PAYMENT_METHODS.map(({ value }) => value).filter((value) => ticked.has(value));
}
