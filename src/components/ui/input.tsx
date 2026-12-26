import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-8.5 w-full min-w-0 rounded-[6px] border border-[#2e2e2e] bg-[#121212] px-3 py-1.5 text-[13px] text-[#ededed] transition-[border-color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none placeholder:text-[#666666] hover:border-[#3d3d3d] focus-visible:border-[#3ecf8e]/70 focus-visible:ring-2 focus-visible:ring-[#3ecf8e]/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/25",
        className
      )}
      {...props}
    />
  )
}

export { Input }
