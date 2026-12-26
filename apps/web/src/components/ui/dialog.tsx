import { type ComponentProps, type ReactNode, type RefObject } from "react";
import * as Primitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

export function DialogPanel({ title, description, children, drawer = false, initialFocus, className, onKeyDown, onCloseAutoFocus }: {
  title: string;
  description?: string;
  children: ReactNode;
  drawer?: boolean;
  className?: string;
  onKeyDown?: ComponentProps<typeof Primitive.Content>["onKeyDown"];
  onCloseAutoFocus?: ComponentProps<typeof Primitive.Content>["onCloseAutoFocus"];
  initialFocus?: RefObject<HTMLElement | null>;
}) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="dialog-overlay" />
      <Primitive.Content
        className={cn("dialog-panel", drawer && "drawer-panel", className)}
        onKeyDown={onKeyDown}
        onCloseAutoFocus={onCloseAutoFocus}
        {...(!description ? { "aria-describedby": undefined } : {})}
        onOpenAutoFocus={(event) => {
          if (!initialFocus?.current) return;
          event.preventDefault();
          initialFocus.current.focus();
        }}
      >
        <div className="dialog-heading">
          <Primitive.Title>{title}</Primitive.Title>
          <Primitive.Close className="icon-link" aria-label="Close"><X size={21} /></Primitive.Close>
        </div>
        {description && <Primitive.Description className="dialog-description">{description}</Primitive.Description>}
        {children}
      </Primitive.Content>
    </Primitive.Portal>
  );
}
