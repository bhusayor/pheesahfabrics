import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react';
import './dropdown.css';

type Option = { value: string; label: string; icon?: LucideIcon; color?: string };
type Props = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  showLabel?: boolean;
};

export default function Dropdown({ label, value, options, onChange, placeholder, showLabel }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const search = useRef({ value: '', time: 0 });
  const selected = options.findIndex(o => o.value === value);
  const choice = options[selected];
  const Icon = choice?.icon;
  const open = active !== null;
  const close = () => setActive(null);
  function choose(index: number) {
    close();
    trigger.current?.focus({ preventScroll: true });
    if (options[index].value !== value) onChange(options[index].value);
  }
  useLayoutEffect(() => {
    if (!open) return;
    const popup = list.current!;
    const button = trigger.current!;
    // Popovers stay inside the native dialog's focus scope and escape its scroll clipping.
    popup.showPopover?.();
    const position = () => {
      const rect = button.getBoundingClientRect();
      const width = Math.min(innerWidth - 24, Math.max(rect.width, 205));
      const below = innerHeight - rect.bottom - 18;
      const above = rect.top - 18;
      const flip = below < Math.min(308, popup.scrollHeight) && above > below;
      if (rect.bottom <= 0 || rect.top >= innerHeight) return close();
      Object.assign(popup.style, {
        width: width + 'px',
        left: Math.max(12, Math.min(innerWidth - width - 12, rect.left)) + 'px',
        top: flip ? 'auto' : rect.bottom + 6 + 'px',
        bottom: flip ? innerHeight - rect.top + 6 + 'px' : 'auto',
        maxHeight: Math.min(308, flip ? above : below) + 'px',
        transformOrigin: flip ? 'bottom' : 'top',
      });
    };
    const outside = (e: PointerEvent) => {
      if (!popup.contains(e.target as Node) && !button.contains(e.target as Node)) close();
    };
    position();
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      if (popup.isConnected) popup.hidePopover?.();
    };
  }, [open]);

  useLayoutEffect(() => {
    if (active === null) return;
    const box = list.current!;
    const item = box.children[active] as HTMLElement;
    if (item.offsetTop < box.scrollTop) box.scrollTop = item.offsetTop;
    if (item.offsetTop + item.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = item.offsetTop + item.offsetHeight - box.clientHeight;
  }, [active]);

  function keydown(e: KeyboardEvent<HTMLButtonElement>) {
    const key = e.key;
    if (key === 'Tab') return close();
    if (key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      return close();
    }
    if (key === 'Enter' || key === ' ') {
      e.preventDefault();
      return open ? choose(active) : setActive(Math.max(0, selected));
    }
    if (key === 'Home' || key === 'End' || key === 'ArrowDown' || key === 'ArrowUp') {
      e.preventDefault();
      const offset = key === 'ArrowDown' ? 1 : -1;
      setActive(key === 'Home' ? 0 : key === 'End' ? options.length - 1 :
        !open ? Math.max(0, selected) : (active + offset + options.length) % options.length);
    } else if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const time = Date.now();
      const text = (time - search.current.time < 600 ? search.current.value : '') + key.toLowerCase();
      search.current = { value: text, time };
      const match = options.findIndex(o => o.label.toLowerCase().startsWith(text));
      if (match >= 0) setActive(match);
    }
  }
  return <div className="choice">
    {showLabel && <label htmlFor={id}>{label}</label>}
    <button type="button" className="choice-trigger" id={id} role="combobox"
      aria-label={label} aria-controls={open ? id + '-list' : undefined}
      aria-expanded={open} aria-required={!!placeholder || undefined}
      aria-activedescendant={open ? id + '-' + active : undefined}
      ref={trigger} onBlur={close} onKeyDown={keydown}
      onClick={event => {
        event.currentTarget.focus({ preventScroll: true });
        if (open) close();
        else setActive(Math.max(0, selected));
      }}>
      {Icon && <Icon size={17} color={choice.color} />}
      <span>{choice?.label ?? placeholder}</span>
      <ChevronDown size={18} aria-hidden="true" />
    </button>
    {open && <div className="choice-list" role="listbox" id={id + '-list'} aria-label={label}
      ref={list} popover="manual" onMouseDown={e => e.preventDefault()}>
      {options.map(({ value: key, label: text, icon: Glyph, color }, index) =>
        <div key={key} role="option" aria-selected={index === selected} id={id + '-' + index}
          data-active={index === active || undefined} onPointerMove={e => {
            if (e.pointerType === 'mouse') setActive(index);
          }} onClick={() => choose(index)}>
          {Glyph && <Glyph size={17} color={color} />}<span>{text}</span>
          {index === selected && <Check size={17} />}
        </div>)}
    </div>}
  </div>;
}
