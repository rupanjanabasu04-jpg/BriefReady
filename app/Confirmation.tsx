import { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CircleHelp } from "lucide-react";

type Choice = {
  title: string;
  description: string;
  action: string;
  resolve: (accepted: boolean) => void;
};

export function useConfirmation() {
  const [choice, setChoice] = useState<Choice>();
  const origin = useRef<HTMLElement | null>(null);
  function ask(title: string, description: string, action: string) {
    origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return new Promise<boolean>((resolve) => {
      setChoice({ title, description, action, resolve });
    });
  }
  function finish(accepted: boolean) {
    setChoice(undefined);
    choice?.resolve(accepted);
  }
  const confirmation = (
    <Dialog.Root open={!!choice} onOpenChange={open => { if (!open) finish(false); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay confirmShade" />
        <Dialog.Content
          className="panel help confirmation"
          onCloseAutoFocus={event => {
            event.preventDefault();
            origin.current?.focus({ preventScroll: true });
          }}
        >
          <CircleHelp aria-hidden />
          <Dialog.Title>{choice?.title}</Dialog.Title>
          <Dialog.Description>{choice?.description}</Dialog.Description>
          <div>
            <button onClick={() => finish(false)}>Cancel</button>
            <button className="primary" onClick={() => finish(true)}>{choice?.action}</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
  return { ask, confirmation };
}
