import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-[background-color,color,border-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-1 active:scale-[0.97] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40 disabled:saturate-50 motion-reduce:transform-none",
  {
    variants: {
      variant: {
        default: "border border-transparent bg-[#346BCB] text-[#FAF9F5] shadow-[0_1px_2px_rgba(23,25,35,0.16),inset_0_1px_0_rgba(250,249,245,0.22)] hover:bg-[#2A59AC] dark:bg-[#3B76E1] dark:text-[#FAF9F5] dark:hover:bg-[#4A83EB]",
        destructive: "border border-destructive/60 bg-transparent text-destructive hover:border-destructive hover:bg-destructive/10",
        outline: "border border-input bg-card text-foreground shadow-[0_1px_2px_rgba(23,25,35,0.05)] hover:border-lapis/55 hover:bg-lapis-soft/60 hover:text-foreground dark:bg-surface-soft",
        secondary: "border border-border bg-surface-raised text-secondary-foreground shadow-[0_1px_2px_rgba(23,25,35,0.04)] hover:border-input hover:bg-surface-inset",
        ghost: "border border-transparent text-muted-foreground hover:bg-surface-inset/75 hover:text-foreground",
        link: "text-lapis underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-10 px-6",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
