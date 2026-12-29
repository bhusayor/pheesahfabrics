import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import './dialog.css';

type DialogProps = {
  children: ReactNode;
  title: string;
  onClose: () => void;
  onAfterClose?: () => void;
  className?: string;
  open?: boolean;
};

export default function Dialog(props: DialogProps) {
  const open = props.open !== false;
  const [last, setLast] = useState<DialogProps | null>(open ? props : null);
  const current = open ? props : last;
  const ref = useRef<HTMLDialogElement>(null);
  const afterClose = useRef(props.onAfterClose);
  useLayoutEffect(() => { afterClose.current = props.onAfterClose; });
  useLayoutEffect(() => {
    if (open) setLast(props);
  }, [open, props]);
  useLayoutEffect(() => {
    if (!current) return;
    const dialog = ref.current!;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) {
        previous.focus({ preventScroll: true });
      }
      afterClose.current?.();
    };
  }, [!!current]);
  useLayoutEffect(() => {
    if (!open) return;
    const dialog = ref.current!;
    dialog.scrollTop = 0;
    const initial = dialog.querySelector<HTMLElement>('[data-initial-focus]') || dialog.querySelector<HTMLElement>('.dialog-close');
    initial?.focus({ preventScroll: true });
  }, [open, current?.className]);
  useLayoutEffect(() => {
    if (open || !last) return;
    const dialog = ref.current!;
    const exit = dialog.getAnimations().find(animation =>
      animation instanceof CSSAnimation && animation.animationName === 'dialog-out');
    if (!exit) {
      setLast(null);
      return;
    }
    let cancelled = false;
    exit.finished.catch(() => {}).then(() => {
      if (!cancelled) setLast(null);
    });
    return () => { cancelled = true; };
  }, [open, last]);

  if (!current) return null;
  const { children, title, onClose, className = '' } = current;
  return (
    <dialog
      ref={ref}
      className={'dialog ' + className}
      data-closing={!open || undefined}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (open) onClose();
      }}
      onClick={(event) => {
        if (open && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-content" inert={!open} key={className}>
        <button type="button" className="icon-button dialog-close" aria-label="Close dialog" onClick={onClose}>
          <X size={21} />
        </button>
        {children}
      </div>
    </dialog>
  );
}

export function Confirmation({ title, message, action, onConfirm, onClose, destructive = false, image, busy = false, error }: {
  title: string;
  message: string;
  action: string;
  onConfirm: () => void;
  onClose: () => void;
  destructive?: boolean;
  image?: string;
  busy?: boolean;
  error?: string;
}) {
  return <Dialog open={!!title} title={title} className="panel confirmation" onClose={onClose}>
    {image && <img className="confirm-photo" alt="" src={image} />}
    <h2>{title}</h2>
    <p>{message}</p>
    {error && <p role="alert">{error}</p>}
    <div className="confirm-actions">
      <button type="button" onClick={onClose} disabled={busy} data-initial-focus>Cancel</button>
      <button type="button" className={destructive ? 'destructive' : 'confirm'} disabled={busy} onClick={onConfirm}>{busy ? 'Deleting…' : action}</button>
    </div>
  </Dialog>;
}
