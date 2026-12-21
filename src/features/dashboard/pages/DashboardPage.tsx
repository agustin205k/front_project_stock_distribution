import { useEffect, useState } from "react";
import { Alert, Button, Card, Container, Spinner } from "react-bootstrap";
import { useNavigate } from "react-router";
import MapStops from "../../delivery/components/StopsMap";
import {
  buildStops,
  readSpecial,
  orderSavedOfDay,
  deliveryInProgress,
  type DayOfDelivery,
} from "../../delivery/utils/stops";
import { timeAgo } from "../../../shared/utils/time";
import { useDays } from "../../../shared/hooks/useDays";
import { signatureOfDelivery } from "../../delivery/utils/deliverySync";
import type { Location } from "../../clients/components/LocationPicker";
import {
  getClients,
  getRouteActive,
  getAllSales,
  getAllMovements,
  type ClientApi,
  type RouteActiveApi,
} from "../../../shared/api/api";
import {
  adaptSaleAVisit,
  calculateBalanceClient,
  loadClients,
  loadAccounts,
  loadProducts,
  loadVisits,
  mirrorClients,
  mergeMovements,
  getDateLocal,
  type Client,
  type Day,
  type AccountMovement,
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

// Muestra los centavos sólo cuando hacen falta ("$ 10.500" en vez de
// "$ 10.500,00"). Es sólo para mostrar: no cambia ningún cálculo.
function pesos(amount: number): string {
  const value = Number(amount) || 0;
  const integer = Number.isInteger(value);

  return value.toLocaleString("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: integer ? 0 : 2,
    maximumFractionDigits: integer ? 0 : 2,
  });
}

function adaptClient(clientApi: ClientApi): Client {
  return {
    id: clientApi._id,
    name: clientApi.name,
    phone: clientApi.phone,
    address: clientApi.address,
    usualDay: clientApi.usualDay,
    specialPrices: clientApi.specialPrices ?? {},
    sodaContainers: clientApi.sodaContainers,
    containers12L: clientApi.containers12L,
    containers20L: clientApi.containers20L,
  };
}

