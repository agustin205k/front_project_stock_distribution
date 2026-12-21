import { useSyncExternalStore } from "react";
import { Button } from "react-bootstrap";
import {
  turnOffGps,
  turnOnGps,
  statusGps,
  gpsAvailable,
  subscribeGps,
  type StatusGps,
} from "../utils/gpsEmitter";

const TEXTS: Record<StatusGps, string> = {
  apagado: "GPS apagado",
  buscando: "Buscando señal de GPS…",
  enviando: "GPS encendido: se está enviando la posición del camión",
  "sin-permiso":
    "El celular no dio permiso de ubicación. Activá la ubicación y volvé a encender el GPS.",
  "sin-reparto": "No hay un reparto activo: el GPS se apagó.",
  error: "Sin conexión con el servidor: se reintenta con la próxima señal.",
};

function ControlGps() {
  const status = useSyncExternalStore(subscribeGps, statusGps, statusGps);
  const on = status === "buscando" || status === "enviando" || status === "error";

  if (!gpsAvailable()) {
    return (
      <p className="control-gps-texto mb-0">Este aparato no tiene GPS.</p>
    );
  }

  if (!window.isSecureContext) {
    return (
      <p className="control-gps-texto mb-0">
        El GPS necesita que la app se abra por HTTPS (o desde localhost).
      </p>
    );
  }

  return (
    <div className="control-gps">
      <span className={`control-gps-punto estado-${status}`} aria-hidden="true" />

      <span className="control-gps-texto" role="status">
        {TEXTS[status]}
      </span>

      <Button
        type="button"
        variant={on ? "outline-secondary" : "warning"}
        size="sm"
        onClick={on ? turnOffGps : turnOnGps}
      >
        {on ? "Apagar GPS" : "Encender GPS"}
      </Button>
    </div>
  );
}

export default ControlGps;
