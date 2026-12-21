import { useEffect } from "react";
import { divIcon } from "leaflet";
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { Location } from "../../clients/components/LocationPicker";
import { timeAgo } from "../../../shared/utils/time";
import { PLANT } from "../utils/stops";

export type StatusStop =
  | "pendiente"
  | "repasar"
  | "entregado"
  | "no-compra";

export type Stop = {
  id: string;
  number: number;
  name: string;
  address: string;
  status: StatusStop;
  // La primera parada que todavía no se atendió.
  next?: boolean;
  // Foto de la casa (si el cliente la tiene): ayuda a reconocerla.
  photoUrl?: string;
  // Sólo en el historial: si el GPS del camión pasó cerca de esta parada
  // (undefined cuando no hay recorrido de GPS para ese reparto).
  stepGps?: boolean;
  // null si el cliente todavía no tiene ubicación marcada.
  position: Location | null;
};

export type GpsPosition = {
  position: Location;
  // Momento de la última señal, en formato ISO.
  recordedAt: string;
  speed: number | null;
};

// El dibujo del camión es el mismo de la demo.
const ICON_TRUCK = divIcon({
  className: "pin-parada-contenedor",
  html: '<span class="camion-mapa"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M1 5h13v11H1zM15 9h4l4 4v3h-8z"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/></svg>Camión</span>',
  iconSize: [92, 30],
  iconAnchor: [46, 15],
});

const LABEL: Record<StatusStop, string> = {
  pendiente: "Todavía no pasó",
  repasar: "Volver a pasar",
  entregado: "Entregado",
  "no-compra": "Hoy no compra",
};

// En el historial lo que quedó "pendiente" es un cliente que no se visitó.
const LABEL_HISTORY: Record<StatusStop, string> = {
  ...LABEL,
  pendiente: "No se visitó",
};

const ORDER_STATUSES: StatusStop[] = [
  "pendiente",
  "repasar",
  "entregado",
  "no-compra",
];

// El número del orden se ve siempre; el estado lo dice el color.
function symbolOf(stop: Stop): string {
  return String(stop.number);
}

// Clase de color del pin. En el historial, el cliente que no se visitó
// se marca en rojo para que se note.
function classOf(status: StatusStop, history: boolean): string {
  return status === "pendiente" && history ? "no-visitado" : status;
}

// Encuadra el mapa para que entren todos los puntos. Sólo se vuelve a
// encuadrar cuando cambian las posiciones, no con cada actualización de
// estado (así no se pierde el zoom que hizo el usuario).
function Frame({ pointsKey }: { pointsKey: string }) {
  const map = useMap();

  useEffect(() => {
    const points = JSON.parse(pointsKey) as Location[];

    if (points.length === 0) return;

    map.fitBounds(points, { padding: [30, 30], maxZoom: 16 });
  }, [map, pointsKey]);

  return null;
}

type MapStopsProps = {
  stops: Stop[];
  truck?: GpsPosition | null;
  // Puntos por los que pasó el camión, del más viejo al más nuevo.
  route?: Location[];
  // Modo historial: se muestra cómo quedó un reparto ya hecho (orden en
  // que se visitó, clientes que no se visitaron, recorrido del GPS).
  history?: boolean;
  // Mapa más bajo, para pantallas donde la lista es lo importante.
  height?: "normal" | "bajo";
  // Encuadra el mapa sobre el camión (si hay señal) en vez de sobre todas
  // las paradas.
  followTruck?: boolean;
};

