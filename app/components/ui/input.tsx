import { useFieldValidation } from "./field-validation";
import * as React from "react";
import { cn } from "~/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    const { attributes, feedback } = useFieldValidation<HTMLInputElement>(props);
    return (
      <>
        <input
          type={type}
          className={cn(
            "w-full bg-black/40 border border-light-black rounded-lg px-4 py-3 text-white placeholder:text-white/40 font-barlow text-sm focus:outline-none focus:border-primary/50 transition-colors",
            className,
          )}
          ref={ref}
          {...props}
          {...attributes}
        />
        {feedback}
      </>
    );
  },
);
Input.displayName = "Input";

export { Input };
