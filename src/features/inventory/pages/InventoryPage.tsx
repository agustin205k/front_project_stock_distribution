
import { useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Form,
  ListGroup,
  Modal,
  Row,
} from "react-bootstrap";
import ReceiptActions from "../components/ReceiptActions";
import type { Receipt } from "../utils/receiptsPdf";
import { receiptLabel } from "../../../shared/utils/statement";
import MapHistory from "../../delivery/components/HistoryMap";
import CreateDay from "../../clients/components/CreateDay";
import type { DayWeek } from "../../../shared/utils/days";
import { useDays } from "../../../shared/hooks/useDays";
import { signatureOfClosing } from "../../delivery/utils/deliverySync";
import ImageProduct from "../../../shared/components/ProductImage";
import {
  API_URL,
  fetchAuth,
  getAllMovements,
  getAllSales,
  getClients,
  getClosingsDelivery,
  type DeliveryClosingApi,
} from "../../../shared/api/api";
import { amountOfProduct, chargedUnitPrice } from "../../../shared/utils/visitAmount";
import {
  loadProducts as loadItemsDelivery,
  adaptSaleAVisit,
  combineVisits,
  loadAccounts,
  loadVisits,
  mergeMovements,
  type AccountMovement,
  type PaymentMethod,
  type Visit,
  type VisitStatus,
} from "../../sales/utils/salesStorage";

type Day = DayWeek;

type Client = {
  id: string | number;
  name: string;
  phone?: string;
  address?: string;
};

type ItemHistoryDelivery = {
  productId: number;
  name: string;
  price: number;
  outgoing: number;
  returnedFull: number;
  returnedEmpty: number;
  sold?: number;
  registeredSold?: number;
  soldByReturn?: number;
  difference?: number;
  amount?: number;
};

type PaymentMethodTotals = {
  efectivo: number;
  transferencia: number;
  fiado: number;
  noMethod: number;
  collectedToday: number;
  toCollect: number;
  grandTotal: number;
  // Deudas de otros días cobradas durante el reparto (ya en collectedToday).
  debtCollected?: number;
};

type RecordHistoryDelivery = {
  id: string;
  date: string;
  day: Day;
  employee?: string;
  items: ItemHistoryDelivery[];
  saleTotal: number;
  // Cierres viejos (anteriores a este campo) no lo tienen: se recalcula.
  paymentMethodTotals?: PaymentMethodTotals;
  hasDifferences: boolean;
  differenceReason?: string;
  differenceDetail?: string;
};

// Un reparto en el historial: sus visitas y, si existe, su cierre. Dos
// repartos del mismo día son dos grupos distintos.
type GroupDelivery = {
  key: string;
  date: string;
  visits: Visit[];
  delivery: RecordHistoryDelivery | null;
  // Número del reparto dentro de su fecha (1 = el primero) y cuántos hubo.
  number: number;
  deliveriesOfDate: number;
};


const CLIENTS_KEY = "agua-y-soda-clientes";
const DELIVERIES_KEY = "agua-y-soda-repartos";

function loadData<T>(key: string): T[] {
  try {
    const data = localStorage.getItem(key);

    if (!data) return [];

    const result = JSON.parse(data) as T[];

    return Array.isArray(result) ? result : [];
  } catch {
    return [];
  }
}

