import { useEffect, useRef, useState } from 'react';
import { formatArsPrice } from './catalogFilters.ts';

interface PriceRangeSliderProps {
  min: number;
  max: number;
  valueMin: number | null;
  valueMax: number | null;
  debounceMs?: number;
  onChange: (nextMin: number | null, nextMax: number | null) => void;
}

export function PriceRangeSlider({
  min,
  max,
  valueMin,
  valueMax,
  debounceMs = 220,
  onChange,
}: PriceRangeSliderProps) {
  const effectivePropMin = valueMin ?? min;
  const effectivePropMax = valueMax ?? max;

  const [draftRange, setDraftRange] = useState<[number, number]>([
    effectivePropMin,
    effectivePropMax,
  ]);
  const [prevPropKey, setPrevPropKey] = useState(
    `${min}:${max}:${effectivePropMin}:${effectivePropMax}`,
  );
  const debounceTimerRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const currentPropKey = `${min}:${max}:${effectivePropMin}:${effectivePropMax}`;
  if (currentPropKey !== prevPropKey) {
    setPrevPropKey(currentPropKey);
    setDraftRange([effectivePropMin, effectivePropMax]);
  }

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  if (max <= min) {
    return (
      <p className="sf-filter-empty">
        {max > 0 ? `Precio único: ${formatArsPrice(max)}` : 'Sin precios disponibles.'}
      </p>
    );
  }

  const step = Math.max(100, Math.round((max - min) / 100));
  const clampedMin = Math.max(min, Math.min(draftRange[0], max));
  const clampedMax = Math.max(clampedMin, Math.min(draftRange[1], max));

  const scheduleCommit = (nextMin: number, nextMax: number) => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    const outMin = nextMin <= min ? null : nextMin;
    const outMax = nextMax >= max ? null : nextMax;
    if (debounceMs <= 0) {
      onChangeRef.current(outMin, outMax);
      return;
    }
    debounceTimerRef.current = window.setTimeout(() => {
      onChangeRef.current(outMin, outMax);
    }, debounceMs);
  };

  const handleMinChange = (rawValue: number) => {
    const nextMin = Math.min(rawValue, clampedMax);
    setDraftRange([nextMin, clampedMax]);
    scheduleCommit(nextMin, clampedMax);
  };

  const handleMaxChange = (rawValue: number) => {
    const nextMax = Math.max(rawValue, clampedMin);
    setDraftRange([clampedMin, nextMax]);
    scheduleCommit(clampedMin, nextMax);
  };

  const span = max - min;
  const leftPercent = ((clampedMin - min) / span) * 100;
  const rightPercent = ((clampedMax - min) / span) * 100;
  const promoteMinThumb = clampedMin > min + span * 0.5;

  return (
    <div className="sf-price-slider">
      <div className="sf-price-slider__values">
        <span>{formatArsPrice(clampedMin)}</span>
        <span>{formatArsPrice(clampedMax)}</span>
      </div>

      <div className="sf-price-slider__track-wrap">
        <div className="sf-price-slider__track" aria-hidden="true" />
        <div
          className="sf-price-slider__fill"
          style={{
            left: `${leftPercent}%`,
            width: `${Math.max(0, rightPercent - leftPercent)}%`,
          }}
          aria-hidden="true"
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={clampedMin}
          onChange={(e) => handleMinChange(Number(e.target.value))}
          className={`sf-price-slider__input ${
            promoteMinThumb ? 'is-front' : ''
          }`}
          aria-label="Precio mínimo"
          aria-valuetext={formatArsPrice(clampedMin)}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={clampedMax}
          onChange={(e) => handleMaxChange(Number(e.target.value))}
          className="sf-price-slider__input"
          aria-label="Precio máximo"
          aria-valuetext={formatArsPrice(clampedMax)}
        />
      </div>
    </div>
  );
}
