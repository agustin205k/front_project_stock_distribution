import { useEffect, useState } from "react";
import { Spinner } from "react-bootstrap";
import MapStops from "./StopsMap";
import type { Location } from "../../clients/components/LocationPicker";
import {
  getClients,
  getRouteOfDelivery,
  type ClientApi,
  type GpsPositionApi,
} from "../../../shared/api/api";
import { buildStopsHistory } from "../utils/stops";
import { signatureOfClosing } from "../utils/deliverySync";

type VisitMap = {
  _id?: string;
  clientId: string | number;
  date: string;
  status: "compro" | "no-compro" | "no-domicilio" | "repasar";
  deliverySignature?: string;
};

type MapHistoryProps = {
  // Cierre del reparto (si existe): su id es la clave con la que se guardó
  // el recorrido del GPS, y sus items sirven para reconocer sus visitas.
  delivery: {
    id: string;
    items: Array<{ productId: string | number; outgoing: number }>;
  } | null;
  day: string;
  // Visitas de esa fecha y ese día de reparto.
  visits: VisitMap[];
};

// Los clientes se reutilizan sólo unos segundos (para no pedirlos de nuevo
// al abrir varios repartos seguidos). Pasado ese tiempo se vuelven a pedir:
// así un cliente nuevo o una ubicación recién marcada (por ejemplo, un
// cliente especial del reparto) aparecen en el mapa.
const VALIDITY_CLIENTS_MS = 10_000;

let clientsInCache: Promise<ClientApi[]> | null = null;
let clientsOrdersIn = 0;

function clientsForMap(): Promise<ClientApi[]> {
  if (
    !clientsInCache ||
    Date.now() - clientsOrdersIn > VALIDITY_CLIENTS_MS
  ) {
    clientsOrdersIn = Date.now();
    clientsInCache = getClients().catch((error: unknown) => {
      clientsInCache = null;
      throw error;
    });
  }

  return clientsInCache;
}

function MapHistory({ delivery, day, visits }: MapHistoryProps) {
  const deliveryId = delivery?.id ?? null;

  const [clients, setClients] = useState<ClientApi[] | null>(null);
  const [errorClients, setErrorClients] = useState("");
  const [route, setRoute] = useState<GpsPositionApi[]>([]);
  // Sin cierre no hay clave con la que buscar el recorrido.
  const [routeReady, setRouteReady] = useState(deliveryId === null);

  useEffect(() => {
    let active = true;

    clientsForMap()
      .then((list) => {
        if (active) setClients(list);
      })
      .catch(() => {
        if (active) {
          setErrorClients("No se pudieron cargar los clientes para el mapa.");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (deliveryId === null) return;

    let active = true;

    getRouteOfDelivery(deliveryId)
      .then((result) => {
        if (active) setRoute(result.positions);
      })
      .catch(() => {
        // Sin recorrido de GPS: el mapa muestra igual los clientes.
      })
      .finally(() => {
        if (active) setRouteReady(true);
      });

    return () => {
      active = false;
    };
  }, [deliveryId]);

  if (errorClients) {
    return <p className="text-muted mb-0">{errorClients}</p>;
  }

  if (!clients || !routeReady) {
    return (
      <div className="text-muted">
        <Spinner animation="border" size="sm" className="me-2" />
        Cargando el mapa del reparto...
      </div>
    );
  }

  // Si el cierre se reconoce, sólo cuentan las visitas de ese reparto; si
  // no, todas las de la fecha (como hace el resto de la pantalla).
  const signature = delivery ? signatureOfClosing(delivery.id, delivery.items) : "";
  const ofDelivery = signature
    ? visits.filter((visit) => visit.deliverySignature === signature)
    : [];
  const used = ofDelivery.length > 0 ? ofDelivery : visits;

  const locations: Record<string, Location> = {};
  const photos: Record<string, string> = {};

  for (const client of clients) {
    if (typeof client.lat === "number" && typeof client.lng === "number") {
      locations[client._id] = [client.lat, client.lng];
    }

    if (client.photoUrl) {
      photos[client._id] = client.photoUrl;
    }
  }

  const points: Location[] = route.map((position) => [
    position.lat,
    position.lng,
  ]);

  const stops = buildStopsHistory({
    clients: clients.map((client) => ({
      id: client._id,
      name: client.name,
      address: client.address,
      usualDay: client.usualDay,
    })),
    visits: used,
    locations,
    day,
    positions: points,
    photos,
  });

  const visited = stops.filter((stop) => stop.status !== "pendiente");
  const noVisited = stops.filter((stop) => stop.status === "pendiente");
  const withLocation = stops.filter((stop) => stop.position !== null);
  const noLocation = stops.length - withLocation.length;
  const hasGps = points.length > 0;
  const stepGps = withLocation.filter((stop) => stop.stepGps).length;

  return (
    <div className="mapa-historial">
      <h5 className="mb-1">Mapa del reparto</h5>

      <p className="small text-muted">
        Así quedó el recorrido: los números siguen el orden en que se visitó a
        cada cliente.
      </p>

      <MapStops history stops={stops} route={points} />

      <ul className="resumen-recorrido">
        <li>
          Se visitó a{" "}
          <b>
            {visited.length} de {stops.length}
          </b>{" "}
          clientes del día.{" "}
          {noVisited.length === 0
            ? "Se pasó por todos."
            : `No se visitó a: ${noVisited.map((stop) => stop.name).join(", ")}.`}
        </li>

        {hasGps ? (
          <li>
            Según el GPS, el camión pasó por{" "}
            <b>
              {stepGps} de {withLocation.length}
            </b>{" "}
            clientes con ubicación.
          </li>
        ) : (
          <li className="text-muted">
            No hay recorrido de GPS guardado para este reparto (el GPS no se
            encendió, o los puntos son de hace más de 30 días y ya se borraron).
          </li>
        )}

        {noLocation > 0 && (
          <li className="text-warning-emphasis">
            <b>
              {noLocation === 1
                ? "1 cliente no tiene ubicación y no se dibuja en el mapa: "
                : `${noLocation} clientes no tienen ubicación y no se dibujan en el mapa: `}
            </b>
            {stops
              .filter((stop) => stop.position === null)
              .map((stop) => stop.name)
              .join(", ")}
            . Marcala desde Clientes para que aparezca.
          </li>
        )}
      </ul>
    </div>
  );
}

export default MapHistory;
