// src/components/settings/settings-styles.ts
//
// Shared scoped CSS blocks for settings and profile tab components.

export const FORM_CONTROLS_CSS = `
.tab-panel {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
}

.form-fields {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  box-sizing: border-box;
  width: 100%;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 0;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
}

.field-label {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.375rem;
}

.icon-compact {
  width: 1rem;
  height: 1rem;
}

.form-hint {
  font-size: 0.75rem;
  color: var(--text-secondary);
  margin-top: 0.25rem;
}

.text-input,
.select-input,
select.text-input {
  width: 100%;
  height: 36px;
  padding: 0 0.75rem;
  background: var(--field-fill);
  border: 1px solid var(--border);
  border-radius: 0.375rem;
  color: var(--text-primary);
  font-size: 0.875rem;
  line-height: 34px;
  outline: none;
  transition: border-color 150ms ease, box-shadow 150ms ease;
  box-sizing: border-box;
}

.select-input,
select.text-input {
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23808080' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.75rem center;
  padding-right: 2.25rem;
}

.text-input:focus,
.select-input:focus,
select.text-input:focus,
.text-area:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.text-area {
  width: 100%;
  padding: 0.5rem 0.75rem;
  background: var(--field-fill);
  border: 1px solid var(--border);
  border-radius: 0.375rem;
  color: var(--text-primary);
  font-size: 0.875rem;
  line-height: 1.5;
  outline: none;
  resize: vertical;
  min-height: 4.5rem;
  font-family: inherit;
  transition: border-color 150ms ease, box-shadow 150ms ease;
  box-sizing: border-box;
}

.currency-dropdown-wrapper {
  max-width: 240px;
  width: 100%;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.875rem;
  width: 100%;
  margin-bottom: 1rem;
  box-sizing: border-box;
}

.field-inline {
  display: grid;
  gap: 1.25rem;
}

@media (min-width: 720px) {
  .field-inline.two {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.form-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  width: 100%;
  padding-top: 1rem;
  border-top: none;
  margin-top: 0.5rem;
  box-sizing: border-box;
}

.button-outlined {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  height: 36px;
  padding: 0 0.875rem;
  border-radius: 0.375rem;
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text-primary);
  font-size: 0.84rem;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
  box-sizing: border-box;
}

.button-outlined:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.button-outlined:not(:disabled):hover {
  background: var(--surface-3);
}

.button-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  height: 36px;
  padding: 0 1.25rem;
  border-radius: 0.375rem;
  border: 1px solid var(--button-primary-bg, #14161A);
  background: var(--button-primary-bg, #14161A);
  color: var(--button-primary-text, #ffffff) !important;
  font-size: 0.84rem;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.15s ease, transform 0.15s ease;
  box-sizing: border-box;
}

.button-primary svg,
.button-primary span {
  color: var(--button-primary-text, #ffffff) !important;
}

.button-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

.button-primary:not(:disabled):hover {
  opacity: 0.9;
}

.button-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.625rem 1.4rem;
  border-radius: 0.5rem;
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text-primary);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.button-secondary:hover {
  background: var(--surface-3);
}

.action-message {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 0.85rem;
  border-radius: 0.5rem;
  font-size: 0.8rem;
  font-weight: 600;
  box-sizing: border-box;
  width: 100%;
}

.action-message.success {
  background: rgba(16, 185, 129, 0.18);
  color: var(--success);
}

.action-message.error {
  background: rgba(239, 68, 68, 0.12);
  color: var(--error);
}

@media (max-width: 768px) {
  .form-grid-2 {
    grid-template-columns: 1fr;
  }
}
`;
