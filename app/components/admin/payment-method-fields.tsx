import { Link } from "react-router";
import { Checkbox } from "~/components/ui/checkbox";
import { PAYMENT_METHODS, type PaymentSetup } from "~/lib/payment-methods";
import type { PaymentMethod } from "~/lib/types";

/** Tick boxes for the ways to pay an invoice offers. Read back with parsePaymentMethods. */
export function PaymentMethodFields({
  setup,
  ticked,
  allowUnconfigured = false,
  currency,
}: {
  setup: PaymentSetup;
  ticked: PaymentMethod[];
  /** In Settings a method can be ticked before it is set up; on an invoice it can't be printed yet, so it is greyed out. */
  allowUnconfigured?: boolean;
  currency?: string;
}) {
  const missing = PAYMENT_METHODS.some(({ value }) => !setup.configured.includes(value));

  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        {PAYMENT_METHODS.map(({ value, label, note }) => {
          const isConfigured = setup.configured.includes(value);
          const code = currency?.trim().toUpperCase();
          const unsupported = Boolean(code && (
            (value === "bank" && setup.bankCurrency && code !== setup.bankCurrency.toUpperCase()) ||
            (value === "paypal" && setup.paypalCurrencies && !setup.paypalCurrencies.includes(code)) ||
            (value === "card" && setup.stripeCurrencies && !setup.stripeCurrencies.includes(code))
          ));
          const isDisabled = !allowUnconfigured && !isConfigured;
          return (
            <label
              key={value}
              className={`flex items-start gap-2.5 rounded-lg border border-border px-3 py-2.5 ${isDisabled ? "opacity-50" : "cursor-pointer"}`}
            >
              {isDisabled && ticked.includes(value) && <input type="hidden" name="paymentMethods" value={value} />}
              <Checkbox
                name="paymentMethods"
                value={value}
                defaultChecked={ticked.includes(value)}
                disabled={isDisabled}
                className="mt-0.5"
              />
              <span className="min-w-0">
                <span className="block text-sm text-ink-secondary">
                  {value === "other" && setup.otherName ? setup.otherName : label}
                </span>
                <span className="block text-xs text-ink-secondary">
                  {!isConfigured ? "Not set up yet" : unsupported ? `Unavailable for ${code}` : note}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {missing && !allowUnconfigured && (
        <p className="text-xs text-muted-foreground">
          Set up the greyed-out ones in{" "}
          <Link to="/cpadmin/settings" className="text-primary-bright hover:underline">
            Settings
          </Link>
          .
        </p>
      )}
    </div>
  );
}
