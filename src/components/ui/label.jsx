import * as React from "react";
import { cn } from "@/lib/utils";

// Plain <label> — same API and styling as the Radix version, without the
// @radix-ui/react-label dependency (whose optimized bundle fails to load).
const Label = React.forwardRef(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
      className
    )}
    {...props}
  />
));
Label.displayName = "Label";

export { Label };