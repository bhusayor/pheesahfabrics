import { Minus, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { wholeYards } from '../lib/shop.mjs';

export default function Quantity({
  value,
  onChange,
  label = 'Yards',
  small = false,
}: {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  small?: boolean;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    setDraft(String(value));
  }, [value]);
  return (
    <div className={'quantity ' + (small ? 'quantity-small' : '')}>
      <button
        aria-label={'Decrease ' + label}
        disabled={value <= 1}
        onClick={() => onChange(wholeYards(value - 1))}
      >
        <Minus size={16} />
      </button>
      <input
        type="number"
        min="1"
        max="999"
        step="1"
        inputMode="numeric"
        value={draft}
        aria-label={label}
        onKeyDown={(event) => {
          if (['.', ',', '-', '+', 'e', 'E'].includes(event.key)) event.preventDefault();
        }}
        onChange={(event) => {
          if (!event.target.value) {
            setDraft('');
            return;
          }
          const next = wholeYards(event.target.value);
          setDraft(String(next));
          onChange(next);
        }}
        onBlur={() => {
          if (!draft) {
            setDraft('1');
            onChange(1);
          }
        }}
      />
      <button
        aria-label={'Increase ' + label}
        disabled={value >= 999}
        onClick={() => onChange(wholeYards(value + 1))}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
