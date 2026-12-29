import { useState } from 'react';
import Quantity from './Quantity';

export default function Measure({
  yards,
  setYards,
  image,
}: {
  yards: number;
  setYards: (n: number) => void;
  image: string;
}) {
  const [tickLimit, setTickLimit] = useState(Math.max(yards, 12));
  const max = Math.max(tickLimit, yards);
  return (
    <>
      <div className="detail-measure">
        <div>
          <span>How many yards?</span>
          <small>Drag the tape or enter whole yards.</small>
        </div>
        <Quantity
          value={yards}
          onChange={(n) => {
            setTickLimit(Math.max(12, n));
            setYards(n);
          }}
        />
      </div>
      <div className="tape">
        <div className="cut" style={{ width: 'calc((100% - 30px) * ' + (yards - 1) / (max - 1) + ')' }}>
          <span style={{ backgroundImage: 'url(' + image + ')' }} />
        </div>
        <input
          type="range"
          aria-label="Measure fabric in whole yards"
          min={1}
          max={max}
          value={yards}
          onChange={(e) => setYards(+e.target.value)}
        />
        <div className="marks" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i}>{max === 12 ? i + 1 : i === 0 ? 1 : i === 11 ? max : ''}</span>
          ))}
        </div>
      </div>
    </>
  );
}
