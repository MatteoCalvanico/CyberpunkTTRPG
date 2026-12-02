import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import './control-hint.css';

export const ReadOnlyReason = createContext<string | undefined>(undefined);

interface AnchorProps {
  children: ReactNode;
  reason: string;
  descriptionId: string;
  controlId: string;
  disabled: boolean;
}

// Disabled HTML controls ignore focus and some pointer events. Give their explanation
// its own focus target; read-only text fields retain their native selection and focus.
function HintAnchor({ children, reason, descriptionId, controlId, disabled }: AnchorProps) {
  const anchor = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [open, setOpen] = useState(false);
  function show() {
    window.clearTimeout(timer.current);
    setOpen(true);
  }
  function delayClose() {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (!anchor.current?.matches(':focus-within,:hover') && !bubble.current?.matches(':hover'))
        setOpen(false);
    }, 140);
  }
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    const trigger = anchor.current,
      tip = bubble.current;
    if (!open || !trigger || !tip) return;
    function position() {
      if (!trigger || !tip) return;
      const rect = trigger.getBoundingClientRect();
      const bounds = tip.getBoundingClientRect();
      const lower = rect.bottom + 5;
      const left = Math.min(window.innerWidth - bounds.width - 6, Math.max(6, rect.left));
      const top =
        lower + bounds.height + 6 <= window.innerHeight
          ? lower
          : Math.max(6, rect.top - bounds.height - 5);
      tip.style.left = Math.max(6, left) + 'px';
      tip.style.top = top + 'px';
    }
    function dismissOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !trigger?.contains(event.target) &&
        !tip?.contains(event.target)
      )
        setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
    }
    position();
    window.addEventListener('scroll', position, true);
    window.addEventListener('resize', position);
    window.addEventListener('keydown', escape, true);
    document.addEventListener('pointerdown', dismissOutside, true);
    return () => {
      window.removeEventListener('scroll', position, true);
      window.removeEventListener('resize', position);
      window.removeEventListener('keydown', escape, true);
      document.removeEventListener('pointerdown', dismissOutside, true);
    };
  }, [open, reason]);
  return (
    <span
      ref={anchor}
      className={'hint-anchor' + (disabled ? ' hint-disabled' : '')}
      role={disabled ? 'group' : undefined}
      tabIndex={disabled ? 0 : undefined}
      aria-labelledby={disabled ? controlId : undefined}
      aria-describedby={disabled ? descriptionId : undefined}
      onFocus={show}
      onBlur={() => setOpen(false)}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') show();
      }}
      onPointerLeave={delayClose}
      onPointerDown={show}
    >
      {children}
      {open && anchor.current ? (
        createPortal(
          <span
            className="control-hint"
            id={descriptionId}
            role="tooltip"
            ref={bubble}
            onPointerEnter={show}
            onPointerLeave={delayClose}
          >
            {reason}
          </span>,
          anchor.current.closest('dialog[open]') ?? document.body,
        )
      ) : (
        <span hidden id={descriptionId}>
          {reason}
        </span>
      )}
    </span>
  );
}

type Tag = 'button' | 'input' | 'select' | 'textarea';
function withHint<T extends Tag>(tag: T) {
  return function HintedControl(props: ComponentProps<T> & { 'data-disabled-reason'?: string }) {
    const localId = useId();
    const archived = useContext(ReadOnlyReason);
    const disabled = Boolean(props.disabled);
    const locked = disabled || ('readOnly' in props && props.readOnly);
    const reason = locked && (props['data-disabled-reason'] || archived);
    if (!reason) return createElement(tag, props);
    const id = props.id ?? localId;
    const descriptionId = localId + '-hint';
    const describedBy = [props['aria-describedby'], descriptionId].filter(Boolean).join(' ');
    return (
      <HintAnchor reason={reason} descriptionId={descriptionId} controlId={id} disabled={disabled}>
        {createElement(tag, { ...props, id, 'aria-describedby': describedBy })}
      </HintAnchor>
    );
  };
}

export const HintButton = withHint('button');
export const HintInput = withHint('input');
export const HintSelect = withHint('select');
export const HintTextarea = withHint('textarea');
