import * as React from "react"
import { cn } from "@/lib/utils"

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[80px] w-full cursor-text rounded-md border border-input bg-surface-overlay px-2.5 py-2 text-sm shadow-[inset_0_1px_2px_rgba(23,25,35,0.04)] ring-offset-background transition-[background-color,border-color,box-shadow] duration-150 placeholder:text-muted-foreground hover:border-foreground/40 focus-visible:border-lapis focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive disabled:cursor-not-allowed disabled:border-input/50 disabled:bg-muted/60 disabled:text-muted-foreground disabled:opacity-100 dark:bg-surface-inset",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }
