type CounterSmallProps = {
  title: string;
  detail?: string;
  value: number;
  onChange: (quantity: number) => void;
  exceeds?: boolean;
};

function CounterSmall({
  title,
  detail,
  value,
  onChange,
  exceeds = false,
}: CounterSmallProps) {
  return (
    <div className={`contador-chico${exceeds ? " excede" : ""}`}>
      <span>
        {title}
        {detail && <small>{detail}</small>}
      </span>

      <div className="contador-chico-control">
        <button
          type="button"
          aria-label={`Restar ${title}`}
          onClick={() => onChange(Math.max(0, value - 1))}
        >
          −
        </button>

        <input
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          value={value === 0 ? "" : value}
          placeholder="0"
          aria-label={`Cantidad de ${title}`}
          onChange={(event) =>
            onChange(Math.max(0, Math.floor(Number(event.target.value)) || 0))
          }
        />

        <button
          type="button"
          aria-label={`Sumar ${title}`}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}

export default CounterSmall;