function Dashboard() {
  const navigate = useNavigate();
  const { days: DAYS } = useDays();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [clients, setClients] = useState<Client[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [accounts, setAccounts] = useState<AccountMovement[]>(loadAccounts);
  // true si no se pudieron traer los pagos de /cuentas: los saldos y
  // "Cobrado hoy" salen sólo del dispositivo y pueden estar incompletos.
  const [paymentsOutdated, setPaymentsOutdated] = useState(false);
  const [dayFilter, setDayFilter] = useState<Day | null>(null);
  const [locations, setLocations] = useState<Record<string, Location>>(
    {},
  );
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [route, setRoute] = useState<RouteActiveApi | null>(null);
  // Día del mapa: el del reparto en curso; si no hay, el de hoy (cuando es
  // día de reparto). Se puede cambiar para ver el recorrido de otro día.
  const [dayMap, setDayMap] = useState<DayOfDelivery>(() => {
    const inProgress = deliveryInProgress();

    if (inProgress) return inProgress.day;

    const ofToday = NAMES_DAY[new Date().getDay()] as DayOfDelivery;

    return DAYS.includes(ofToday) ? ofToday : DAYS[0];
  });

  // Posición del camión: se vuelve a pedir cada 10 segundos mientras la
  // pestaña está a la vista. Si falla, se reintenta en la vuelta siguiente.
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
      try {
        const [resultClients, resultSales, resultMovements] =
          await Promise.allSettled([
            getClients(),
            getAllSales(),
            getAllMovements(),
          ]);

        if (!live) return;

        if (resultMovements.status === "fulfilled") {
          setAccounts(
            mergeMovements(resultMovements.value, loadAccounts()),
          );
          setPaymentsOutdated(false);
        } else {
          setPaymentsOutdated(true);
        }

        if (resultClients.status === "fulfilled") {
          const adapted = resultClients.value.map(adaptClient);
          setClients(adapted);
          mirrorClients(adapted);

          const points: Record<string, Location> = {};

          for (const clientApi of resultClients.value) {
            if (
              typeof clientApi.lat === "number" &&
              typeof clientApi.lng === "number"
            ) {
              points[clientApi._id] = [clientApi.lat, clientApi.lng];
            }
          }

          setLocations(points);

          const photosByClient: Record<string, string> = {};

          for (const clientApi of resultClients.value) {
            if (clientApi.photoUrl) {
              photosByClient[clientApi._id] = clientApi.photoUrl;
            }
          }

          setPhotos(photosByClient);
        } else {
          setClients(loadClients());
          setError(
            "No se pudieron cargar los clientes. Se muestran los datos locales.",
          );
        }

        if (resultSales.status === "fulfilled") {
          setVisits(resultSales.value.map(adaptSaleAVisit));
        } else {
          // Fallback al espejo local. El Dashboard nunca escribe el
          // espejo de visitas.
          setVisits(loadVisits());
          setError((current) =>
            current ||
            (resultSales.reason instanceof Error &&
            resultSales.reason.message === "CONEXION"
              ? "No se pudo conectar con el servidor. Se muestran los datos locales."
              : "No se pudieron cargar las ventas. Se muestran los datos locales."),
          );
        }
      } finally {
        if (live) setLoading(false);
      }
    }

    void load();

    return () => {
      live = false;
    };
  }, []);

  const today = getDateLocal();

  const debtors = clients
    .map((client) => ({
      client,
      balance: calculateBalanceClient(visits, accounts, client.id),
    }))
    .filter((item) => item.balance > 0)
    .sort((a, b) => b.balance - a.balance);

  const totalToCollect = debtors.reduce((total, item) => total + item.balance, 0);

  const collectedToday = accounts
    .filter(
      (movement) =>
        movement.type === "pago" && movement.date === today,
    )
    .reduce((total, movement) => total + (Number(movement.amount) || 0), 0);

  const salesToday = visits
    .filter((visit) => visit.date === today && visit.status === "compro")
    .reduce((total, visit) => total + (Number(visit.total) || 0), 0);

  const visitsToday = visits.filter((visit) => visit.date === today);

  function clientsDistinct(statuses: Visit["estado"][]): number {
    return new Set(
      visitsToday
        .filter((visit) => statuses.includes(visit.status))
        .map((visit) => String(visit.clientId)),
    ).size;
  }

  const deliveriesToday = clientsDistinct(["compro"]);
  const comeBackLater = clientsDistinct(["repasar"]);
  const didNotBuy = clientsDistinct(["no-compro", "no-domicilio"]);
  const clientsOfToday = clients.filter(
    (client) => client.usualDay === NAMES_DAY[new Date().getDay()],
  ).length;

  // Paradas del día elegido. La fecha de las visitas es la del reparto en
  // curso si el día coincide, y si no la de hoy.
  const inProgress = deliveryInProgress();
  const dateMap = inProgress && inProgress.day === dayMap ? inProgress.date : today;

  // Con un reparto en curso sólo cuentan las visitas de ESE reparto; en un
  // día distinto al del reparto se muestra el plan sin visitas.
  const ofDeliveryInProgress = inProgress !== null && inProgress.day === dayMap;

  const stops = buildStops({
    clients,
    visitas: inProgress !== null && !ofDeliveryInProgress ? [] : visits,
    locations,
    photos,
    day: dayMap,
    date: dateMap,
    signature: ofDeliveryInProgress ? signatureOfDelivery(loadProducts()) : undefined,
    extras: ofDeliveryInProgress
      ? readSpecial(signatureOfDelivery(loadProducts()))
      : [],
    order: orderSavedOfDay(dayMap),
  });

  const pointsRoute: Location[] = (route?.positions ?? []).map(
    (position) => [position.lat, position.lng],
  );
  const lastSignal = route?.positions.at(-1) ?? null;

  const stopsNoLocation = stops.filter(
    (stop) => stop.position === null,
  ).length;

  const debtorsVisible = dayFilter
    ? debtors.filter((item) => item.client.usualDay === dayFilter)
    : debtors;

  return (
    <Container className="py-4 dashboard-page">
      <div className="monitor-titulo">
        <h1>Monitor de hoy</h1>
      </div>

      <dl className="cifras">
        <div>
          <dt>Entregas</dt>
          <dd>
            {deliveriesToday}
            {clientsOfToday > 0 && <small> de {clientsOfToday}</small>}
          </dd>
        </div>
        <div>
          <dt>Volver a pasar</dt>
          <dd>{comeBackLater}</dd>
        </div>
        <div>
          <dt>No compraron</dt>
          <dd>{didNotBuy}</dd>
        </div>
        <div>
          <dt>Ventas de hoy</dt>
          <dd>{pesos(salesToday)}</dd>
        </div>
        <div>
          <dt>Cobrado hoy</dt>
          <dd>{pesos(collectedToday)}</dd>
        </div>
        <div>
          <dt>Total por cobrar</dt>
          <dd>{pesos(totalToCollect)}</dd>
        </div>
        <div>
          <dt>Clientes con deuda</dt>
          <dd>{debtors.length}</dd>
        </div>
      </dl>

      <div className="monitor-columnas">
        <div>
      <Card className="dashboard-panel mb-3">
        <Card.Body>
          <div className="dashboard-panel-cabecera mb-3">
            <div>
              <h2 className="h5 mb-1">Recorrido del {dayMap}</h2>
              <div className="small text-muted">
                {lastSignal
                  ? `Camión: última señal ${timeAgo(lastSignal.recordedAt)}`
                  : route?.uniqueKey
                    ? "Reparto en curso, todavía sin señal del camión."
                    : "Paradas del día según el recorrido de Ventas."}
              </div>
            </div>
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => navigate("/delivery")}
            >
              Ver reparto
            </Button>
          </div>

          <div className="dias-botones mb-3">
            {DAYS.map((day) => (
              <button
                key={day}
                type="button"
                aria-pressed={dayMap === day}
                onClick={() => setDayMap(day)}
              >
                <b>{day}</b>
              </button>
            ))}
          </div>

          {stops.length === 0 && !lastSignal ? (
            <p className="vacio-lado mb-0">
              No hay clientes con día habitual {dayMap}.
            </p>
          ) : (
            <>
              <MapStops
                stops={stops}
                route={pointsRoute}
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

              {stopsNoLocation > 0 && (
                <div className="small text-muted mt-2">
                  {stopsNoLocation === 1
                    ? "1 cliente no tiene ubicación en el mapa."
                    : `${stopsNoLocation} clientes no tienen ubicación en el mapa.`}{" "}
                  Podés marcarla desde{" "}
                  <button
                    type="button"
                    className="enlace-boton"
                    onClick={() => navigate("/clients")}
                  >
                    Clientes
                  </button>
                  .
                </div>
              )}
            </>
          )}
        </Card.Body>
      </Card>

      <Card className="dashboard-panel">
          <Card.Body>
            <div className="dashboard-panel-cabecera mb-3">
              <div>
                <h2 className="h5 mb-1">Resumen financiero</h2>
                <div className="small text-muted">
                  Deudas, ventas y cobros de todos los clientes.
                </div>
              </div>
            </div>

            {loading && (
              <div className="dashboard-cargando mb-3">
                <Spinner animation="border" size="sm" className="me-2" />
                Cargando resumen financiero...
              </div>
            )}

            {error && !loading && (
              <Alert variant="warning" className="py-2">
                {error}
              </Alert>
            )}

            {paymentsOutdated && !loading && (
              <Alert variant="warning" className="py-2">
                No se pudieron cargar los pagos del servidor. Los saldos y
                "Cobrado hoy" usan sólo los datos de este dispositivo y pueden
                estar desactualizados.
              </Alert>
            )}

            <div className="dashboard-dias mb-3">
              {DAYS.map((day) => {
                const debtorsOfDay = debtors.filter(
                  (item) => item.client.usualDay === day,
                );
                const totalOfDay = debtorsOfDay.reduce(
                  (total, item) => total + item.balance,
                  0,
                );
                const active = dayFilter === day;

                return (
                  <button
                    key={day}
                    type="button"
                    className={`dashboard-dia ${active ? "activo" : ""}`}
                    aria-pressed={active}
                    onClick={() => setDayFilter(active ? null : day)}
                  >
                    <span className="dashboard-dia-nombre">{day}</span>
                    <span className="dashboard-dia-cantidad">
                      {debtorsOfDay.length}
                    </span>
                    <span className="dashboard-dia-monto">
                      {pesos(totalOfDay)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <h3 className="h6 mb-0">
                {dayFilter
                  ? `Clientes con deuda — ${dayFilter}`
                  : "Clientes con deuda"}
              </h3>
              {dayFilter && (
                <Button
                  variant="outline-secondary"
                  size="sm"
                  onClick={() => setDayFilter(null)}
                >
                  Ver todos los días
                </Button>
              )}
            </div>

            {debtorsVisible.length === 0 ? (
              <Alert variant="light" className="mb-0">
                {dayFilter
                  ? `No hay clientes con deuda el ${dayFilter}.`
                  : "No hay clientes con deuda pendiente."}
              </Alert>
            ) : (
              <div className="deudores-grilla">
                {debtorsVisible.map(({ client, balance }) => (
                  <div key={String(client.id)} className="deudor-tarjeta">
                    <strong>{client.name}</strong>
                    <span className="deudor-dato">{client.address}</span>
                    <span className="deudor-dato">
                      Habitual: {client.usualDay}
                    </span>
                    <span className="deudor-saldo">{pesos(balance)}</span>

                    <Button
                      variant="warning"
                      onClick={() =>
                        navigate(`/sales/${String(client.id)}/debt`)
                      }
                    >
                      Cobrar
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card.Body>
        </Card>
        </div>

      </div>
    </Container>
  );
}

export default Dashboard;
