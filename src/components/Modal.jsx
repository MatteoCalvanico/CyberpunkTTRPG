import { useEffect, useRef } from 'react';

export default function Modal({ title, onClose, children, className = '', t }) {
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => {
      node.close();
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
