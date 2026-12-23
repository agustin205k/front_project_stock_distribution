import { useLayoutEffect, useRef } from "react";
import { Form } from "react-bootstrap";
import { cleanMoney, showMoney } from "../utils/moneyInput";

type MoneyInputProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  onEnter?: () => void;
  "aria-label"?: string;
};

function MoneyInput({ value, onChange, placeholder = "0", onEnter, ...rest }: MoneyInputProps) {
  const input = useRef<HTMLInputElement>(null);
  const right = useRef<number | null>(null);
  const shown = showMoney(value);

  useLayoutEffect(() => {
    if (right.current === null || document.activeElement !== input.current) return;
    const position = Math.max(0, shown.length - right.current);
    input.current?.setSelectionRange(position, position);
    right.current = null;
  });

  return (
    <Form.Control
      {...rest}
      ref={input}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder={placeholder}
      value={shown}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || !onEnter) return;
        event.preventDefault();
        onEnter();
      }}
      onChange={(event) => {
        const { value: text, selectionStart } = event.target;
        right.current = text.length - (selectionStart ?? text.length);
        onChange(cleanMoney(text, shown));
      }}
    />
  );
}

export default MoneyInput;
