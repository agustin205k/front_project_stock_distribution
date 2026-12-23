import { useId } from "react";

type Option<T extends string> = {
  value: T;
  text: string;
};

type OptionsBigProps<T extends string> = {
  title: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  compact?: boolean;
};

function OptionsBig<T extends string>({
  title,
  options,
  value,
  onChange,
  disabled = false,
  compact = false,
}: OptionsBigProps<T>) {
  const name = useId();

  return (
    <fieldset className={`opciones-grandes${compact ? " compactas" : ""}`}>
      <legend>{title}</legend>

      <div>
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              disabled={disabled}
              onChange={() => onChange(option.value)}
            />
            <span>{option.text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default OptionsBig;
