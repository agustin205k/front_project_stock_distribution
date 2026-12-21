
import { useEffect, useState, type TouchEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import CreateDay from "../../clients/components/CreateDay";
import { normalizeOrder, orderEmpty, type DayWeek } from "../../../shared/utils/days";
import { useDays } from "../../../shared/hooks/useDays";
import { signatureOfDelivery } from "../../delivery/utils/deliverySync";
import MapStops from "../../delivery/components/StopsMap";
import SelectorLocation, {
  type Location,
} from "../../clients/components/LocationPicker";
import {
  PLANT,
  buildStops,
  changeSpecial,
  readSpecial,
  sortByProximity,
} from "../../delivery/utils/stops";
import Icon from "../../../shared/components/Icon";
import ImageProduct from "../../../shared/components/ProductImage";
import {
  Alert,
  Badge,
  Button,
  Card,
  Container,
  Form,
  Modal,
} from "react-bootstrap";
import {
  updateLocationClient,
  getClients,
  getRouteActive,
  getAllMovements,
  getSalesByClient,
  type ClientApi,
} from "../../../shared/api/api";
import {
  adaptSaleAVisit,
  calculateBalanceClient,
  combineVisits,
  mirrorClients,
  mergeMovements,
} from "../utils/salesStorage";

type Day = DayWeek;
type VisitStatus = "compro" | "no-compro" | "no-domicilio" | "repasar";
type VisitType = "Habitual" | "Especial";
type OrderClients = Record<Day, string[]>;

type StatusNavegacion = {
  clientId?: string;
  deliveryDay?: Day;
  dateDelivery?: string;
  integrated?: boolean;
  search?: string;
  modeClientsSpecial?: boolean;
  // Pantalla de fondo cuando la acción se abre como ventana encima.
  fondo?: { pathname: string; search: string; hash: string };
};

type Client = {
  id: string;
  name: string;
  phone: string;
  address: string;
  usualDay: Day;
  specialPrices: Record<string, number>;
  sodaContainers?: number;
  containers12L?: number;
  containers20L?: number;
};

type ProductDelivery = {
  productId: string;
  name: string;
  price: number;
  outgoing: number;
};

type Visit = {
  // Id de MongoDB. Las visitas viejas del espejo pueden no tenerlo.
  _id?: string;
  clientId: number | string;
  date: string;
  dayVisit: Day;
  visitType?: VisitType;
  deliverySignature: string;
  status: VisitStatus;
  quantities: Record<string, number>;
  total: number;
  paymentMethod?: "efectivo" | "transferencia" | "fiado";
  initialPayment?: number;
  debtReference?: string;
};

type AccountMovement = {
  id: string;
  clientId: number | string;
  date: string;
  type: "deuda" | "pago" | "venta-cobrada";
  amount: number;
  detailProducts?: string[];
  paymentMethod: "efectivo" | "transferencia";
  description: string;
  reference?: string;
};

type SalesProps = {
  integrated?: boolean;
  deliveryDay?: Day;
  dateDelivery?: string;
  onFinishVisits?: () => void;
};

const CLIENTS_KEY = "agua-y-soda-clientes";
const DELIVERY_KEY = "agua-y-soda-active-reparto";
const VISITS_KEY = "agua-y-soda-ventas-visitas";
const ACCOUNTS_KEY = "agua-y-soda-cuentas";
const ORDER_CLIENTS_KEY = "agua-y-soda-orden-clientes";

function loadClients(): Client[] {
  try {
    const data = localStorage.getItem(CLIENTS_KEY);
    if (!data) return [];
    const result: unknown = JSON.parse(data);
    return Array.isArray(result) ? (result as Client[]) : [];
  } catch {
    return [];
  }
}

function loadOrderClients(): OrderClients {
  const empty: OrderClients = orderEmpty();

  try {
    const data = localStorage.getItem(ORDER_CLIENTS_KEY);
    if (!data) return empty;
    const saved = JSON.parse(data) as Partial<OrderClients>;

    return normalizeOrder(saved);
  } catch {
    return empty;
  }
}

function adaptClient(client: ClientApi): Client {
  return {
    id: client._id,
    name: client.name,
    phone: client.phone,
    address: client.address,
    usualDay: client.usualDay,
    specialPrices: client.specialPrices ?? {},
    sodaContainers: client.sodaContainers,
    containers12L: client.containers12L,
    containers20L: client.containers20L,
  };
}

// Mezcla el espejo local con las visitas de la API sin perder ninguna:
// las entradas viejas sin _id sólo se descartan si las reemplaza la API.
function mirrorVisits(visitsApi: Visit[]): Visit[] {
  const combined = combineVisits(loadVisits(), visitsApi);

  try {
    localStorage.setItem(VISITS_KEY, JSON.stringify(combined));
  } catch {
    // Si el espejo falla, la pantalla sigue funcionando con la API.
  }

  return combined;
}

function loadProducts(): ProductDelivery[] {
  try {
    const data = localStorage.getItem(DELIVERY_KEY);
    if (!data) return [];

    const saved: unknown = JSON.parse(data);
    let items: unknown[];

    if (Array.isArray(saved)) {
      items = saved;
    } else if (
      typeof saved === "object" &&
      saved !== null &&
      "items" in saved &&
      Array.isArray(saved.items)
    ) {
      items = saved.items;
    } else {
      return [];
    }

    return items.map((item) => {
      const product = item as Partial<ProductDelivery>;
      return {
        productId: String(product.productId ?? ""),
        name: String(product.name ?? ""),
        price: Number(product.price) || 0,
        outgoing: Number(product.outgoing) || 0,
      };
    });
  } catch {
    return [];
  }
}

function loadVisits(): Visit[] {
  try {
    const data = localStorage.getItem(VISITS_KEY);
    if (!data) return [];
    const result: unknown = JSON.parse(data);
    return Array.isArray(result) ? (result as Visit[]) : [];
  } catch {
    return [];
  }
}

function loadAccounts(): AccountMovement[] {
  try {
    const data = localStorage.getItem(ACCOUNTS_KEY);
    if (!data) return [];
    const result: unknown = JSON.parse(data);
    return Array.isArray(result) ? (result as AccountMovement[]) : [];
  } catch {
    return [];
  }
}

function getDateLocal(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatPrice(price: number): string {
  return price.toLocaleString("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 2,
  });
}

function Sales({
  integrated = false,
  deliveryDay,
  dateDelivery,
  onFinishVisits,
}: SalesProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const statusPrevious = (location.state ?? {}) as StatusNavegacion;

  const [daySelected, setDaySelected] = useState<Day>(
    statusPrevious.deliveryDay ?? deliveryDay ?? "Martes",
  );
  const [clients, setClients] = useState<Client[]>([]);
  // Días de reparto: los de siempre, los creados y los que ya están en uso.
  const daysInUse: string[] = [
    ...clients.map((client) => client.usualDay),
    daySelected,
    ...(deliveryDay ? [deliveryDay] : []),
  ];
  const { days: DAYS } = useDays(daysInUse);
  const [loadingClients, setLoadingClients] = useState(true);
  const [errorClients, setErrorClients] = useState("");
  const [products, setProducts] =
    useState<ProductDelivery[]>(loadProducts);
  const [visits, setVisits] = useState<Visit[]>(loadVisits);
  const [loadingVisits, setLoadingVisits] = useState(true);
  const [errorVisits, setErrorVisits] = useState("");
  const [accounts, setAccounts] = useState<AccountMovement[]>(loadAccounts);
  // true si no se pudieron traer los pagos de /cuentas: el saldo sale
  // sólo de este dispositivo y puede estar incompleto.
  const [paymentsOutdated, setPaymentsOutdated] = useState(false);
  const [orderClients, setOrderClients] =
    useState<OrderClients>(loadOrderClients);
  const [clientDragged, setClientDragged] = useState<string | null>(
    null,
  );
  const [clientSelected, setClientSelected] = useState<string | null>(
    statusPrevious.clientId ?? null,
  );
  const [search, setSearch] = useState(statusPrevious.search ?? "");
  const [modeClientsSpecial, setModeClientsSpecial] = useState(
    statusPrevious.modeClientsSpecial ?? false,
  );
  const [message, setMessage] = useState("");
  const [confirmingFinish, setConfirmingFinish] = useState(false);
  const [locations, setLocations] = useState<Record<string, Location>>(
    {},
  );
  // Foto de la casa de cada cliente (por id), si la tiene.
  const [photos, setPhotos] = useState<Record<string, string>>({});
  // Marcar la ubicación de un cliente que todavía no la tiene.
  const [clientUbicando, setClientUbicando] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [locationNew, setLocationNew] = useState<Location | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);
  // Sólo sirve para volver a dibujar cuando cambian los clientes
  // especiales agregados al recorrido (se guardan en localStorage).
  const [, setChangeSpecial] = useState(0);

  useEffect(() => {
    let active = true;

    getClients()
      .then((clientsApi) => {
        if (!active) return;
        const adapted = clientsApi.map(adaptClient);
        setClients(adapted);
        mirrorClients(adapted);
        setErrorClients("");

        const points: Record<string, Location> = {};

        for (const clientApi of clientsApi) {
          if (
            typeof clientApi.lat === "number" &&
            typeof clientApi.lng === "number"
          ) {
            points[clientApi._id] = [clientApi.lat, clientApi.lng];
          }
        }

        setLocations(points);

        const photosByClient: Record<string, string> = {};

        for (const clientApi of clientsApi) {
          if (clientApi.photoUrl) {
            photosByClient[clientApi._id] = clientApi.photoUrl;
          }
        }

        setPhotos(photosByClient);
      })
      .catch((error: Error) => {
        if (!active) return;
        setErrorClients(
          error.message || "No se pudieron cargar los clientes.",
        );
        setClients(loadClients());
      })
      .finally(() => {
        if (active) setLoadingClients(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    getAllMovements()
      .then((movementsApi) => {
        if (!active) return;
        setAccounts(mergeMovements(movementsApi, loadAccounts()));
        setPaymentsOutdated(false);
      })
      .catch(() => {
        if (!active) return;
        // Se conservan los pagos locales; se avisa que pueden faltar.
        setPaymentsOutdated(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loadingClients) return;

    let active = true;

    Promise.all(clients.map((client) => getSalesByClient(client.id)))
      .then((lists) => {
        if (!active) return;
        const visitsApi = lists.flat().map(adaptSaleAVisit);
        setVisits(mirrorVisits(visitsApi));
        setErrorVisits("");
      })
      .catch((error: Error) => {
        if (!active) return;
        setErrorVisits(
          error.message === "CONEXION"
            ? "No se pudo conectar con el servidor."
            : error.message || "No se pudieron cargar las visitas.",
        );
      })
      .finally(() => {
        if (active) setLoadingVisits(false);
      });

    return () => {
      active = false;
    };
  }, [loadingClients, clients]);

  const dateToday = dateDelivery ?? getDateLocal();
  const dayActive = integrated
    ? (deliveryDay ?? daySelected)
    : daySelected;

  const productsAvailable = products.filter(
    (product) => product.outgoing > 0,
  );

  const deliverySignature = signatureOfDelivery(products);

  // Clientes de otro día agregados al recorrido de este reparto.
  const special = readSpecial(deliverySignature);

  const hasDelivery = productsAvailable.length > 0;

  const clientsFiltrados = clients.filter((client) => {
    const text = search.toLowerCase().trim();

    const matchesSearch =
      !text ||
      client.name.toLowerCase().includes(text) ||
      client.address.toLowerCase().includes(text) ||
      client.phone.toLowerCase().includes(text);

    if (!matchesSearch) return false;

    if (integrated) {
      if (modeClientsSpecial) {
        return client.usualDay !== dayActive;
      }
      return (
        client.usualDay === dayActive ||
        special.includes(String(client.id))
      );
    }

    if (text) return true;
    return client.usualDay === dayActive;
  });

  const clientsSorted = [...clientsFiltrados].sort((a, b) => {
    const orderOfDay = orderClients[dayActive];
    const positionA = orderOfDay.indexOf(a.id);
    const positionB = orderOfDay.indexOf(b.id);

    if (positionA === -1 && positionB === -1) {
      return a.name.localeCompare(b.name);
    }
    if (positionA === -1) return 1;
    if (positionB === -1) return -1;
    return positionA - positionB;
  });

  const clientCurrent = clients.find(
    (client) => client.id === clientSelected,
  );

  // Paradas del recorrido para el mapa (mismo orden que la lista).
  const stops = buildStops({
    clients,
    visitas,
    locations,
    day: dayActive,
    date: dateToday,
    signature: deliverySignature,
    extras: special,
    photos,
    order: orderClients[dayActive],
  });

  const stopsNoLocation = stops.filter(
    (stop) => stop.position === null,
  ).length;

  const clientsToReview = stops.filter(
    (stop) => stop.status === "repasar",
  );

  const stopById = new Map(stops.map((stop) => [stop.id, stop]));

  // Reordena las paradas que faltan de la más cercana a la más lejana. El
  // punto de partida es el camión (si el GPS está enviando), si no el
  // último cliente atendido y, si no, la planta.
  async function sortByProximityNow() {
    const noAtender = stops.filter(
      (stop) => stop.status === "pendiente" && stop.position !== null,
    );

    if (noAtender.length < 2) {
      setMessage(
        "Para ordenar por cercanía hacen falta al menos 2 paradas pendientes con ubicación en el mapa.",
      );
      return;
    }

    let start: Location = PLANT;

    const lastServed = [...stops]
      .reverse()
      .find(
        (stop) =>
          stop.position !== null &&
          (stop.status === "entregado" || stop.status === "no-compra"),
      );

    if (lastServed?.position) start = lastServed.position;

    try {
      const route = await getRouteActive(1);
      const truck = route.positions.at(-1);

      if (truck) start = [truck.lat, truck.lng];
    } catch {
      // Sin señal del camión: se usa el último cliente o la planta.
    }

    const newIds = sortByProximity(stops, start);
    const remaining = orderClients[dayActive].filter(
      (id) => !newIds.includes(id),
    );

    saveOrder({
      ...orderClients,
      [dayActive]: [...newIds, ...remaining],
    });
    setMessage("Recorrido ordenado por cercanía.");
  }

  function openLocation(id: string, name: string) {
    setClientUbicando({ id, name });
    setLocationNew(null);
  }

  async function saveLocation() {
    if (!clientUbicando || !locationNew || savingLocation) return;

    setSavingLocation(true);

    try {
      await updateLocationClient(clientUbicando.id, locationNew);

      setLocations((current) => ({
        ...current,
        [clientUbicando.id]: locationNew,
      }));
      setClientUbicando(null);
      setMessage("Ubicación guardada correctamente.");
    } catch {
      setMessage("No se pudo guardar la ubicación. Probá de nuevo.");
    } finally {
      setSavingLocation(false);
    }
  }

  // Suma o saca a un cliente de otro día del recorrido de este reparto: así
  // aparece en el mapa, en la ruta y en la lista con su número.
  function alternarSpecial(clientId: string, add: boolean) {
    changeSpecial(deliverySignature, clientId, add);
    setChangeSpecial((n) => n + 1);
    setMessage(
      add
        ? "Cliente agregado al recorrido de hoy."
        : "Cliente sacado del recorrido de hoy.",
    );
  }

  function balanceClient(clientId: string): number {
    // Misma fórmula que usa Cobrar deuda y el Dashboard (función
    // compartida en ventasStorage).
    return calculateBalanceClient(visits, accounts, clientId);
  }

  function saveOrder(newOrder: OrderClients) {
    setOrderClients(newOrder);
    localStorage.setItem(ORDER_CLIENTS_KEY, JSON.stringify(newOrder));
  }

  function moveClient(idMoved: string, idDestination: string) {
    if (idMoved === idDestination) return;

    const orderOfDay = [...orderClients[dayActive]];
    const idsVisible = clientsFiltrados.map((client) => client.id);

    const orderCompleto = [
      ...orderOfDay,
      ...idsVisible.filter((id) => !orderOfDay.includes(id)),
    ];

    const positionOrigin = orderCompleto.indexOf(idMoved);
    const positionDestination = orderCompleto.indexOf(idDestination);

    if (positionOrigin === -1 || positionDestination === -1) return;

    const [clientMoved] = orderCompleto.splice(positionOrigin, 1);
    const newPosition = orderCompleto.indexOf(idDestination);

    if (newPosition === -1) return;

    orderCompleto.splice(newPosition, 0, clientMoved);

    saveOrder({
      ...orderClients,
      [dayActive]: orderCompleto,
    });

    setMessage("Orden del recorrido actualizado.");
  }

  function startDrag(id: string) {
    setClientDragged(id);
  }

  function finishDrag(event: TouchEvent<HTMLDivElement>) {
    if (clientDragged === null) return;

    const touch = event.changedTouches[0];

    if (!touch) {
      setClientDragged(null);
      return;
    }

    const elemento = document.elementFromPoint(touch.clientX, touch.clientY);
    const card = elemento?.closest("[data-cliente-id]");
    const idDestination = card?.getAttribute("data-cliente-id");

    if (idDestination) {
      moveClient(clientDragged, idDestination);
    }

    setClientDragged(null);
  }

  function updateOutgoing() {
    setProducts(loadProducts());
    setMessage("Se actualizaron los productos de la salida del reparto.");
  }

  function selectClient(client: Client) {
    if (clientSelected === client.id) {
      setClientSelected(null);
      setMessage("");
      return;
    }

    setClientSelected(client.id);
    setMessage("");
  }

  function nameStatus(status: VisitStatus): string {
    if (status === "compro") return "Compró";
    if (status === "no-compro") return "No compró";
    if (status === "no-domicilio") return "No estaba";
    return "Repasar";
  }

  function getVisitType(visit: Visit, client: Client): VisitType {
    if (visit.visitType) return visit.visitType;

    return visit.dayVisit === client.usualDay
      ? "Habitual"
      : "Especial";
  }

  function openScreenClient(
    clientId: string,
    screen: "registrar" | "deuda" | "envases" | "historial",
  ) {
    navigate(`/sales/${clientId}/${screen}`, {
      state: {
        clientId,
        deliveryDay: dayActive,
        dateDelivery: dateToday,
        integrated,
        search,
        modeClientsSpecial,
        fondo: {
          pathname: location.pathname,
          search: location.search,
          hash: location.hash,
        },
      } satisfies StatusNavegacion,
    });
  }

  return (
    <Container className={integrated ? "px-0" : "ventas-page py-3"}>
      {!integrated && (
        <div className="ventas-encabezado mb-3">
          <h1 className="h3 mb-1">Ventas y visitas</h1>
          <p className="text-muted mb-0">
            Registrá las compras, los pagos y las deudas de tus clientes.
          </p>
        </div>
      )}

      {integrated && (
        <Alert variant="info" className="py-2 mb-2 small">
          Reparto del día <strong>{dayActive}</strong>, fecha{" "}
          <strong>{dateToday}</strong>.
        </Alert>
      )}

      {message && (
        <Alert
          variant="info"
          dismissible
          onClose={() => setMessage("")}
          className="py-2"
        >
          {message}
        </Alert>
      )}

      {errorClients && (
        <Alert
          variant="warning"
          dismissible
          onClose={() => setErrorClients("")}
          className="py-2"
        >
          {errorClients}
        </Alert>
      )}

      {paymentsOutdated && (
        <Alert variant="warning" className="py-2">
          No se pudieron cargar los pagos del servidor. Los saldos se calculan
          sólo con los datos de este dispositivo y pueden estar desactualizados.
        </Alert>
      )}

      {errorVisits && (
        <Alert
          variant="warning"
          dismissible
          onClose={() => setErrorVisits("")}
          className="py-2"
        >
          {errorVisits}
        </Alert>
      )}

      {(loadingClients || loadingVisits) && (
        <Alert variant="light" className="py-2">
          {loadingClients ? "Cargando clientes..." : "Cargando visitas..."}
        </Alert>
      )}

      {!integrated && (
        <Card className="ventas-panel mb-3">
          <Card.Body>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h5 className="mb-0">Salida del reparto</h5>
              <Button
                variant="outline-primary"
                size="sm"
                onClick={updateOutgoing}
              >
                Actualizar productos
              </Button>
            </div>

            {!hasDelivery ? (
              <Alert variant="warning" className="mb-0">
                Todavía no hay cantidades cargadas. Entrá a Reparto y registrá
                la salida.
              </Alert>
            ) : (
              <div className="tarjetas-grilla">
                {productsAvailable.map((product) => (
                  <div
                    key={product.productId}
                    className="tarjeta-cant activa"
                  >
                    <ImageProduct
                      name={product.name}
                      productId={product.productId}
                    />
                    <strong className="tarjeta-cant-titulo">
                      {product.name}
                    </strong>
                    <span className="tarjeta-cant-numero">
                      {product.outgoing}
                    </span>
                    <small className="tarjeta-cant-sub">unidades</small>
                  </div>
                ))}
              </div>
            )}
          </Card.Body>
        </Card>
      )}

      {!integrated && (
        <Card className="ventas-panel mb-3">
          <Card.Body>
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <h5 className="mb-0">Día habitual de reparto</h5>
              <CreateDay inUse={daysInUse} />
            </div>
            <div className="dias-botones">
              {DAYS.map((day) => {
                const quantityClients = clients.filter(
                  (client) => client.usualDay === day,
                ).length;

                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={daySelected === day}
                    onClick={() => {
                      setDaySelected(day);
                      setClientSelected(null);
                      setMessage("");
                    }}
                  >
                    <b>{day}</b>
                    <span>
                      {quantityClients}{" "}
                      {quantityClients === 1 ? "cliente" : "clientes"}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card.Body>
        </Card>
      )}

      <Card className="ventas-panel mb-3">
        <Card.Body>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div>
              <h4 className="h5 mb-1">Mapa del recorrido · {dayActive}</h4>
              <div className="small text-muted">
                Los números siguen el orden de la lista. El anillo dorado marca
                la próxima parada.
              </div>
            </div>

            <Button
              variant="warning"
              size="sm"
              onClick={() => void sortByProximityNow()}
            >
              Ordenar por cercanía
            </Button>
          </div>

          {stops.length === 0 ? (
            <p className="text-muted mb-0">
              No hay clientes para este día.
            </p>
          ) : (
            <>
              <MapStops stops={stops} height="bajo" />

              {stopsNoLocation > 0 && (
                <div className="mt-2">
                  <div className="small text-muted">
                    Estos clientes no aparecen en el mapa porque todavía no
                    tienen ubicación. Tocá uno para marcarla:
                  </div>

                  <div className="sin-ubicacion-lista">
                    {stops
                      .filter((stop) => stop.position === null)
                      .map((stop) => (
                        <Button
                          key={stop.id}
                          type="button"
                          size="sm"
                          variant="outline-secondary"
                          onClick={() =>
                            openLocation(stop.id, stop.name)
                          }
                        >
                          {stop.number}. {stop.name} · Marcar ubicación
                        </Button>
                      ))}
                  </div>
                </div>
              )}
            </>
          )}
        </Card.Body>
      </Card>

      <Card className="ventas-panel mb-4">
        <Card.Body>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div>
              <h4 className="h5 mb-1">
                {integrated && modeClientsSpecial
                  ? "Clientes especiales"
                  : `Clientes habituales del ${dayActive}`}
              </h4>
              <div className="small text-muted">
                Podés arrastrar las tarjetas para ordenar el recorrido. El orden
                se guarda por día.
              </div>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <Badge bg="secondary">
                {clientsFiltrados.length}{" "}
                {clientsFiltrados.length === 1 ? "cliente" : "clientes"}
              </Badge>

              {integrated && (
                <Button
                  variant={
                    modeClientsSpecial ? "outline-primary" : "primary"
                  }
                  size="sm"
                  onClick={() => {
                    setModeClientsSpecial(!modeClientsSpecial);
                    setSearch("");
                    setClientSelected(null);
                    setMessage("");
                  }}
                >
                  {modeClientsSpecial
                    ? "Ver clientes habituales"
                    : "Agregar cliente especial"}
                </Button>
              )}
            </div>
          </div>

          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">
              Buscar cliente de cualquier día
            </Form.Label>
            <Form.Control
              className="ventas-buscador"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre, dirección o teléfono"
            />
          </Form.Group>

          {!hasDelivery && (
            <Alert variant="warning">
              No hay productos cargados en la salida. Registrá primero la salida
              desde Reparto.
            </Alert>
          )}

          {clientsFiltrados.length === 0 ? (
            <Alert variant="light" className="mb-0">
              {modeClientsSpecial && integrated
                ? "No hay clientes de otros días para mostrar. Probá buscar por nombre, dirección o teléfono."
                : "No hay clientes para mostrar. Probá otro nombre o revisá el día habitual en Clientes."}
            </Alert>
          ) : (
            <div className="ventas-lista-clientes">
              {clientsSorted.map((client, index) => {
                const visitsKey = visits.filter(
                  (item) =>
                    String(item.clientId) === client.id &&
                    item.date === dateToday &&
                    item.deliverySignature === deliverySignature,
                );

                // Puede haber más de una visita en el mismo reparto
                // (corrección de una pendiente o una compra adicional).
                const visit =
                  visitsKey.find((item) => item.status === "compro") ??
                  visitsKey[0];

                const debt = balanceClient(client.id);
                const isOpen = clientSelected === client.id;

                // Mismo número y color que el pin del mapa.
                const stop = stopById.get(String(client.id));
                const numberStop = stop?.number ?? index + 1;
                const statusStop = stop?.status ?? "pendiente";
                const textStatusStop = {
                  pendiente: "todavía no pasó",
                  repasar: "volver a pasar",
                  entregado: "entregado",
                  "no-compra": "hoy no compra",
                }[statusStop];

                return (
                  <div
                    key={client.id}
                    data-cliente-id={client.id}
                    draggable
                    onDragStart={(event) => {
                      startDrag(client.id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData(
                        "text/plain",
                        String(client.id),
                      );
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      const idDragged =
                        clientDragged ??
                        event.dataTransfer.getData("text/plain");

                      if (idDragged) {
                        moveClient(idDragged, client.id);
                      }

                      setClientDragged(null);
                    }}
                    onDragEnd={() => setClientDragged(null)}
                    onTouchStart={() => startDrag(client.id)}
                    onTouchEnd={finishDrag}
                    className={`ventas-cliente-card parada-${statusStop} ${clientDragged === client.id ? "opacity-50" : ""}`}
                  >
                    <button
                      type="button"
                      className="ventas-cliente-cabecera"
                      aria-expanded={isOpen}
                      onClick={() => selectClient(client)}
                    >
                      <div className="ventas-cliente-info">
                        <div className="ventas-cliente-titulo">
                          <span
                            className="text-muted"
                            title="Arrastrar para ordenar"
                            aria-hidden="true"
                          >
                            ⠿
                          </span>
                          <span
                            className={`pin-parada pin-${statusStop}${stop?.next ? " pin-siguiente" : ""}`}
                            role="img"
                            aria-label={`Parada ${numberStop}: ${stop?.next ? "próxima parada" : textStatusStop}`}
                          >
                            {numberStop}
                          </span>
                          <strong>{client.name}</strong>
                        </div>

                        <div className="ventas-cliente-etiquetas">
                          {visit && (
                            <Badge
                              bg={
                                getVisitType(visit, client) === "Especial"
                                  ? "warning"
                                  : "primary"
                              }
                              text={
                                getVisitType(visit, client) === "Especial"
                                  ? "dark"
                                  : undefined
                              }
                            >
                              {getVisitType(visit, client).toUpperCase()}
                            </Badge>
                          )}

                          {debt > 0 ? (
                            <Badge bg="danger">
                              DEBE {formatPrice(debt)}
                            </Badge>
                          ) : (
                            <Badge bg="success">SIN DEUDA</Badge>
                          )}
                        </div>

                        <div className="ventas-cliente-direccion">
                          {client.address}
                        </div>
                        <div className="ventas-cliente-meta">
                          <span>Habitual: {client.usualDay}</span>
                          {client.phone && (
                            <span>Tel. {client.phone}</span>
                          )}
                        </div>
                      </div>

                      <div className="ventas-cliente-estado">
                        {visit && (
                          <Badge
                            bg={
                              visit.status === "compro"
                                ? "success"
                                : visit.status === "repasar"
                                  ? "warning"
                                  : "secondary"
                            }
                            text={
                              visit.status === "repasar" ? "dark" : undefined
                            }
                          >
                            {nameStatus(visit.status)}
                            {visitsKey.length > 1
                              ? ` ×${visitsKey.length}`
                              : ""}
                          </Badge>
                        )}
                        <span className="ventas-flecha" aria-hidden="true">
                          ›
                        </span>
                      </div>
                    </button>

                  </div>
                );
              })}
            </div>
          )}

          {integrated && (
            <div className="d-grid mt-4">
              <Button
                variant="warning"
                size="lg"
                onClick={() => {
                  // Sólo se pregunta si queda algún cliente por repasar.
                  if (clientsToReview.length > 0) {
                    setConfirmingFinish(true);
                  } else {
                    onFinishVisits?.();
                  }
                }}
              >
                Terminar visitas y pasar a llegada
              </Button>
            </div>
          )}
        </Card.Body>
      </Card>
      <Modal
        show={confirmingFinish}
        onHide={() => setConfirmingFinish(false)}
        animation={false}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">¿Terminar las visitas?</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <p className="mb-2">
            {clientsToReview.length === 1
              ? "Te queda 1 cliente por repasar:"
              : `Te quedan ${clientsToReview.length} clientes por repasar:`}
          </p>
          <ul className="mb-2">
            {clientsToReview.map((stop) => (
              <li key={stop.id}>
                <strong>{stop.name}</strong>
              </li>
            ))}
          </ul>
          <p className="mb-0">¿Estás seguro de terminar las visitas?</p>
        </Modal.Body>

        <Modal.Footer>
          <Button
            variant="outline-secondary"
            onClick={() => setConfirmingFinish(false)}
          >
            Seguir visitando
          </Button>
          <Button
            variant="warning"
            onClick={() => {
              setConfirmingFinish(false);
              onFinishVisits?.();
            }}
          >
            Sí, terminar
          </Button>
        </Modal.Footer>
      </Modal>
      {clientCurrent &&
        (() => {
          const visit =
            visits.find(
              (item) =>
                String(item.clientId) === clientCurrent.id &&
                item.date === dateToday &&
                item.deliverySignature === deliverySignature &&
                item.status === "compro",
            ) ??
            visits.find(
              (item) =>
                String(item.clientId) === clientCurrent.id &&
                item.date === dateToday &&
                item.deliverySignature === deliverySignature,
            );
          const debt = balanceClient(clientCurrent.id);
          const isSpecial =
            integrated && clientCurrent.usualDay !== dayActive;

          return (
            <Modal
              show
              onHide={() => setClientSelected(null)}
              animation={false}
              centered
              dialogClassName="ventas-modal-cliente"
            >
              <Modal.Header closeButton />
              <Modal.Body className="p-0">
                <div className="ventas-cliente-detalle">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
                    <div>
                      <h5 className="mb-1">{clientCurrent.name}</h5>
                      <div className="small text-muted">
                        {clientCurrent.address}
                      </div>
                      {clientCurrent.phone && (
                        <div className="small text-muted">
                          Tel. {clientCurrent.phone}
                        </div>
                      )}
                      {isSpecial && (
                        <Badge bg="warning" text="dark" className="mt-2">
                          ESPECIAL · Habitual: {clientCurrent.usualDay}
                        </Badge>
                      )}
                    </div>
                    <Badge bg="primary">
                      Habitual: {clientCurrent.usualDay}
                    </Badge>
                  </div>

                  {photos[clientCurrent.id] && (
                    <img
                      className="cliente-foto mb-3"
                      src={photos[clientCurrent.id]}
                      alt={`Casa de ${clientCurrent.name}`}
                    />
                  )}

                  <Card className="mb-3 border-0 bg-body-secondary">
                    <Card.Body className="py-3">
                      <div className="small text-muted">
                        Deuda pendiente
                      </div>
                      <h3
                        className={`mb-1 ${debt > 0 ? "text-danger" : "text-success"}`}
                      >
                        {formatPrice(debt)}
                      </h3>
                      {debt === 0 && (
                        <div className="small text-success">
                          Este cliente no tiene deuda pendiente.
                        </div>
                      )}
                    </Card.Body>
                  </Card>

                  <div className="acciones-tiles">
                    <button
                      type="button"
                      className="accion-tile principal"
                      onClick={() =>
                        openScreenClient(clientCurrent.id, "registrar")
                      }
                    >
                      <Icon name="ventas" />
                      Registrar venta
                    </button>
                    <button
                      type="button"
                      className="accion-tile"
                      onClick={() =>
                        openScreenClient(clientCurrent.id, "deuda")
                      }
                    >
                      <Icon name="dinero" />
                      Cobrar deuda
                    </button>
                    <button
                      type="button"
                      className="accion-tile"
                      onClick={() =>
                        openScreenClient(clientCurrent.id, "envases")
                      }
                    >
                      <Icon name="envase" />
                      Consultar envases
                    </button>
                    <button
                      type="button"
                      className="accion-tile"
                      onClick={() =>
                        openScreenClient(clientCurrent.id, "historial")
                      }
                    >
                      <Icon name="historial" />
                      Historial
                    </button>
                    {integrated && isSpecial && hasDelivery && (
                      <button
                        type="button"
                        className="accion-tile"
                        disabled={
                          special.includes(clientCurrent.id) &&
                          Boolean(visit)
                        }
                        onClick={() =>
                          alternarSpecial(
                            clientCurrent.id,
                            !special.includes(clientCurrent.id),
                          )
                        }
                      >
                        <Icon name="mapa" />
                        {special.includes(clientCurrent.id)
                          ? "Quitar del recorrido"
                          : "Agregar al recorrido"}
                      </button>
                    )}
                  </div>
                </div>
              </Modal.Body>
            </Modal>
          );
        })()}
      <Modal
        show={clientUbicando !== null}
        onHide={() => setClientUbicando(null)}
        animation={false}
        centered
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">
            Ubicación de {clientUbicando?.name}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <SelectorLocation
            value={locationNew}
            onChange={setLocationNew}
            key={clientUbicando?.id ?? "ninguno"}
            disabled={savingLocation}
          />
        </Modal.Body>

        <Modal.Footer>
          <Button
            variant="outline-secondary"
            onClick={() => setClientUbicando(null)}
            disabled={savingLocation}
          >
            Cancelar
          </Button>
          <Button
            variant="warning"
            onClick={() => void saveLocation()}
            disabled={!locationNew || savingLocation}
          >
            {savingLocation ? "Guardando..." : "Guardar ubicación"}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
}

export default Sales;