function formatPrice(price: number) {
  return (Number(price) || 0).toLocaleString("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatDate(date: string) {
  const parts = date.split("-");

  if (parts.length !== 3) return date;

  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

// Respaldo para cierres guardados sin totalesMedioPago: se recalcula con
// las visitas de la fecha (mismo criterio que ya usa Inventario para
// totalFecha). Cada venta cuenta una sola vez.
function totalesFromVisits(visits: Visit[]): PaymentMethodTotals {
  let cash = 0;
  let transfer = 0;
  let credit = 0;
  let noMethod = 0;
  let initialPaymentCredit = 0;

  for (const visit of visits) {
    if (visit.status !== "compro") continue;

    const total = Math.max(0, Number(visit.total) || 0);

    if (visit.paymentMethod === "efectivo") {
      cash += total;
    } else if (visit.paymentMethod === "transferencia") {
      transfer += total;
    } else if (visit.paymentMethod === "fiado") {
      credit += total;
      initialPaymentCredit += Math.min(
        Math.max(0, Number(visit.initialPayment) || 0),
        total,
      );
    } else {
      noMethod += total;
    }
  }

  return {
    efectivo: cash,
    transferencia: transfer,
    fiado: credit,
    noMethod,
    collectedToday: cash + transfer + initialPaymentCredit,
    toCollect: Math.max(0, credit - initialPaymentCredit),
    grandTotal: cash + transfer + credit + noMethod,
  };
}

// Totales de un cierre guardado. Si el registro no tiene el campo
// (cierres viejos), se recalcula con las visitas que coinciden con la
// firma guardada en sus items; si ninguna coincide, con todas las de la
// fecha (mismo criterio que ya usa Inventario para totalFecha).
function totalesOfClosing(
  delivery: RecordHistoryDelivery,
  visitsOfDate: Visit[],
): PaymentMethodTotals {
  if (delivery.paymentMethodTotals) return delivery.paymentMethodTotals;

  const signature = (delivery.items ?? [])
    .map((item) => `${String(item.productId)}:${item.outgoing}`)
    .sort()
    .join("|");

  const bySignature = signature
    ? visitsOfDate.filter((visit) => visit.deliverySignature === signature)
    : [];

  return totalesFromVisits(bySignature.length > 0 ? bySignature : visitsOfDate);
}

function namesLocals(): Record<string, string> {
  const names: Record<string, string> = {};

  for (const item of loadItemsDelivery()) {
    const key = String(item.productId);

    if (key && item.name) names[key] = item.name;
  }

  for (const delivery of loadData<RecordHistoryDelivery>(DELIVERIES_KEY)) {
    for (const item of delivery.items ?? []) {
      const key = String(item.productId);

      if (key && item.name && !names[key]) names[key] = item.name;
    }
  }

  return names;
}

// Precios de lista de los productos (para reconocer los precios especiales).
function pricesLocals(): Record<string, number> {
  const prices: Record<string, number> = {};

  for (const item of loadItemsDelivery()) {
    const key = String(item.productId);

    if (key && Number.isFinite(item.price)) prices[key] = item.price;
  }

  return prices;
}

// Cierres de reparto: MongoDB es la fuente principal; los del
// localStorage quedan como respaldo (cierres anteriores a esta versión o
// pendientes de subir). Si un id está en ambos, gana el del servidor.
function combineClosings(
  locals: RecordHistoryDelivery[],
  server: RecordHistoryDelivery[],
): RecordHistoryDelivery[] {
  const ids = new Set(server.map((closing) => String(closing.id)));

  return [
    ...server,
    ...locals.filter((closing) => !ids.has(String(closing.id))),
  ];
}

function Inventory() {
  const [daySelected, setDaySelected] = useState<Day>("Martes");
  const [clientOpen, setClientOpen] = useState<string | null>(null);
  const [dateOpen, setDateOpen] = useState<string | null>(null);

  const [dateSearch, setDateSearch] = useState("");
  const [dateBuscada, setDateBuscada] = useState("");

  const [visits, setVisits] = useState<Visit[]>(loadVisits);
  const [noticeVisits, setNoticeVisits] = useState("");

  const [clients, setClients] = useState<Client[]>(() =>
    loadData<Client>(CLIENTS_KEY),
  );

  // Las ventas y los nombres salen del servidor: lo guardado en este
  // dispositivo puede no tener lo que se cargó desde otro.
  useEffect(() => {
    let live = true;

    getAllSales()
      .then((sales) => {
        if (live) {
          setVisits(combineVisits(loadVisits(), sales.map(adaptSaleAVisit)));
        }
      })
      .catch(() => {
        if (live) {
          setNoticeVisits(
            "No se pudieron cargar las ventas del servidor: se muestran sólo las guardadas en este dispositivo.",
          );
        }
      });

    getClients()
      .then((list) => {
        if (!live) return;

        // Se agregan a los locales, que conservan los clientes eliminados.
        setClients((current) => [
          ...list.map(({ _id, name, phone, address }) => ({
            id: _id,
            name,
            phone,
            address,
          })),
          ...current,
        ]);
      })
      .catch(() => {
        // Sin conexión: se usan los nombres guardados en este dispositivo.
      });

    return () => {
      live = false;
    };
  }, []);

  const [namesProducts, setNamesProducts] = useState<
    Record<string, string>
  >(() => namesLocals());

  // Cuentas de los clientes: de acá salen las deudas cobradas cada día.
  const [accounts, setAccounts] = useState<AccountMovement[]>(loadAccounts);

  useEffect(() => {
    let live = true;

    getAllMovements()
      .then((api) => {
        if (live) setAccounts(mergeMovements(api, loadAccounts()));
      })
      .catch(() => {
        // Sin conexión: se usan los pagos guardados en este dispositivo.
      });

    return () => {
      live = false;
    };
  }, []);

  const [pricesProducts, setPricesProducts] = useState<
    Record<string, number>
  >(() => pricesLocals());

  const [historyLocal] = useState<RecordHistoryDelivery[]>(() =>
    loadData<RecordHistoryDelivery>(DELIVERIES_KEY),
  );

  const [closingsServer, setClosingsServer] = useState<
    RecordHistoryDelivery[]
  >([]);

  const [noticeClosings, setNoticeClosings] = useState("");

  const historyDeliveries = combineClosings(historyLocal, closingsServer);

  // Días de reparto: los de siempre, los creados y los que ya tienen
  // repartos o ventas (para no perder de vista un día con historial).
  const daysInUse: string[] = [
    ...historyDeliveries.map((delivery) => delivery.day),
    ...visits.map((visit) => visit.dayVisit),
    daySelected,
  ];
  const { days: DAYS } = useDays(daysInUse);

  useEffect(() => {
    let live = true;

    getClosingsDelivery()
      .then((closings: DeliveryClosingApi[]) => {
        if (!live) return;

        setClosingsServer(closings as unknown as RecordHistoryDelivery[]);
        setNoticeClosings("");
      })
      .catch(() => {
        if (!live) return;

        setNoticeClosings(
          "No se pudieron cargar los cierres del servidor: se muestran sólo los guardados en este dispositivo.",
        );
      });

    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;

    async function completeNames() {
      try {
        const response = await fetchAuth(`${API_URL}/products`);

        if (!response.ok) return;

        const data = (await response.json()) as Array<{
          _id: string;
          name: string;
          price?: number;
        }>;

        if (!live) return;

        setPricesProducts((current) => {
          const next = { ...current };

          for (const product of data) {
            if (typeof product.price === "number") {
              next[String(product._id)] = product.price;
            }
          }

          return next;
        });

        setNamesProducts((current) => {
          const next = { ...current };

          for (const product of data) {
            const key = String(product._id);

            if (key && product.name) next[key] = product.name;
          }

          return next;
        });
      } catch {
        // Si la API no responde, se conservan los nombres locales.
      }
    }

    void completeNames();

    return () => {
      live = false;
    };
  }, []);

  // Una venta pertenece al día elegido si se guardó con ese día O si es de
  // un reparto de ese día (misma fecha y firma que su cierre). Así no se
  // pierden las ventas a clientes especiales guardadas con su propio día.
  // Una firma que comparten varios cierres no se usa: no se sabría de
  // cuál es.
  const deliveriesByKey = new Map<string, { day: string; quantity: number }>();

  for (const delivery of historyDeliveries) {
    const signature = signatureOfClosing(delivery.id, delivery.items ?? []);

    if (!signature) continue;

    const key = `${delivery.date}|${signature}`;
    const prior = deliveriesByKey.get(key);

    deliveriesByKey.set(key, {
      day: delivery.day,
      quantity: (prior?.quantity ?? 0) + 1,
    });
  }

  const visitsOfDay = visits
    .filter((visit) => {
      const ofDelivery = deliveriesByKey.get(
        `${visit.date}|${visit.deliverySignature}`,
      );
      const matchesDay =
        visit.dayVisit === daySelected ||
        (ofDelivery?.quantity === 1 && ofDelivery.day === daySelected);
      const matchesDate = !dateBuscada || visit.date === dateBuscada;

      return matchesDay && matchesDate;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  // Un grupo por reparto: sus visitas se agrupan por fecha y firma; cada
  // cierre se une al grupo de su misma firma.
  const groupsByKey = new Map<
    string,
    { date: string; visits: Visit[]; delivery: RecordHistoryDelivery | null }
  >();

  for (const visit of visitsOfDay) {
    const key = `${visit.date}|${visit.deliverySignature}`;
    const group = groupsByKey.get(key) ?? {
      date: visit.date,
      visits: [],
      delivery: null,
    };

    group.visits.push(visit);
    groupsByKey.set(key, group);
  }

  const closingsNoGroup: RecordHistoryDelivery[] = [];

  for (const closing of historyDeliveries) {
    if (closing.day !== daySelected) continue;
    if (dateBuscada && closing.date !== dateBuscada) continue;

    const signature = signatureOfClosing(closing.id, closing.items ?? []);
    const group = signature
      ? groupsByKey.get(`${closing.date}|${signature}`)
      : undefined;

    if (group && !group.delivery) {
      group.delivery = closing;
    } else {
      closingsNoGroup.push(closing);
    }
  }

  // Cierres que no coinciden por firma (repartos viejos): se unen al único
  // grupo de esa fecha que todavía no tiene cierre; si no hay uno solo,
  // quedan como un reparto aparte.
  for (const closing of closingsNoGroup) {
    const candidates = [...groupsByKey.values()].filter(
      (group) => group.date === closing.date && !group.delivery,
    );

    if (candidates.length === 1) {
      candidates[0].delivery = closing;
    } else {
      groupsByKey.set(`${closing.date}|cierre:${closing.id}`, {
        date: closing.date,
        visits: [],
        delivery: closing,
      });
    }
  }

  // Del más nuevo al más viejo (el _id de MongoDB crece con el tiempo).
  const groupsSorted = [...groupsByKey.entries()]
    .map(([key, group]) => ({
      key,
      ...group,
      order: group.visits.reduce(
        (greater, visit) =>
          String(visit._id ?? "") > greater ? String(visit._id ?? "") : greater,
        "",
      ),
    }))
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.order.localeCompare(a.order),
    );

  const deliveriesByDate = new Map<string, number>();

  for (const group of groupsSorted) {
    deliveriesByDate.set(
      group.date,
      (deliveriesByDate.get(group.date) ?? 0) + 1,
    );
  }

  const alreadyContados = new Map<string, number>();

  const groups: GroupDelivery[] = groupsSorted.map((group) => {
    const previous = alreadyContados.get(group.date) ?? 0;
    const total = deliveriesByDate.get(group.date) ?? 1;

    alreadyContados.set(group.date, previous + 1);

    return {
      key: group.key,
      date: group.date,
      visits: group.visits,
      delivery: group.delivery,
      number: total - previous,
      deliveriesOfDate: total,
    };
  });

  const totalSales = visitsOfDay.reduce(
    (total, visit) =>
      total + (visit.status === "compro" ? Number(visit.total) || 0 : 0),
    0,
  );

  const quantityPurchases = visitsOfDay.filter(
    (visit) => visit.status === "compro",
  ).length;

  function nameClient(clientId: string | number) {
    const client = clients.find(
      (item) => String(item.id) === String(clientId),
    );

    return client?.name ?? `Cliente eliminado (${clientId})`;
  }

  function nameProduct(productId: string) {
    const key = String(productId);

    return namesProducts[key] ?? `Producto ${key}`;
  }

  // Se cobró un precio distinto al de lista (cliente con precio especial).
  function isSpecialPrice(visit: Visit, productId: string): boolean {
    const list = pricesProducts[productId];

    if (typeof list !== "number") return false;

    return (
      Math.abs(
        chargedUnitPrice(visit, productId, list) -
          list,
      ) > 0.005 &&
      amountOfProduct(visit, productId, list) > 0
    );
  }

  function textStatus(status: VisitStatus) {
    switch (status) {
      case "compro":
        return "Compró";
      case "no-compro":
        return "No compró";
      case "no-domicilio":
        return "No estaba en el domicilio";
      case "repasar":
        return "Repasar";
    }
  }

  function colorStatus(status: VisitStatus) {
    switch (status) {
      case "compro":
        return "success";
      case "no-compro":
        return "secondary";
      case "no-domicilio":
        return "warning";
      case "repasar":
        return "info";
    }
  }

  function textPaymentMethod(paymentMethod?: PaymentMethod) {
    switch (paymentMethod) {
      case "efectivo":
        return "Efectivo";
      case "transferencia":
        return "Transferencia";
      case "fiado":
        return "Fiado";
      default:
        return "No indicado";
    }
  }

  // Una boleta por cada venta de la lista, por número.
  function receiptsOf(list: Visit[]): Receipt[] {
    return list
      .filter((visit) => visit.status === "compro")
      .sort((a, b) => (a.receiptNumber ?? 0) - (b.receiptNumber ?? 0))
      .map((visit) => {
        const client = clients.find(
          (item) => String(item.id) === String(visit.clientId),
        );
        const total = Number(visit.total) || 0;

        return {
          number: receiptLabel(visit.receiptNumber),
          date: formatDate(visit.date),
          client: nameClient(visit.clientId),
          phone: client?.phone,
          address: client?.address,
          items: Object.entries(visit.quantities ?? {})
            .filter(([, quantity]) => Number(quantity) > 0)
            .map(([productId, quantity]) => {
              const price = pricesProducts[productId] ?? 0;

              return {
                name: nameProduct(productId),
                quantity: Number(quantity),
                unitPrice: chargedUnitPrice(visit, productId, price),
                subtotal: amountOfProduct(visit, productId, price),
              };
            }),
          total,
          paymentMethod: textPaymentMethod(visit.paymentMethod),
          paid:
            visit.paymentMethod === "fiado"
              ? Math.min(Number(visit.initialPayment) || 0, total)
              : total,
        };
      });
  }

  function alternarClient(key: string) {
    setClientOpen((current) => (current === key ? null : key));
  }

  function searchByDate() {
    setDateBuscada(dateSearch);
    setClientOpen(null);
    setDateOpen(null);
  }

  function clearSearch() {
    setDateSearch("");
    setDateBuscada("");
    setClientOpen(null);
    setDateOpen(null);
  }


  function registeredSold(item: ItemHistoryDelivery) {
    return Number(item.registeredSold ?? item.sold ?? 0);
  }

  function soldByReturn(item: ItemHistoryDelivery) {
    return Number(
      item.soldByReturn ?? item.outgoing - item.returnedFull,
    );
  }

  function differenceProduct(item: ItemHistoryDelivery) {
    return Number(
      item.difference ??
        soldByReturn(item) - registeredSold(item),
    );
  }

  function textDifference(item: ItemHistoryDelivery) {
    const difference = differenceProduct(item);

    if (difference === 0) return "Coincide";

    if (difference > 0) {
      return `Faltan registrar ${difference} venta(s)`;
    }

    return `La vuelta indica ${Math.abs(difference)} unidad(es) menos vendidas`;
  }

  function amountProduct(item: ItemHistoryDelivery) {
    return Number(
      item.amount ?? registeredSold(item) * Number(item.price || 0),
    );
  }

  return (
    <Container className="py-4">
      <h2 className="mb-2">Historial de ventas</h2>

      {noticeClosings && (
        <Alert variant="warning" className="mb-3">
          {noticeClosings}
        </Alert>
      )}

      {noticeVisits && (
        <Alert variant="warning" className="mb-3">
          {noticeVisits}
        </Alert>
      )}

      <p className="text-muted mb-4">
        Consultá las visitas, ventas y cierres de reparto guardados, separados
        por día de reparto y por fecha en que se realizaron.
      </p>

      <Card className="shadow-sm mb-4">
        <Card.Body>
          <Card.Title className="mb-3">Buscar por fecha</Card.Title>

          <Form
            onSubmit={(event) => {
              event.preventDefault();
              searchByDate();
            }}
          >
            <Row className="g-2 align-items-end">
              <Col xs={12} md={6}>
                <Form.Label>Fecha de la venta o visita</Form.Label>
                <Form.Control
                  type="date"
                  value={dateSearch}
                  onChange={(event) => setDateSearch(event.target.value)}
                />
              </Col>

              <Col xs={6} md={3}>
                <Button type="submit" className="w-100">
                  Buscar
                </Button>
              </Col>

              <Col xs={6} md={3}>
                <Button
                  type="button"
                  variant="outline-secondary"
                  className="w-100"
                  onClick={clearSearch}
                  disabled={!dateSearch && !dateBuscada}
                >
                  Limpiar
                </Button>
              </Col>
            </Row>
          </Form>

          {dateBuscada && (
            <div className="mt-3 text-muted">
              Mostrando resultados del {formatDate(dateBuscada)} para el
              reparto del día {daySelected.toLowerCase()}.
            </div>
          )}
        </Card.Body>
      </Card>

      <Card className="shadow-sm mb-4">
        <Card.Body>
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <Card.Title className="mb-0">Seleccioná el día de reparto</Card.Title>
            <CreateDay inUse={daysInUse} />
          </div>

          <div className="dias-botones">
            {DAYS.map((day) => (
              <button
                key={day}
                type="button"
                aria-pressed={daySelected === day}
                onClick={() => {
                  setDaySelected(day);
                  setClientOpen(null);
                  setDateOpen(null);
                }}
              >
                <b>{day}</b>
              </button>
            ))}
          </div>
        </Card.Body>
      </Card>

      <h4 className="mb-3">Reparto del {daySelected.toLowerCase()}</h4>

      <dl className="cifras mb-4">
        <div>
          <dt>Ventas registradas</dt>
          <dd>{formatPrice(totalSales)}</dd>
        </div>
        <div>
          <dt>Clientes que compraron</dt>
          <dd>{quantityPurchases}</dd>
        </div>
        <div>
          <dt>Visitas registradas</dt>
          <dd>{visitsOfDay.length}</dd>
        </div>
      </dl>

      {groups.length === 0 ? (
        <Card className="shadow-sm">
          <Card.Body className="text-center py-5">
            <h5>
              {dateBuscada
                ? "No se encontraron ventas ni cierres de reparto para esa fecha"
                : "No hay historial registrado"}
            </h5>
            <p className="text-muted mb-0">
              {dateBuscada
                ? `No hay información del reparto de ${daySelected} con fecha ${formatDate(dateBuscada)}. Podés probar otro día o limpiar la búsqueda.`
                : `Todavía no hay historial guardado para el día ${daySelected}.`}
            </p>
          </Card.Body>
        </Card>
      ) : (
        <div className="historial-grilla">
        {groups.map((group) => {
          const date = group.date;
          const keyGroup = group.key;
          const visitsOfDate = group.visits;

          const deliverySaved = group.delivery ?? undefined;

          // Deudas de otros días que se cobraron ese día (aunque el cliente
          // sea de otro día, el cobro cuenta el día en que se hizo).
          const debtPayments = accounts.filter(
            (movement) => movement.type === "pago" && movement.date === date,
          );
          const debtOfDate = debtPayments.reduce(
            (total, movement) => total + (Number(movement.amount) || 0),
            0,
          );

          const totalesBase = deliverySaved
            ? totalesOfClosing(deliverySaved, visitsOfDate)
            : null;

          // Los cierres guardados antes de registrar las deudas cobradas no
          // las traen: se suman desde las cuentas para que no se pierdan.
          const totalesDelivery: PaymentMethodTotals | null = totalesBase
            ? totalesBase.debtCollected === undefined
              ? {
                  ...totalesBase,
                  debtCollected: debtOfDate,
                  collectedToday: totalesBase.collectedToday + debtOfDate,
                }
              : totalesBase
            : null;

          const totalDate = visitsOfDate.reduce(
            (total, visit) =>
              total +
              (visit.status === "compro" ? Number(visit.total) || 0 : 0),
            0,
          );

          const clientsOfDate = [
            ...new Set(visitsOfDate.map((visit) => visit.clientId)),
          ];

          return (
            <Card key={keyGroup} className="shadow-sm historial-tarjeta">
              <Button
                variant="light"
                className="w-100 h-100 text-start rounded-0 p-3"
                onClick={() => {
                  setDateOpen((current) =>
                    current === keyGroup ? null : keyGroup,
                  );
                  setClientOpen(null);
                }}
                aria-expanded={dateOpen === keyGroup}
              >
                <strong className="d-block">
                  {formatDate(date)}
                </strong>
                {group.deliveriesOfDate > 1 && (
                  <div className="text-muted small">
                    Reparto {group.number} de {group.deliveriesOfDate} de ese día
                  </div>
                )}
                <div className="text-muted small">
                  {visitsOfDate.length} visita(s)
                  {deliverySaved ? " · Cierre guardado" : ""}
                </div>
                <div className="d-flex justify-content-between align-items-end gap-2 mt-2">
                  <div>
                    <div className="text-muted small">Total vendido</div>
                    <strong>
                      {formatPrice(deliverySaved?.saleTotal ?? totalDate)}
                    </strong>
                  </div>
                  <span className="text-primary small">Ver detalle ›</span>
                </div>
              </Button>

              <Modal
                show={dateOpen === keyGroup}
                onHide={() => {
                  setDateOpen(null);
                  setClientOpen(null);
                }}
                animation={false}
                centered
                scrollable
                size="lg"
              >
                <Modal.Header closeButton>
                  <Modal.Title className="h5">
                    Fecha realizada: {formatDate(date)}
                    {group.deliveriesOfDate > 1
                      ? ` · Reparto ${group.number} de ${group.deliveriesOfDate}`
                      : ""}
                  </Modal.Title>
                </Modal.Header>

                <Modal.Body className="p-0">
                  <ReceiptActions
                    className="card-body border-bottom"
                    title="Boletas del día"
                    receipts={receiptsOf(visitsOfDate)}
                  />

                  <Card.Body className="border-bottom">
                    <MapHistory
                      key={keyGroup}
                      delivery={
                        deliverySaved
                          ? {
                              id: deliverySaved.id,
                              items: deliverySaved.items,
                            }
                          : null
                      }
                      day={deliverySaved?.day ?? daySelected}
                      visits={visitsOfDate}
                    />
                  </Card.Body>

                  {deliverySaved && (
                    <Card.Body className="border-bottom">
                      <h5 className="mb-2">Resumen general del reparto</h5>

                      <p className="text-muted small mb-3">
                        Día programado: {deliverySaved.day}
                        {deliverySaved.employee
                          ? ` · Repartidor: ${deliverySaved.employee}`
                          : ""}
                      </p>

                      <div className="resumen-tarjetas">
                        {deliverySaved.items.map((item) => {
                          const difference = differenceProduct(item);

                          return (
                            <div key={item.productId} className="resumen-item">
                              <div className="resumen-item-cabecera">
                                <ImageProduct
                                  name={item.name}
                                  productId={item.productId}
                                />

                                <strong>{item.name}</strong>

                                {difference === 0 ? (
                                  <Badge bg="success">Coincide</Badge>
                                ) : (
                                  <Badge bg="danger">
                                    {textDifference(item)}
                                  </Badge>
                                )}
                              </div>

                              <dl className="resumen-datos">
                                <div>
                                  <dt>Salieron</dt>
                                  <dd>{item.outgoing}</dd>
                                </div>
                                <div>
                                  <dt>Vendidos en Ventas</dt>
                                  <dd>{registeredSold(item)}</dd>
                                </div>
                                <div>
                                  <dt>Vendidos según vuelta</dt>
                                  <dd>{soldByReturn(item)}</dd>
                                </div>
                                <div>
                                  <dt>Llenos que volvieron</dt>
                                  <dd>{item.returnedFull}</dd>
                                </div>
                                <div>
                                  <dt>Vacíos recuperados</dt>
                                  <dd>{item.returnedEmpty}</dd>
                                </div>
                                <div>
                                  <dt>Importe registrado</dt>
                                  <dd>{formatPrice(amountProduct(item))}</dd>
                                </div>
                              </dl>
                            </div>
                          );
                        })}
                      </div>

                      <dl className="cifras mb-3">
                        <div>
                          <dt>Total registrado</dt>
                          <dd>{formatPrice(deliverySaved.saleTotal)}</dd>
                        </div>
                      </dl>

                      {totalesDelivery && (
                        <div className="border rounded p-3 mb-3">
                          <h6 className="mb-3">Importes por medio de pago</h6>

                          <div className="d-flex flex-column gap-2">
                            <div className="d-flex justify-content-between">
                              <span>Total en efectivo</span>
                              <strong>
                                {formatPrice(totalesDelivery.efectivo)}
                              </strong>
                            </div>

                            <div className="d-flex justify-content-between">
                              <span>Total por transferencia</span>
                              <strong>
                                {formatPrice(totalesDelivery.transferencia)}
                              </strong>
                            </div>

                            <div className="d-flex justify-content-between">
                              <span>Total fiado (vendido)</span>
                              <strong>
                                {formatPrice(totalesDelivery.fiado)}
                              </strong>
                            </div>

                            {totalesDelivery.noMethod > 0 && (
                              <div className="d-flex justify-content-between text-warning">
                                <span>
                                  Ventas sin medio de pago indicado (no
                                  incluidas arriba)
                                </span>
                                <strong>
                                  {formatPrice(totalesDelivery.noMethod)}
                                </strong>
                              </div>
                            )}

                            <hr className="my-2" />

                            <div className="d-flex justify-content-between">
                              <span className="fw-bold">
                                TOTAL GENERAL DE VENTAS
                              </span>
                              <strong>
                                {formatPrice(deliverySaved.saleTotal)}
                              </strong>
                            </div>

                            <hr className="my-2" />

                            {(totalesDelivery.debtCollected ?? 0) > 0 && (
                              <div className="d-flex justify-content-between">
                                <span>Deudas de otros días cobradas</span>
                                <strong>
                                  {formatPrice(
                                    totalesDelivery.debtCollected ?? 0,
                                  )}
                                </strong>
                              </div>
                            )}

                            <div className="d-flex justify-content-between">
                              <span>
                                Cobrado hoy (incluye pagos iniciales de fiado y
                                deudas cobradas)
                              </span>
                              <strong>
                                {formatPrice(totalesDelivery.collectedToday)}
                              </strong>
                            </div>

                            <div className="d-flex justify-content-between">
                              <span>A cobrar (saldo de ventas fiadas)</span>
                              <strong>
                                {formatPrice(totalesDelivery.toCollect)}
                              </strong>
                            </div>
                          </div>
                        </div>
                      )}

                      {deliverySaved.hasDifferences ? (
                        <Card className="border-danger mb-3">
                          <Card.Body>
                            <h6 className="text-danger">
                              Se registraron diferencias en el cierre
                            </h6>

                            {deliverySaved.differenceReason && (
                              <p className="mb-1">
                                <strong>Motivo:</strong>{" "}
                                {deliverySaved.differenceReason}
                              </p>
                            )}

                            {deliverySaved.differenceDetail && (
                              <p className="mb-0">
                                <strong>Explicación:</strong>{" "}
                                {deliverySaved.differenceDetail}
                              </p>
                            )}
                          </Card.Body>
                        </Card>
                      ) : (
                        <div className="mb-3">
                          <Badge bg="success">
                            Las cantidades del cierre coinciden
                          </Badge>
                        </div>
                      )}
                    </Card.Body>
                  )}

                  {!deliverySaved && (
                    <Card.Body className="border-bottom">
                      <p className="text-muted mb-0">
                        No hay un cierre de reparto guardado para esta fecha y
                        día. El resumen aparecerá acá cuando finalices y guardes
                        el reparto desde la pantalla Reparto.
                      </p>
                    </Card.Body>
                  )}

                  {debtPayments.length > 0 && (
                    <Card.Body className="border-bottom">
                      <h6 className="mb-2">Deudas cobradas este día</h6>

                      <ListGroup>
                        {debtPayments.map((movement) => (
                          <ListGroup.Item
                            key={movement.id}
                            className="d-flex justify-content-between gap-2"
                          >
                            <span>
                              {nameClient(movement.clientId)}
                              <small className="d-block text-muted">
                                Pago de deuda anterior ·{" "}
                                {movement.paymentMethod === "transferencia"
                                  ? "Transferencia"
                                  : "Efectivo"}
                              </small>
                            </span>
                            <strong>
                              {formatPrice(Number(movement.amount) || 0)}
                            </strong>
                          </ListGroup.Item>
                        ))}
                      </ListGroup>
                    </Card.Body>
                  )}

                  <div className="historial-clientes">
                    {clientsOfDate.map((clientId) => {
                      const visitsOfClient = visitsOfDate.filter(
                        (visit) => visit.clientId === clientId,
                      );

                      const keyClient = `${keyGroup}-${clientId}`;
                      const isOpen = clientOpen === keyClient;

                      const totalClient = visitsOfClient.reduce(
                        (total, visit) =>
                          total +
                          (visit.status === "compro"
                            ? Number(visit.total) || 0
                            : 0),
                        0,
                      );

                      const bought = visitsOfClient.some(
                        (visit) => visit.status === "compro",
                      );

                      return (
                        <div key={keyClient} className="historial-cliente">
                          <Button
                            variant="light"
                            className="w-100 text-start rounded-0 p-3"
                            onClick={() => alternarClient(keyClient)}
                            aria-expanded={isOpen}
                          >
                            <div className="d-flex justify-content-between align-items-center gap-3">
                              <div className="flex-grow-1">
                                <strong className="d-block">
                                  {nameClient(clientId)}
                                </strong>

                                <div className="d-flex flex-wrap gap-2 mt-2">
                                  {bought && (
                                    <Badge bg="success">Compró</Badge>
                                  )}

                                  {visitsOfClient.some(
                                    (visit) => visit.status === "no-compro",
                                  ) && (
                                    <Badge bg="secondary">No compró</Badge>
                                  )}

                                  {visitsOfClient.some(
                                    (visit) =>
                                      visit.status === "no-domicilio",
                                  ) && (
                                    <Badge bg="warning" text="dark">
                                      No estaba
                                    </Badge>
                                  )}

                                  {visitsOfClient.some(
                                    (visit) => visit.status === "repasar",
                                  ) && (
                                    <Badge bg="info" text="dark">
                                      Repasar
                                    </Badge>
                                  )}
                                </div>
                              </div>

                              <div className="text-end">
                                {bought && (
                                  <strong className="d-block">
                                    {formatPrice(totalClient)}
                                  </strong>
                                )}

                                <span className="text-primary">
                                  Ver detalle ›
                                </span>
                              </div>
                            </div>
                          </Button>

                          <Modal
                            show={isOpen}
                            onHide={() => setClientOpen(null)}
                            animation={false}
                            centered
                            scrollable
                          >
                            <Modal.Header closeButton>
                              <Modal.Title className="h5">
                                {nameClient(clientId)}
                              </Modal.Title>
                            </Modal.Header>

                            <Modal.Body className="bg-body-tertiary">
                              <ReceiptActions
                                className="mb-3"
                                receipts={receiptsOf(visitsOfClient)}
                                toClient
                              />
                              <div>
                              {visitsOfClient.map((visit, index) => {
                                const soldProducts = Object.entries(
                                  visit.quantities ?? {},
                                ).filter(
                                  ([, quantity]) => Number(quantity) > 0,
                                );

                                return (
                                  <Card
                                    key={`${keyClient}-${visit.deliverySignature}-${index}`}
                                    className="mb-3 shadow-sm"
                                  >
                                    <Card.Body>
                                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                                        <div className="d-flex flex-wrap gap-2">
                                          <Badge
                                            bg={colorStatus(visit.status)}
                                          >
                                            {textStatus(visit.status)}
                                          </Badge>

                                          {visit.visitType && (
                                            <>
                                              <span className="text-muted">
                                                ·
                                              </span>

                                              <Badge
                                                bg={
                                                  visit.visitType === "Habitual"
                                                    ? "primary"
                                                    : "warning"
                                                }
                                                text={
                                                  visit.visitType === "Especial"
                                                    ? "dark"
                                                    : undefined
                                                }
                                              >
                                                Visita {visit.visitType}
                                              </Badge>
                                            </>
                                          )}
                                        </div>

                                        {visit.status === "compro" && (
                                          <h5 className="mb-0">
                                            {formatPrice(visit.total)}
                                          </h5>
                                        )}
                                      </div>

                                      {visit.status === "compro" && (
                                        <>
                                          <strong>Productos vendidos</strong>

                                          {soldProducts.length === 0 ? (
                                            <p className="text-muted small mt-2 mb-0">
                                              No hay cantidades detalladas
                                              guardadas.
                                            </p>
                                          ) : (
                                            <ListGroup className="mt-2">
                                              {soldProducts.map(
                                                ([productId, quantity]) => (
                                                  <ListGroup.Item
                                                    key={productId}
                                                    className="d-flex justify-content-between gap-2"
                                                  >
                                                    <span>
                                                      {nameProduct(
                                                        productId,
                                                      )}
                                                      {isSpecialPrice(
                                                        visit,
                                                        productId,
                                                      ) && (
                                                        <>
                                                          {" "}
                                                          <Badge
                                                            bg="info"
                                                            text="dark"
                                                          >
                                                            Precio especial
                                                          </Badge>
                                                          <small className="d-block text-muted">
                                                            Se cobró{" "}
                                                            {formatPrice(
                                                              chargedUnitPrice(
                                                                visit,
                                                                productId,
                                                                pricesProducts[
                                                                  productId
                                                                ],
                                                              ),
                                                            )}{" "}
                                                            c/u en vez de{" "}
                                                            {formatPrice(
                                                              pricesProducts[
                                                                productId
                                                              ],
                                                            )}
                                                          </small>
                                                        </>
                                                      )}
                                                    </span>
                                                    <strong>
                                                      {Number(quantity)}{" "}
                                                      unidad(es)
                                                    </strong>
                                                  </ListGroup.Item>
                                                ),
                                              )}
                                            </ListGroup>
                                          )}

                                          <div className="mt-3">
                                            <span className="text-muted">
                                              Medio de pago:{" "}
                                            </span>
                                            <strong>
                                              {textPaymentMethod(visit.paymentMethod)}
                                            </strong>
                                          </div>

                                          {visit.paymentMethod === "fiado" && (
                                            <div className="text-muted mt-1">
                                              Pago inicial:{" "}
                                              {formatPrice(
                                                visit.initialPayment ?? 0,
                                              )}
                                            </div>
                                          )}
                                        </>
                                      )}
                                    </Card.Body>
                                  </Card>
                                );
                              })}
                              </div>
                            </Modal.Body>
                          </Modal>
                        </div>
                      );
                    })}
                  </div>
                </Modal.Body>
              </Modal>
            </Card>
          );
        })}
        </div>
      )}
    </Container>
  );
}

export default Inventory;
