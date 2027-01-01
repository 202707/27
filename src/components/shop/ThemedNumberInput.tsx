// src/components/shop/ThemedNumberInput.tsx
//
// Number input using `var(--field-fill)` with custom up/down chevron steppers
// colored `var(--text-secondary)` to match dropdown chevrons across all themes.

import { component$, useStylesScoped$, $, type PropFunction } from "@builder.io/qwik";
import { LuChevronUp, LuChevronDown } from "@qwikest/icons/lucide";

export interface ThemedNumberInputProps {
  value: string;
  placeholder?: string;
  min?: number;
  step?: number;
  width?: string;
  onValueChange$: PropFunction<(val: string) => void>;
}

const STYLES = `
  .tn-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
    width: 100%;
    height: 2.125rem;
    background: var(--field-fill);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    box-sizing: border-box;
    overflow: hidden;
    flex-shrink: 0;
  }
  .tn-wrap:focus-within {
    border-color: var(--accent, #3b82f6);
  }
  .tn-inp {
    width: 100%;
    height: 100%;
    padding: 0 1.5rem 0 0.6rem;
    background: transparent;
    border: none;
    outline: none;
    color: var(--text-primary);
    font-size: 0.8125rem;
    font-variant-numeric: tabular-nums;
    font-family: inherit;
    box-sizing: border-box;
    -moz-appearance: textfield;
    appearance: textfield;
  }
  .tn-inp::-webkit-outer-spin-button,
  .tn-inp::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
  .tn-steps {
    position: absolute;
    right: 0.15rem;
    top: 0;
    bottom: 0;
    width: 1.25rem;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
  }
  .tn-step {
    width: 100%;
    height: 0.85rem;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    border-radius: 0.2rem;
  }
  .tn-step:hover {
    color: var(--text-primary);
  }
`;

export const ThemedNumberInput = component$<ThemedNumberInputProps>(({
  value,
  placeholder,
  min = 0,
  step = 1,
  width,
  onValueChange$,
}) => {
  useStylesScoped$(STYLES);

  const bump = $((dir: 1 | -1) => {
    const cur = parseFloat(value);
    const base = Number.isFinite(cur) ? cur : 0;
    const next = Math.max(min, Number((base + dir * step).toFixed(4)));
    onValueChange$(String(next));
  });

  return (
    <div class="tn-wrap" style={width ? { width } : undefined}>
      <input
        type="number"
        class="tn-inp"
        min={min}
        step="any"
        placeholder={placeholder}
        value={value}
        onInput$={(e) => onValueChange$((e.currentTarget as HTMLInputElement).value)}
      />
      <div class="tn-steps">
        <button type="button" class="tn-step" tabIndex={-1} aria-label="Increase value" onClick$={() => bump(1)}>
          <LuChevronUp style={{ width: "0.7rem", height: "0.7rem" }} />
        </button>
        <button type="button" class="tn-step" tabIndex={-1} aria-label="Decrease value" onClick$={() => bump(-1)}>
          <LuChevronDown style={{ width: "0.7rem", height: "0.7rem" }} />
        </button>
      </div>
    </div>
  );
});
