import { useId, useState, type HTMLAttributes, type FormEvent } from "react";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

// Keep the browser's native submission and focus behavior. Once the browser
// has flagged a field, keep its message visible until the user fixes it.
export function useFieldValidation<T extends Field>(props: HTMLAttributes<T>) {
  const id = useId();
  const [message, setMessage] = useState("");
  return {
    attributes: {
      "aria-invalid": message ? true : props["aria-invalid"],
      "aria-describedby":
        [props["aria-describedby"], message && id].filter(Boolean).join(" ") || undefined,
      onInvalid(event: FormEvent<T>) {
        props.onInvalid?.(event);
        if (!event.defaultPrevented && document.documentElement.hasAttribute("data-dashboard"))
          setMessage(event.currentTarget.validationMessage);
      },
      onInput(event: FormEvent<T>) {
        props.onInput?.(event);
        if (message) setMessage(event.currentTarget.validationMessage);
      },
    },
    feedback: message && (
      <span id={id} className="mt-1 block text-sm text-danger-ink">
        {message}
      </span>
    ),
  };
}
