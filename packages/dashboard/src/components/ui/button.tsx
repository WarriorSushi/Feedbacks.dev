import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-1 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 disabled:saturate-50 motion-reduce:transform-none",
  {
    variants: {
      variant: {
        default: "border border-transparent bg-[#346BCB] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] hover:bg-[#2A59AC] dark:bg-[#3B76E1] dark:text-[#FAF9F5] dark:hover:bg-[#4A83EB]",
        destructive: "border border-destructive/60 bg-transparent text-destructive hover:border-destructive hover:bg-destructive/10",
        outline: "border border-border bg-transparent text-foreground hover:border-lapis/40 hover:bg-lapis-soft hover:text-foreground",
        secondary: "border border-border bg-secondary text-secondary-foreground hover:bg-lapis-soft hover:border-lapis/30",
        ghost: "border border-transparent text-muted-foreground hover:bg-lapis-soft hover:text-foreground",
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
