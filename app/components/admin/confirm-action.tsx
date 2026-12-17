import { useEffect, useState, type ReactNode } from "react";
import { useFetcher } from "react-router";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";

type Props = {
  id: string;
  intent: "void" | "send" | "mark-paid";
  label: string;
  title: string;
  description: string;
  children: ReactNode;
  confirmSeparatePayment?: boolean;
  recovery?: ReactNode;
};

// Mount a fresh fetcher on each open so a previous error or consent is never reused.
export function ConfirmAction(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className={props.intent === "void" ? "text-danger-ink" : undefined}
        >
          {props.children}
        </Button>
      </AlertDialogTrigger>
      {open && <Confirmation {...props} setOpen={setOpen} />}
    </AlertDialog>
  );
}

function Confirmation({
  id,
  intent,
  label,
  title,
  description,
  confirmSeparatePayment,
  recovery,
  setOpen,
}: Props & { setOpen: (open: boolean) => void }) {
  const fetcher = useFetcher<{ ok?: boolean; error?: string }>();
  const pending = fetcher.state !== "idle";
  useEffect(() => {
    if (!pending && fetcher.data?.ok) setOpen(false);
  }, [pending, fetcher.data, setOpen]);

  return (
    <AlertDialogContent
      className="[overflow-wrap:anywhere]"
      onEscapeKeyDown={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
      </AlertDialogHeader>
      <fetcher.Form method="post" className="space-y-4 min-w-0" aria-busy={pending}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="intent" value={intent} />
        {confirmSeparatePayment && (
          <label className="flex gap-3 items-start text-sm">
            <input
              type="checkbox"
              name="paymentArrangedSeparately"
              className="mt-0.5 size-5 shrink-0"
              required
            />
            No payment method is available. I arranged payment separately.
          </label>
        )}
        {!pending && fetcher.data?.error && (
          <div role="alert" className="space-y-2 text-sm text-danger-ink">
            <p>{fetcher.data.error}</p>
            {recovery}
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel type="button" disabled={pending}>
            Cancel
          </AlertDialogCancel>
          <Button
            type="submit"
            variant={intent === "void" ? "destructive" : "default"}
            disabled={pending}
          >
            {pending ? "Working…" : label}
          </Button>
        </AlertDialogFooter>
      </fetcher.Form>
    </AlertDialogContent>
  );
}
