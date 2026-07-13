import * as React from "react";

import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-10 w-full rounded-lg border border-[#35312c] bg-[#0a0a0a] px-3 py-2 text-sm text-[#f5f5f1] ring-offset-[#060606] placeholder:text-[#716d66] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
