import { useEffect, useRef, type ReactNode } from "react";
import { useFetcher } from "react-router";
import { Button } from "~/components/ui/button";
import { Feedback, type Answer } from "~/routes/work/shared";

export const control = "block w-full rounded-lg border bg-card px-3 py-2 min-h-11 text-sm mt-1";
export function OperationForm({
  intent,
  submit,
  children,
  values = {},
  reset = false,
  multipart = false,
}: {
  intent: string;
  submit: string;
  children?: ReactNode;
  values?: Record<string, string | number>;
  reset?: boolean;
  multipart?: boolean;
}) {
  const f = useFetcher<Answer>(),
    ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (reset && f.data?.ok) ref.current?.reset();
  }, [reset, f.data]);
  return (
    <f.Form
      ref={ref}
      method="post"
      encType={multipart ? "multipart/form-data" : undefined}
      className="grid min-w-0 gap-3 text-sm [&_label]:min-w-0"
    >
      <input type="hidden" name="intent" value={intent} />
      {Object.entries(values).map(([k, value]) => (
        <input key={k} type="hidden" name={k} value={value} />
      ))}
      {children}
      <Button
        type="submit"
        className="min-h-11 h-auto whitespace-normal justify-self-start"
        disabled={f.state !== "idle"}
      >
        {submit}
      </Button>
      <Feedback answer={f.data} pending={f.state !== "idle"} />
    </f.Form>
  );
}
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 sm:p-5 shadow-surface [overflow-wrap:anywhere]">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}
