import { useLayoutEffect, useRef } from 'react';

export default function Modal({ title, onClose, children, className = '', t }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    const trigger = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={'modal ' + className}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div>
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="x" type="button" aria-label={t('Close', 'Chiudi')} onClick={onClose}>
            ×
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
