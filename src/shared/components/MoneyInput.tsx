import { useLayoutEffect, useRef } from "react";
import { Form } from "react-bootstrap";
import { cleanMoney, showMoney } from "../utils/moneyInput";

type MoneyInputProps = {
  // Importe como texto con punto decimal ("30000.5"), listo para Number().
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  // Al apretar Enter hace esto en lugar de enviar el formulario.
  onEnter?: () => void;
  "aria-label"?: string;
};

// Importe en pesos que muestra los puntos de miles mientras se escribe:
// 30000 se ve 30.000. Los centavos van con coma.
function MoneyInput({ value, onChange, placeholder = "0", onEnter, ...rest }: MoneyInputProps) {
  const input = useRef<HTMLInputElement>(null);
  // Cuántos caracteres quedan a la derecha del cursor: al agregar un punto
  // el cursor no tiene que saltar.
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
