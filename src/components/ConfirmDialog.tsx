import { useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Modal } from "./UI";

type Props = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busyLabel: string;
  // "danger" for what takes something away, "primary" for a normal step.
  tone?: "danger" | "primary";
  // Gets the values of the fields inside the dialog, if it has any.
  action: (form: FormData) => Promise<void>;
  close: () => void;
};

// Asks before an action, with fields inside when the action needs them, and stays open with the reason when the action fails.
export default function ConfirmDialog({ title, children, confirmLabel, busyLabel, tone = "danger", action, close }: Props) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running.current) return;
    const form = new FormData(event.currentTarget);
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await action(form);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "تعذّر إكمال العملية.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal title={title} close={() => { if (!busy) close(); }}>
      {error && <p className="notice" role="alert">{error}</p>}
      <form onSubmit={(event) => { void confirm(event); }}>
        {children}
        <div className="modal-actions">
          <button type="submit" className={tone} disabled={busy}>{busy ? busyLabel : confirmLabel}</button>
          <button type="button" disabled={busy} onClick={close}>تراجع</button>
        </div>
      </form>
    </Modal>
  );
}
