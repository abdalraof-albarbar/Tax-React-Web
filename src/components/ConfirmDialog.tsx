import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Modal } from "./UI";

type Props = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busyLabel: string;
  action: () => Promise<void>;
  close: () => void;
};

// Asks before an action that cannot be undone, and stays open with the reason when the action fails.
export default function ConfirmDialog({ title, children, confirmLabel, busyLabel, action, close }: Props) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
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
      <p>{children}</p>
      <div className="modal-actions">
        <button className="danger" disabled={busy} onClick={() => { void confirm(); }}>{busy ? busyLabel : confirmLabel}</button>
        <button disabled={busy} onClick={close}>تراجع</button>
      </div>
    </Modal>
  );
}
