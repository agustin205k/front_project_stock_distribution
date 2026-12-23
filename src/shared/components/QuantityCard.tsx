import type { ReactNode } from "react";
import Drawing from "./Drawing";
import type { KeyDrawing } from "../utils/drawings";

type CardQuantityProps = {
  title: string;
  subtitle?: string;
  detail?: ReactNode;
  drawing?: KeyDrawing;
  imageUrl?: string | null;
  empty?: boolean;
  value: number;
  onChange: (quantity: number) => void;
  step?: number;
  max?: number;
};

function CardQuantity({
  title,
  subtitle,
  detail,
  drawing,
  imageUrl = null,
  empty = false,
  value,
  onChange,
  step = 1,
  max,
}: CardQuantityProps) {
  const active = value > 0;
  const exceeds = max !== undefined && value > max;

  function subtract() {
    onChange(Math.max(0, value - step));
  }

  function add() {
    onChange(value + step);
  }

  return (
    <div
      className={`tarjeta-cant${active ? " activa" : ""}${exceeds ? " excede" : ""}`}
    >
      {imageUrl ? (
        <img className="tarjeta-dibujo imagen-producto" src={imageUrl} alt="" />
      ) : (
        drawing && <Drawing drawing={drawing} empty={empty} />
      )}

      <strong className="tarjeta-cant-titulo">{title}</strong>
      {subtitle && <small className="tarjeta-cant-sub">{subtitle}</small>}
      {detail && <div className="tarjeta-cant-detalle">{detail}</div>}

      <div className="tarjeta-cant-control">
        <button
          type="button"
          className="tarjeta-menos"
          aria-label={`Restar ${title}`}
          onClick={subtract}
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
            onChange(Math.max(0, Number(event.target.value) || 0))
          }
        />

        <button
          type="button"
          className="tarjeta-mas"
          aria-label={`Sumar ${title}`}
          onClick={add}
        >
          +
        </button>
      </div>

      {exceeds && (
        <small className="tarjeta-cant-aviso">Hay {max} disponibles</small>
      )}
    </div>
  );
}

export default CardQuantity;