function MapStops({
  stops,
  truck = null,
  route = [],
  history = false,
  height = "normal",
  followTruck = false,
}: MapStopsProps) {
  const withPosition = stops.filter(
    (stop): stop is Stop & { position: Location } =>
      stop.position !== null,
  );

  // Para encuadrar: las paradas y, en el historial, también el recorrido
  // (se toman unos 200 puntos del recorrido para no trabajar de más).
  const step = Math.max(1, Math.ceil(route.length / 200));
  const pointsFrame: Location[] =
    followTruck && truck
      ? [truck.position]
      : [
          ...withPosition.map((stop) => stop.position),
          ...(history
            ? route.filter((_, index) => index % step === 0)
            : []),
        ];
  const key = JSON.stringify(pointsFrame);

  const isServed = (stop: Stop) =>
    stop.status === "entregado" || stop.status === "no-compra";

  const served = withPosition.filter(isServed);
  const toDo = withPosition.filter((stop) => !isServed(stop));
  const lastServed = served.at(-1);

  // Ruta planeada: sale de la planta y recorre las paradas en el orden de
  // los números, con o sin camión. Lo que ya se atendió va en gris; lo que
  // falta va en azul, desde el camión (si hay señal) o desde la última
  // parada atendida.
  const routeDone: Location[] =
    served.length > 0
      ? [PLANT, ...served.map((stop) => stop.position)]
      : [];

  const startToDo: Location =
    truck?.position ?? lastServed?.position ?? PLANT;

  const routeToDo: Location[] = [
    startToDo,
    ...toDo.map((stop) => stop.position),
  ];

  // Historial: orden en que se visitó (planta y cada cliente visitado, en
  // el orden de los números).
  const routeVisits: Location[] = [
    PLANT,
    ...withPosition
      .filter((stop) => stop.status !== "pendiente")
      .map((stop) => stop.position),
  ];

  const labels = history ? LABEL_HISTORY : LABEL;

  const icons: Record<string, ReturnType<typeof divIcon>> = {};

  for (const stop of withPosition) {
    // El contenido sale sólo de símbolos y números fijos, nunca de texto
    // de clientes.
    icons[stop.id] = divIcon({
      className: "pin-parada-contenedor",
      html: `<span class="pin-parada pin-${classOf(stop.status, history)}${stop.next ? " pin-siguiente" : ""}">${symbolOf(stop)}</span>`,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
    });
  }

  const quantities = ORDER_STATUSES.map((status) => ({
    status,
    cssClass: classOf(status, history),
    quantity: stops.filter((stop) => stop.status === status).length,
  }));

  return (
    <div>
      <ul className="leyenda-mapa">
        {quantities.map(({ status, cssClass, quantity }) => (
          <li key={status}>
            <span className={`pin-parada pin-${cssClass}`} aria-hidden="true" />
            {labels[status]} <b>{quantity}</b>
          </li>
        ))}
        {!history && (
          <li>
            <span className="leyenda-ruta" aria-hidden="true" />
            Ruta por hacer
          </li>
        )}
        {history && (
          <li>
            <span className="leyenda-ruta" aria-hidden="true" />
            Orden en que se visitó
          </li>
        )}
        {history && route.length > 1 && (
          <li>
            <span className="leyenda-gps" aria-hidden="true" />
            Recorrido del camión (GPS)
          </li>
        )}
      </ul>

      {withPosition.length === 0 && !truck ? (
        <p className="vacio-lado mb-0">
          Ningún cliente tiene ubicación marcada en el mapa.
        </p>
      ) : (
        <MapContainer
          center={
            withPosition[0]?.position ?? truck?.position ?? [-26.74, -65.256]
          }
          zoom={14}
          scrollWheelZoom={false}
          className={`mapa-paradas${height === "bajo" ? " bajo" : ""}`}
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
            attribution="© OpenStreetMap"
          />

          <Frame pointsKey={key} />

          {!history && routeDone.length > 1 && (
            <Polyline
              positions={routeDone}
              pathOptions={{
                color: "#7a868d",
                weight: 3,
                dashArray: "6 8",
                opacity: 0.8,
              }}
            />
          )}

          {!history && routeToDo.length > 1 && (
            <Polyline
              positions={routeToDo}
              pathOptions={{ color: "#15618f", weight: 5, dashArray: "10 8" }}
            />
          )}

          {history && routeVisits.length > 1 && (
            <Polyline
              positions={routeVisits}
              pathOptions={{ color: "#15618f", weight: 5, dashArray: "10 8" }}
            />
          )}

          {route.length > 1 && (
            <Polyline
              positions={route}
              pathOptions={{ color: "#071d2b", weight: 4, dashArray: "2 8" }}
            />
          )}

          {truck && (
            <Marker position={truck.position} icon={ICON_TRUCK}>
              <Popup>
                <strong>Camión</strong>
                <br />
                Última señal {timeAgo(truck.recordedAt)}
                {truck.speed !== null &&
                  ` · ${Math.round(truck.speed)} km/h`}
              </Popup>
            </Marker>
          )}

          {withPosition.map((stop) => (
            <Marker
              key={stop.id}
              position={stop.position}
              icon={icons[stop.id]}
            >
              <Popup>
                <strong>
                  {stop.number}. {stop.name}
                </strong>
                <br />
                {stop.address}
                <br />
                {stop.next ? "Próxima parada" : labels[stop.status]}
                {stop.photoUrl && (
                  <img
                    className="popup-foto"
                    src={stop.photoUrl}
                    alt={`Casa de ${stop.name}`}
                  />
                )}
                {stop.stepGps !== undefined && (
                  <>
                    <br />
                    {stop.stepGps
                      ? "El camión pasó por acá (GPS)"
                      : "El GPS no registró paso por acá"}
                  </>
                )}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      )}
    </div>
  );
}

export default MapStops;
