import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 touch-manipulation items-center justify-center rounded-[6px] border border-transparent bg-clip-padding text-[13px] font-medium whitespace-nowrap transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none select-none focus-visible:border-[#3ecf8e] focus-visible:ring-2 focus-visible:ring-[#3ecf8e]/30 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/25 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-[#3ecf8e]/50 bg-[#006239] text-[#fafafa] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:border-[#3ecf8e]/75 hover:bg-[#057848]",
        outline:
          "border-[#2e2e2e] bg-[#1c1c1c] text-[#ededed] hover:border-[#3d3d3d] hover:bg-[#242424] aria-expanded:bg-[#242424]",
        secondary:
          "border-[#2a2a2a] bg-[#212121] text-[#ededed] hover:bg-[#282828] aria-expanded:bg-[#282828]",
        ghost:
          "text-[#8f8f8f] hover:bg-[#212121] hover:text-[#fafafa] aria-expanded:bg-[#212121]",
        destructive:
          "border-[#f06a72]/35 bg-[#f06a72]/12 text-[#f7949a] hover:bg-[#f06a72]/20 focus-visible:border-[#f06a72] focus-visible:ring-[#f06a72]/25",
        link: "text-[#3ecf8e] underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-8.5 gap-2 px-3.5 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        xs: "h-6 gap-1 rounded-[5px] px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7.5 gap-1.5 rounded-[6px] px-2.5 text-[12.5px] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-2 px-4 text-[13.5px]",
        icon: "size-8",
        "icon-xs": "size-6 rounded-[5px] [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7 rounded-[6px]",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
