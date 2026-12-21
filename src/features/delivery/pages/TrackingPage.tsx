import { useEffect, useState } from "react";
import { Alert, Button, Card, Container } from "react-bootstrap";
import MapStops from "../components/StopsMap";
import type { Location } from "../../clients/components/LocationPicker";
import {
  buildStops,
  readSpecial,
  orderSavedOfDay,
  deliveryInProgress,
  type DayOfDelivery,
} from "../utils/stops";
import { timeAgo } from "../../../shared/utils/time";
import { useDays } from "../../../shared/hooks/useDays";
import { signatureOfDelivery } from "../utils/deliverySync";
import {
  getClients,
  getRouteActive,
  getAllSales,
  type RouteActiveApi,
} from "../../../shared/api/api";
import {
  adaptSaleAVisit,
  loadClients,
  loadProducts,
  loadVisits,
  getDateLocal,
  type Client,
  type Visit,
} from "../../sales/utils/salesStorage";

const NAMES_DAY = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

const LABEL_STATUS = {
  pendiente: "Todavía no pasó",
  repasar: "Volver a pasar",
  entregado: "Entregado",
  "no-compra": "Hoy no compra",
} as const;

function Tracking() {
  const { days: DAYS } = useDays();

  const [clients, setClients] = useState<Client[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [locations, setLocations] = useState<Record<string, Location>>(
    {},
  );
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [route, setRoute] = useState<RouteActiveApi | null>(null);
  const [follow, setFollow] = useState(true);
  const [notice, setNotice] = useState("");

  // Posición del camión: se vuelve a pedir cada 10 segundos mientras la
  // pestaña está a la vista.
  useEffect(() => {
    let live = true;

    async function readRoute() {
      if (document.visibilityState === "hidden") return;

      try {
        const result = await getRouteActive(300);

        if (live) setRoute(result);
      } catch {
        // Sin señal por ahora.
      }
    }

    void readRoute();
    const interval = window.setInterval(() => void readRoute(), 10_000);

    return () => {
      live = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let live = true;

    async function load() {
      const [resultClients, resultSales] = await Promise.allSettled([
        getClients(),
        getAllSales(),
      ]);

      if (!live) return;

      if (resultClients.status === "fulfilled") {
        const points: Record<string, Location> = {};
        const photosByClient: Record<string, string> = {};

        for (const clientApi of resultClients.value) {
          if (
            typeof clientApi.lat === "number" &&
            typeof clientApi.lng === "number"
          ) {
            points[clientApi._id] = [clientApi.lat, clientApi.lng];
          }

          if (clientApi.photoUrl) {
            photosByClient[clientApi._id] = clientApi.photoUrl;
          }
        }

        setClients(
          resultClients.value.map((clientApi) => ({
            id: clientApi._id,
            name: clientApi.name,
            phone: clientApi.phone,
            address: clientApi.address,
            usualDay: clientApi.usualDay,
            specialPrices: clientApi.specialPrices ?? {},
            sodaContainers: clientApi.sodaContainers,
            containers12L: clientApi.containers12L,
            containers20L: clientApi.containers20L,
          })),
        );
        setLocations(points);
        setPhotos(photosByClient);
      } else {
        setClients(loadClients());
        setNotice(
          "No se pudieron cargar los clientes. Se muestran los datos locales.",
        );
      }

      if (resultSales.status === "fulfilled") {
        setVisits(resultSales.value.map(adaptSaleAVisit));
      } else {
        setVisits(loadVisits());
      }
    }

    void load();

    return () => {
      live = false;
    };
  }, []);

  // El día es el del reparto en curso; si no hay, el de hoy (cuando es día
  // de reparto).
  const inProgress = deliveryInProgress();
  const today = getDateLocal();
  const ofToday = NAMES_DAY[new Date().getDay()] as DayOfDelivery;
  const day: DayOfDelivery = inProgress
    ? inProgress.day
    : DAYS.includes(ofToday)
      ? ofToday
      : DAYS[0];
  const date = inProgress ? inProgress.date : today;

  const stops = buildStops({
    clients,
    visitas,
    locations,
    photos,
    day,
    date,
    signature: inProgress ? signatureOfDelivery(loadProducts()) : undefined,
    extras: inProgress ? readSpecial(signatureOfDelivery(loadProducts())) : [],
    order: orderSavedOfDay(day),
  });

  const pointsRoute: Location[] = (route?.positions ?? []).map(
    (position) => [position.lat, position.lng],
  );
  const lastSignal = route?.positions.at(-1) ?? null;
  // Sólo hay seguimiento con un reparto iniciado (en este dispositivo o en
  // el servidor, si se inició desde otro).
  const deliveryActive = inProgress !== null || Boolean(route?.uniqueKey);
  const alreadyPassed = stops.filter((stop) => stop.status !== "pendiente");

  return (
    <Container className="py-4 dashboard-page">
      <div className="monitor-titulo">
        <h1>Seguimiento del camión</h1>
      </div>

      {notice && (
        <Alert variant="warning" className="py-2">
          {notice}
        </Alert>
      )}

      {!deliveryActive ? (
        <Card className="dashboard-panel">
          <Card.Body>
            <p className="vacio-lado mb-0">
              No hay un reparto en curso. Cuando se inicie el reparto van a
              aparecer acá los clientes y el camión en tiempo real.
            </p>
          </Card.Body>
        </Card>
      ) : (
        <>
      <Card className="dashboard-panel mb-3">
        <Card.Body>
          <div className="dashboard-panel-cabecera mb-3">
            <div>
              <h2 className="h5 mb-1">Camión 1</h2>
              <div className="small text-muted">
                {lastSignal
                  ? `El camión está en camino · última señal ${timeAgo(lastSignal.recordedAt)}`
                  : route?.uniqueKey
                    ? "Reparto en curso, todavía sin señal del camión."
                    : "El camión está en la distribuidora."}
              </div>
            </div>

            <div className="acciones-monitor">
              <Button
                variant={follow ? "primary" : "outline-secondary"}
                size="sm"
                aria-pressed={follow}
                onClick={() => setFollow(true)}
              >
                Seguir al camión
              </Button>
              <Button
                variant={follow ? "outline-secondary" : "primary"}
                size="sm"
                aria-pressed={!follow}
                onClick={() => setFollow(false)}
              >
                Ver todo el recorrido
              </Button>
            </div>
          </div>

          <MapStops
            stops={stops}
            route={pointsRoute}
            followTruck={follow}
            truck={
              lastSignal
                ? {
                    position: [lastSignal.lat, lastSignal.lng],
                    recordedAt: lastSignal.recordedAt,
                    speed: lastSignal.speed,
                  }
                : null
            }
          />
        </Card.Body>
      </Card>

      <Card className="dashboard-panel">
        <Card.Body>
          <h2 className="h5 mb-3">Por dónde pasó</h2>

          {alreadyPassed.length === 0 ? (
            <p className="vacio-lado mb-0">
              Todavía no pasó por ningún cliente con el GPS encendido.
            </p>
          ) : (
            <ul className="mb-0">
              {alreadyPassed.map((stop) => (
                <li key={stop.id}>
                  <strong>
                    {stop.number}. {stop.name}
                  </strong>{" "}
                  · {LABEL_STATUS[stop.status]}
                </li>
              ))}
            </ul>
          )}
        </Card.Body>
      </Card>
        </>
      )}
    </Container>
  );
}

export default Tracking;
