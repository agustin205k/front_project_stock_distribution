import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Form,
  Row,
  Table,
} from "react-bootstrap";
import Sales from "../../sales/pages/SalesPage";
import CounterSmall from "../../../shared/components/SmallCounter";
import OptionsBig from "../../../shared/components/BigOptions";
import NewOrdersNotice from "../../orders/components/NewOrdersNotice";
import ControlGps from "../components/GpsControl";
import CreateDay from "../../clients/components/CreateDay";
import type { DayWeek } from "../../../shared/utils/days";
import { useDays } from "../../../shared/hooks/useDays";
import {
  loadClients,
  loadAccounts,
  mergeMovements,
  type AccountMovement,
} from "../../sales/utils/salesStorage";
import {
  API_URL,
  fetchAuth,
  getAllMovements,
  type ReturnedContainers,
} from "../../../shared/api/api";
import { containerOf } from "../../../shared/utils/containers";
import { useAssetsProducts } from "../../../shared/utils/productImages";
import { amountOfProduct } from "../../../shared/utils/visitAmount";
import {
  uniqueKeyDelivery,
  signatureOfDelivery,
  hasClosingPendingDelivery,
  hasPendingDelivery,
  startSyncDelivery,
  markChangeDelivery,
  forgetSyncDelivery,
  registerClosingPending,
  syncDelivery,
} from "../utils/deliverySync";

type Day = DayWeek;

type Product = {
  id: string;
  name: string;
  price: number;
};

type DeliveryItem = {
  productId: string;
  name: string;
  price: number;
  outgoing: number;
  returnedFull: number;
  returnedEmpty: number;
};

type Stage =
  | "inicio"
  | "salida"
  | "visitas"
  | "llegada"
  | "reporte"
  | "finalizado";

type VisitSale = {
  clientId?: string | number;
  visitType?: string;
  date: string;
  deliverySignature: string;
  status: string;
  quantities: Record<string, number>;
  subtotals?: Record<string, number>;
  total: number;
  paymentMethod?: "efectivo" | "transferencia" | "fiado";
  initialPayment?: number;
  returnedContainers?: ReturnedContainers;
};

// Desglose por medio de pago persistido en el cierre guardado.
type PaymentMethodTotals = {
  efectivo: number;
  transferencia: number;
  fiado: number;
  noMethod: number;
  collectedToday: number;
  toCollect: number;
  grandTotal: number;
  // Deudas de otros días cobradas en este reparto (incluidas en collectedToday).
  debtCollected: number;
};

type DifferenceReason =
  | "Robo de envases o productos"
  | "Caída o pérdida durante el reparto"
  | "Rotura"
  | "Otro";

const DELIVERY_KEY = "agua-y-soda-active-reparto";
const STAGE_KEY = "agua-y-soda-reparto-stage";
const HISTORY_KEY = "agua-y-soda-repartos";
const DAY_KEY = "agua-y-soda-reparto-dia";
const DATE_KEY = "agua-y-soda-reparto-fecha";
const SALES_KEY = "agua-y-soda-ventas-visitas";

const PRODUCTS_API = `${API_URL}/products`;

async function getProductsAPI(): Promise<Product[]> {
  const response = await fetchAuth(PRODUCTS_API);

  if (response.status === 403) {
    throw new Error("SIN-PERMISO");
  }

  if (!response.ok) {
    throw new Error("ERROR-SERVIDOR");
  }

  const products = (await response.json()) as Array<{
    _id: string;
    name: string;
    price: number;
    active: boolean;
  }>;

  return products
    .filter((product) => product.active)
    .map((product) => ({
      id: String(product._id),
      name: product.name,
      price: Number(product.price) || 0,
    }));
}

function createItems(products: Product[]): DeliveryItem[] {
  return products.map((product) => ({
    productId: String(product.id),
    name: product.name,
    price: product.price,
    outgoing: 0,
    returnedFull: 0,
    returnedEmpty: 0,
  }));
}

function normalizeItem(item: DeliveryItem): DeliveryItem {
  return {
    ...item,
    productId: String(item.productId),
    outgoing: Number(item.outgoing) || 0,
    returnedFull: Number(item.returnedFull) || 0,
    returnedEmpty: Number(item.returnedEmpty) || 0,
  };
}

function getItemsSaved(): DeliveryItem[] {
  const saved = localStorage.getItem(DELIVERY_KEY);

  if (!saved) return [];

  try {
    const data = JSON.parse(saved) as
      | DeliveryItem[]
      | { items?: DeliveryItem[] };

    const items = Array.isArray(data) ? data : data.items;

    if (!items || !Array.isArray(items)) return [];

    return items.map(normalizeItem);
  } catch {
    return [];
  }
}

function getStage(): Stage {
  const saved = localStorage.getItem(STAGE_KEY);

  if (
    saved === "salida" ||
    saved === "visitas" ||
    saved === "llegada" ||
    saved === "reporte" ||
    saved === "finalizado"
  ) {
    return saved;
  }

  return "inicio";
}

function getDateLocal(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function saveItems(items: DeliveryItem[]) {
  localStorage.setItem(DELIVERY_KEY, JSON.stringify(items));
}

function getVisits(): VisitSale[] {
  try {
    const saved = localStorage.getItem(SALES_KEY);

    if (!saved) return [];

    return JSON.parse(saved) as VisitSale[];
  } catch {
    return [];
  }
}

function Delivery() {
  const assetOf = useAssetsProducts();
  const [items, setItems] = useState<DeliveryItem[]>(getItemsSaved);

  // Cuentas de los clientes: de acá salen las deudas cobradas durante el
  // reparto. Se vuelven a pedir al cambiar de etapa (por ejemplo, al llegar
  // al reporte).
  const [accounts, setAccounts] = useState<AccountMovement[]>(loadAccounts);

  const [stage, setStage] = useState<Stage>(getStage);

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
  }, [stage]);

  const [day, setDay] = useState<Day>(
    (localStorage.getItem(DAY_KEY) as Day) || "Martes",
  );
  const { days: DAYS } = useDays([day]);

  const [date, setDate] = useState(
    localStorage.getItem(DATE_KEY) || getDateLocal(),
  );

  const [message, setMessage] = useState("");

  const [differenceReason, setDifferenceReason] = useState<
    DifferenceReason | ""
  >("");

  const [differenceDetail, setDifferenceDetail] = useState("");

  // Sincronización con MongoDB (P0-1): el reparto activo y su cierre se
  // guardan en el servidor; localStorage queda como espejo y cola de
  // reintento si no hay conexión.
  const [syncPending, setSyncPending] = useState(() =>
    hasPendingDelivery(),
  );
  const [noConnection, setNoConnection] = useState(false);
  const timerSync = useRef<number | null>(null);

  const runSync = useCallback(async () => {
    const result = await syncDelivery();

    if (result.changeLocal) {
      setItems(getItemsSaved());
      setStage(getStage());
      setDay((localStorage.getItem(DAY_KEY) as Day) || "Martes");
      setDate(localStorage.getItem(DATE_KEY) || getDateLocal());
    }

    setSyncPending(result.pendiente || hasPendingDelivery());
    setNoConnection(result.noConnection);

    if (result.notice) {
      setMessage(result.notice);
    }

    return result;
  }, []);

  // Cambios frecuentes (cantidades): se agrupan antes de enviar.
  function scheduleSync() {
    markChangeDelivery();
    setSyncPending(true);

    if (timerSync.current !== null) {
      window.clearTimeout(timerSync.current);
    }

    timerSync.current = window.setTimeout(() => {
      timerSync.current = null;
      void runSync();
    }, 800);
  }

  useEffect(() => {
    // Primera sincronización al abrir la pantalla (diferida: no se llama a
    // setState de forma síncrona dentro del efecto).
    const initial = window.setTimeout(() => {
      void runSync();
    }, 0);

    const onRecoverConnection = () => {
      void runSync();
    };

    window.addEventListener("online", onRecoverConnection);

    const interval = window.setInterval(() => {
      if (hasPendingDelivery()) {
        void runSync();
      }
    }, 20000);

    return () => {
      window.clearTimeout(initial);
      window.removeEventListener("online", onRecoverConnection);
      window.clearInterval(interval);

      // Si se sale de la pantalla con un envío agrupado sin disparar, se
      // envía ahora.
      if (timerSync.current !== null) {
        window.clearTimeout(timerSync.current);
        timerSync.current = null;
        void syncDelivery();
      }
    };
  }, [runSync]);

  function changeStage(newStage: Stage) {
    localStorage.setItem(STAGE_KEY, newStage);
    setStage(newStage);

    // "inicio" y "finalizado" no se guardan como reparto activo: el cierre
    // sube por su propio camino (finalizarReparto).
    if (newStage !== "inicio" && newStage !== "finalizado") {
      markChangeDelivery();
      setSyncPending(true);

      if (timerSync.current !== null) {
        window.clearTimeout(timerSync.current);
        timerSync.current = null;
      }

      void runSync();
    }
  }

  function updateQuantity(
    productId: string,
    field: "outgoing" | "returnedFull" | "returnedEmpty",
    value: string,
  ) {
    const quantity = value === "" ? 0 : Number(value);

    if (!Number.isInteger(quantity) || quantity < 0) return;

    const newItems = items.map((item) =>
      item.productId === productId ? { ...item, [field]: quantity } : item,
    );

    setItems(newItems);
    saveItems(newItems);
    setMessage("");
    scheduleSync();
  }

  async function startDelivery() {
    if (!date) {
      setMessage("Elegí la fecha del reparto.");
      return;
    }

    let products: Product[];

    try {
      products = await getProductsAPI();
    } catch (error) {
      const code = error instanceof Error ? error.message : "";

      if (code === "SIN-PERMISO") {
        setMessage("No tenés permisos para ver los productos.");
      } else {
        setMessage(
          "No se pudieron cargar los productos. Verificá que el backend esté funcionando.",
        );
      }
      return;
    }

    if (products.length === 0) {
      setMessage("Primero tenés que cargar productos en Productos.");
      return;
    }

    const newItems = createItems(products);

    setItems(newItems);
    saveItems(newItems);

    localStorage.setItem(DAY_KEY, day);
    localStorage.setItem(DATE_KEY, date);

    setDifferenceReason("");
    setDifferenceDetail("");

    // Reparto nuevo: clave de idempotencia propia para el servidor.
    startSyncDelivery(date);

    changeStage("salida");

    setMessage("Cargá las cantidades de productos que salen.");
  }

  function confirmOutgoing() {
    if (!items.some((item) => item.outgoing > 0)) {
      setMessage("Cargá al menos un producto para iniciar el reparto.");
      return;
    }

    localStorage.setItem(DAY_KEY, day);
    localStorage.setItem(DATE_KEY, date);

    changeStage("visitas");

    setMessage("");
  }

  // Al pasar a la llegada, lo que vuelve se calcula solo con las ventas
  // registradas: llenos que vuelven = lo que salió − lo que se vendió. Los
  // envases vacíos se estiman iguales a lo vendido (cada venta cambia un
  // envase), salvo en los equipos (dispenser), que no se cambian. El
  // repartidor puede corregir cualquier valor si lo real no coincide.
  function registerArrival() {
    const signature = signatureOfDelivery(items);
    const sales = getVisits().filter(
      (visit) =>
        visit.date === date &&
        visit.deliverySignature === signature &&
        visit.status === "compro",
    );

    const newItems = items.map((item) => {
      const sold = sales.reduce(
        (total, sale) =>
          total + (Number(sale.quantities?.[item.productId]) || 0),
        0,
      );
      const isTeam = /dispenser/i.test(item.name);
      const container = containerOf(assetOf(item.productId, item.name), item.name);
      // Los vacíos que se anotaron en cada venta. Si una venta no los tiene
      // (o el producto no lleva envase) se cuenta uno por cada vendido.
      const empty = sales.reduce(
        (total, sale) =>
          total +
          (container && sale.returnedContainers
            ? sale.returnedContainers[container]
            : Number(sale.quantities?.[item.productId]) || 0),
        0,
      );

      return {
        ...item,
        returnedFull: Math.max(0, item.outgoing - sold),
        returnedEmpty: isTeam ? 0 : empty,
      };
    });

    setItems(newItems);
    saveItems(newItems);
    scheduleSync();

    changeStage("llegada");
    setMessage("");
  }

  function showReporte() {
    if (items.some((item) => item.returnedFull > item.outgoing)) {
      setMessage(
        "La cantidad de productos llenos que volvieron no puede superar la cantidad que salió.",
      );
      return;
    }

    changeStage("reporte");
    setMessage("");
  }

  const signatureCurrent = signatureOfDelivery(items);

  const visitsCurrent = getVisits();

  const salesOfDelivery = visitsCurrent.filter(
    (visit) =>
      visit.date === date &&
      visit.deliverySignature === signatureCurrent &&
      visit.status === "compro",
  );

  // Para el detalle por cliente del resumen.
  const namesClients = new Map(
    loadClients().map((client) => [String(client.id), client.name]),
  );
  const namesProducts = new Map(
    items.map((item) => [String(item.productId), item.name]),
  );

  const saleTotal = salesOfDelivery.reduce(
    (total, visit) => total + (Number(visit.total) || 0),
    0,
  );

  function totalByMethod(paymentMethod: VisitSale["paymentMethod"]) {
    return salesOfDelivery.reduce(
      (total, visit) =>
        total +
        (visit.paymentMethod === paymentMethod ? Number(visit.total) || 0 : 0),
      0,
    );
  }

  const totalCash = totalByMethod("efectivo");
  const totalTransfer = totalByMethod("transferencia");
  const totalCredit = totalByMethod("fiado");
  const totalNoMethodPayment =
    saleTotal - totalCash - totalTransfer - totalCredit;

  // Pagos iniciales de las ventas fiadas: parte del total fiado que ya se
  // cobró. Se descuenta de "A cobrar" y se suma a "Cobrado hoy"; nunca se
  // agrega a Efectivo (los tres cubos siguen sumando el total general).
  const initialPaymentCredit = salesOfDelivery.reduce(
    (total, visit) =>
      total +
      (visit.paymentMethod === "fiado"
        ? Math.min(
            Number(visit.initialPayment) || 0,
            Math.max(0, Number(visit.total) || 0),
          )
        : 0),
    0,
  );

  // Deudas de otros días que el cliente pagó en este reparto (los pagos de
  // deuda son movimientos "pago" de la fecha del reparto).
  const debtPayments = accounts.filter(
    (movement) => movement.type === "pago" && movement.date === date,
  );
  const debtCollected = debtPayments.reduce(
    (total, movement) => total + (Number(movement.amount) || 0),
    0,
  );

  const collectedToday =
    totalCash + totalTransfer + initialPaymentCredit + debtCollected;
  const toCollect = Math.max(0, totalCredit - initialPaymentCredit);

  const paymentMethodTotals: PaymentMethodTotals = {
    efectivo: totalCash,
    transferencia: totalTransfer,
    fiado: totalCredit,
    noMethod: totalNoMethodPayment,
    collectedToday,
    toCollect,
    grandTotal: saleTotal,
    debtCollected,
  };

  // Importe con "$" y puntos de miles (sólo para mostrar).
  function money(amount: number): string {
    return "$" + amount.toLocaleString("es-AR");
  }

  const itemsSummary = items.map((item) => {
    const sold = salesOfDelivery.reduce(
      (total, visit) =>
        total + (Number(visit.quantities?.[item.productId]) || 0),
      0,
    );

    const soldByReturn = item.outgoing - item.returnedFull;

    return {
      ...item,
      sold,
      soldByReturn,
      difference: soldByReturn - sold,
      amount: salesOfDelivery.reduce(
        (total, visit) =>
          total + amountOfProduct(visit, String(item.productId), item.price),
        0,
      ),
    };
  });

  // Ventas donde se cobró un precio distinto al de lista (precio especial).
  function specialPricesOf(visit: VisitSale): string[] {
    const notes: string[] = [];

    for (const item of items) {
      const quantity = Number(visit.quantities?.[item.productId]) || 0;

      if (quantity <= 0) continue;

      const charged =
        amountOfProduct(visit, String(item.productId), item.price) / quantity;

      if (Math.abs(charged - item.price) > 0.005) {
        notes.push(
          `${item.name}: ${money(charged)} c/u en vez de ${money(item.price)}`,
        );
      }
    }

    return notes;
  }

  const hasDifferences = itemsSummary.some((item) => item.difference !== 0);

  async function finishDelivery() {
    if (stage !== "reporte") {
      setMessage("Primero revisá el reporte del reparto.");
      return;
    }

    if (items.some((item) => item.returnedFull > item.outgoing)) {
      setMessage(
        "No podés finalizar: hay productos llenos que volvieron en una cantidad mayor a la que salió.",
      );
      return;
    }

    if (hasDifferences) {
      if (!differenceReason) {
        setMessage("Elegí el motivo de la diferencia antes de finalizar.");
        return;
      }

      if (!differenceDetail.trim()) {
        setMessage("Explicá brevemente qué pasó antes de finalizar.");
        return;
      }
    }

    const user = localStorage.getItem("agua-y-soda-user");

    let employee = "Sin identificar";

    try {
      if (user) {
        const data = JSON.parse(user) as { email?: string };
        employee = data.email || employee;
      }
    } catch {
      // Se conserva el nombre predeterminado si no se puede leer el usuario.
    }

    const itemsFinal = itemsSummary.map((item) => ({
      ...item,
      registeredSold: item.sold,
      soldByReturn: item.soldByReturn,
      difference: item.difference,
    }));
    // El id del cierre local es la clave única del reparto: así el cierre
    // local y el del servidor son el mismo registro (sin duplicados).
    const idRecord =
      uniqueKeyDelivery() ?? `${date}-${crypto.randomUUID()}`;
    const record = {
      id: idRecord,
      date,
      day,
      employee,
      items: itemsFinal,
      saleTotal,
      paymentMethodTotals,
      hasDifferences: hasDifferences,
      differenceReason: hasDifferences ? differenceReason : "",
      differenceDetail: hasDifferences ? differenceDetail.trim() : "",
    };

    const historySaved = localStorage.getItem(HISTORY_KEY);

    let history: unknown[] = [];

    try {
      if (historySaved) {
        history = JSON.parse(historySaved) as unknown[];
      }
    } catch {
      history = [];
    }

    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify([...history, record]),
    );

    changeStage("finalizado");

    // El cierre se guarda en el servidor; si no hay conexión queda en la
    // cola local y se reintenta hasta que el servidor lo confirme.
    registerClosingPending({
      items: itemsFinal,
      saleTotal,
      paymentMethodTotals,
      hasDifferences: hasDifferences,
      differenceReason: hasDifferences ? differenceReason : "",
      differenceDetail: hasDifferences ? differenceDetail.trim() : "",
    });

    setSyncPending(true);

    setMessage("Reparto finalizado. Guardando el cierre en el servidor…");

    const result = await runSync();

    if (!result.pendiente && !hasClosingPendingDelivery()) {
      // Todo quedó guardado: se vuelve al inicio, sin el resumen en pantalla
      // (el administrador lo ve en el Historial de ventas).
      await startOtherDelivery();

      // Aunque no se pueda preparar el próximo, este cierre ya se guardó.
      setMessage(
        "Reparto finalizado. El cierre quedó guardado en el servidor.",
      );
    } else {
      setMessage(
        "Reparto finalizado. El cierre quedó guardado en este dispositivo y se enviará al servidor apenas haya conexión.",
      );
    }
  }

  // Deja la pantalla lista para el próximo reparto. Devuelve false si no
  // pudo (por ejemplo, si el cierre anterior todavía no se confirmó en el
  // servidor): en ese caso no se pierde nada y queda el aviso.
  async function startOtherDelivery(): Promise<boolean> {
    if (hasPendingDelivery()) {
      const result = await runSync();

      if (result.pendiente || hasPendingDelivery()) {
        setMessage(
          "Todavía falta confirmar en el servidor el reparto anterior. Esperá a tener conexión y volvé a intentar.",
        );
        return false;
      }
    }

    let products: Product[];

    try {
      products = await getProductsAPI();
    } catch (error) {
      const code = error instanceof Error ? error.message : "";

      if (code === "SIN-PERMISO") {
        setMessage("No tenés permisos para ver los productos.");
      } else {
        setMessage(
          "No se pudieron cargar los productos. Verificá que el backend esté funcionando.",
        );
      }
      return false;
    }

    if (products.length === 0) {
      setMessage("Primero tenés que cargar productos en Productos.");
      return false;
    }

    const newItems = createItems(products);
    const dateCurrent = getDateLocal();

    setItems(newItems);
    saveItems(newItems);

    setDay("Martes");
    setDate(dateCurrent);

    setDifferenceReason("");
    setDifferenceDetail("");

    localStorage.setItem(DAY_KEY, "Martes");
    localStorage.setItem(DATE_KEY, dateCurrent);

    forgetSyncDelivery();
    setSyncPending(false);

    changeStage("inicio");

    setMessage("");

    return true;
  }

  return (
    <Container className="py-4">
      <h1 className="mb-2">Reparto</h1>

      <p className="text-muted">
        Administrá la salida, las visitas, la llegada y el cierre desde un solo
        lugar.
      </p>

      <NewOrdersNotice />

      {message && (
        <Alert
          variant={message.includes("finalizado") ? "success" : "info"}
          dismissible
          onClose={() => setMessage("")}
        >
          {message}
        </Alert>
      )}

      {syncPending && (
        <Alert
          variant="warning"
          className="d-flex flex-wrap align-items-center gap-2"
        >
          <span className="flex-grow-1">
            {noConnection
              ? "Sin conexión con el servidor: los cambios del reparto están guardados en este dispositivo y se enviarán apenas vuelva la conexión."
              : "Hay cambios del reparto que todavía no se confirmaron en el servidor."}
          </span>
          <Button
            size="sm"
            variant="outline-dark"
            onClick={() => {
              void runSync();
            }}
          >
            Reintentar ahora
          </Button>
        </Alert>
      )}

      <Card className="mb-3">
        <Card.Body className="py-2">
          <dl className="cifras cifras-chicas mb-0">
            <div>
              <dt>Día</dt>
              <dd>{day}</dd>
            </div>
            <div>
              <dt>Fecha</dt>
              <dd>{date}</dd>
            </div>
            <div>
              <dt>Productos</dt>
              <dd>{items.length}</dd>
            </div>
            <div>
              <dt>Etapa</dt>
              <dd>
                {stage === "inicio"
                  ? "Sin iniciar"
                  : stage === "salida"
                    ? "Salida"
                    : stage === "visitas"
                      ? "Visitas"
                      : stage === "llegada"
                        ? "Llegada"
                        : stage === "reporte"
                          ? "Reporte"
                          : "Finalizado"}
              </dd>
            </div>
          </dl>

          {(stage === "salida" || stage === "visitas" || stage === "llegada") && (
            <div className="mt-2">
              <ControlGps />
            </div>
          )}
        </Card.Body>
      </Card>

      {stage === "inicio" && (
        <Card>
          <Card.Body>
            <h5>Iniciar un nuevo reparto</h5>

            <p className="text-muted small">
              Elegí el día habitual de reparto y la fecha en que realmente vas a
              salir.
            </p>

            <Form className="form-compacto">
              <Row className="g-2 align-items-end">
                <Col md={8}>
                  <OptionsBig<Day>
                    compact
                    title="Día del reparto"
                    value={day}
                    onChange={setDay}
                    options={DAYS.map((day) => ({
                      value: day,
                      text: day,
                    }))}
                  />
                  <CreateDay onCreated={setDay} inUse={[day]} />
                </Col>

                <Col md={4}>
                  <Form.Group className="mb-2">
                    <Form.Label>Fecha real de salida</Form.Label>

                    <Form.Control
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </Form.Group>
                </Col>
              </Row>

              <Button
                className="mt-2"
                variant="warning"
                onClick={startDelivery}
              >
                Crear reparto
              </Button>
            </Form>
          </Card.Body>
        </Card>
      )}

      {stage === "salida" && (
        <Card>
          <Card.Body>
            <h5>Salida del reparto</h5>

            <p className="text-muted small">
              Indicá cuántas unidades llenas cargás de cada producto.
            </p>

            <div className="lista-contadores">
              {items.map((item) => (
                <CounterSmall
                  key={item.productId}
                  title={item.name}
                  detail={`$${item.price.toLocaleString("es-AR")} c/u`}
                  value={item.outgoing}
                  onChange={(fresh) =>
                    updateQuantity(item.productId, "outgoing", String(fresh))
                  }
                />
              ))}
            </div>

            <Button
              className="mt-3"
              variant="warning"
              onClick={confirmOutgoing}
            >
              Confirmar salida y ver clientes
            </Button>
          </Card.Body>
        </Card>
      )}

      {stage === "visitas" && (
        <Card>
          <Card.Body>
            <h5>Clientes y ventas</h5>

            <p className="text-muted small">
              Registrá las compras, los pagos y las visitas. Al terminar, pasá a
              la llegada.
            </p>

            <Sales
              integrated
              deliveryDay={day}
              dateDelivery={date}
              onFinishVisits={registerArrival}
            />
          </Card.Body>
        </Card>
      )}

      {stage === "llegada" && (
        <Card>
          <Card.Body>
            <h5>Llegada del reparto</h5>

            <p className="text-muted small">
              Se calculó solo con las ventas registradas: llenos que vuelven = lo
              que salió − lo que se vendió. Si lo real es distinto, corregilo
              acá y en el resumen vas a poder explicar qué pasó. Los envases
              vacíos se registran aparte y no cuentan como ventas.
            </p>

            <div className="lista-llegada">
              {items.map((item) => {
                const sold =
                  itemsSummary.find(
                    (summary) => summary.productId === item.productId,
                  )?.sold ?? 0;
                const automatic = Math.max(0, item.outgoing - sold);

                return (
                <div key={item.productId} className="fila-llegada">
                  <div className="fila-llegada-nombre">
                    <b>{item.name}</b>
                    <small>
                      Salieron: {item.outgoing} · Vendidos: {sold}
                    </small>
                    {item.returnedFull !== automatic && (
                      <small className="llegada-corregido">
                        Distinto del cálculo automático ({automatic} llenos)
                      </small>
                    )}
                  </div>

                  <CounterSmall
                    title="Llenos"
                    value={item.returnedFull}
                    exceeds={item.returnedFull > item.outgoing}
                    onChange={(fresh) =>
                      updateQuantity(
                        item.productId,
                        "returnedFull",
                        String(fresh),
                      )
                    }
                  />

                  <CounterSmall
                    title="Vacíos"
                    value={item.returnedEmpty}
                    onChange={(fresh) =>
                      updateQuantity(
                        item.productId,
                        "returnedEmpty",
                        String(fresh),
                      )
                    }
                  />
                </div>
                );
              })}
            </div>

            <Button
              className="mt-3"
              variant="warning"
              onClick={showReporte}
            >
              Ver reporte y revisar diferencias
            </Button>
          </Card.Body>
        </Card>
      )}

      {stage === "reporte" && (
        <Card className="mb-3">
          <Card.Body className="form-compacto">
            <h5 className="mb-1">Resumen del reparto</h5>

            <p className="text-muted small">
              Reparto del {day} · fecha real {date}. Revisá las cantidades
              antes de guardar el cierre definitivo.
            </p>

            <dl className="cifras cifras-chicas">
              <div>
                <dt>Total de ventas</dt>
                <dd>{money(saleTotal)}</dd>
              </div>
              <div>
                <dt>Clientes que compraron</dt>
                <dd>{salesOfDelivery.length}</dd>
              </div>
              <div>
                <dt>Efectivo</dt>
                <dd>{money(totalCash)}</dd>
              </div>
              <div>
                <dt>Transferencia</dt>
                <dd>{money(totalTransfer)}</dd>
              </div>
              <div>
                <dt>Fiado</dt>
                <dd>{money(totalCredit)}</dd>
              </div>
              <div>
                <dt>Deudas cobradas</dt>
                <dd>{money(debtCollected)}</dd>
              </div>
              <div>
                <dt>Cobrado hoy</dt>
                <dd>{money(collectedToday)}</dd>
              </div>
              <div>
                <dt>A cobrar</dt>
                <dd>{money(toCollect)}</dd>
              </div>
            </dl>

            <p className="text-muted small">
              "Cobrado hoy" incluye los pagos iniciales de fiado y las deudas
              cobradas. "A cobrar" es el saldo de las ventas fiadas.
            </p>

            {totalNoMethodPayment > 0 && (
              <Alert variant="warning" className="py-2 small">
                Hay {money(totalNoMethodPayment)} de ventas sin medio de pago
                indicado. Ese importe no está incluido en Efectivo,
                Transferencia ni Fiado.
              </Alert>
            )}

            {debtPayments.length > 0 && (
              <>
                <h6 className="mt-3">Deudas cobradas en este reparto</h6>

                <div className="ventas-lista-chica mb-3">
                  {debtPayments.map((movement) => (
                    <div key={movement.id} className="venta-fila">
                      <div className="venta-fila-info">
                        <b>
                          {namesClients.get(String(movement.clientId)) ??
                            "Cliente"}
                        </b>
                        <small>
                          Pago de deuda anterior ·{" "}
                          {movement.paymentMethod === "transferencia"
                            ? "Transferencia"
                            : "Efectivo"}
                        </small>
                      </div>

                      <b>{money(Number(movement.amount) || 0)}</b>
                    </div>
                  ))}
                </div>
              </>
            )}

            <h6 className="mt-3">Ventas por cliente</h6>

            {salesOfDelivery.length === 0 ? (
              <p className="text-muted small">
                Todavía no hay ventas registradas en este reparto.
              </p>
            ) : (
              <div className="ventas-lista-chica mb-3">
                {salesOfDelivery.map((visit, index) => (
                  <div
                    key={String(visit.clientId) + "-" + index}
                    className="venta-fila"
                  >
                    <div className="venta-fila-info">
                      <b>
                        {namesClients.get(String(visit.clientId)) ??
                          "Cliente"}{" "}
                        {visit.visitType === "Especial" && (
                          <Badge bg="warning" text="dark">
                            Cliente especial
                          </Badge>
                        )}
                      </b>

                      {specialPricesOf(visit).length > 0 && (
                        <div>
                          <Badge bg="info" text="dark">
                            Precio especial
                          </Badge>{" "}
                          <small>{specialPricesOf(visit).join(" · ")}</small>
                        </div>
                      )}

                      <small>
                        {Object.entries(visit.quantities ?? {})
                          .filter(([, quantity]) => Number(quantity) > 0)
                          .map(
                            ([productId, quantity]) =>
                              (namesProducts.get(String(productId)) ??
                                "Producto") +
                              ": " +
                              Number(quantity),
                          )
                          .join(" · ") || "Sin detalle de productos"}
                        {" · "}
                        {visit.paymentMethod === "fiado"
                          ? "Fiado"
                          : visit.paymentMethod === "transferencia"
                            ? "Transferencia"
                            : visit.paymentMethod === "efectivo"
                              ? "Efectivo"
                              : "Sin medio de pago"}
                      </small>
                    </div>

                    <b>{money(Number(visit.total) || 0)}</b>
                  </div>
                ))}
              </div>
            )}

            <h6>Unidades por producto</h6>

            <Table responsive size="sm" className="tabla-compacta mb-3">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Salieron</th>
                  <th>Vendidos</th>
                  <th>Según vuelta</th>
                  <th>Llenos que volvieron</th>
                  <th>Vacíos</th>
                  <th>Importe</th>
                  <th>Diferencia</th>
                </tr>
              </thead>

              <tbody>
                {itemsSummary.map((item) => (
                  <tr key={item.productId}>
                    <td>{item.name}</td>
                    <td>{item.outgoing}</td>
                    <td>{item.sold}</td>
                    <td>{item.soldByReturn}</td>
                    <td>{item.returnedFull}</td>
                    <td>{item.returnedEmpty}</td>
                    <td>{money(item.amount)}</td>

                    <td>
                      {item.difference === 0 ? (
                        <Badge bg="success">Coincide</Badge>
                      ) : item.difference > 0 ? (
                        <Badge bg="danger">
                          Hay {item.difference} de diferencia
                        </Badge>
                      ) : (
                        <Badge bg="danger">
                          {Math.abs(item.difference)} menos vendidas según la
                          vuelta
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>

              <tfoot>
                <tr>
                  <th colSpan={6}>Total de ventas registradas en clientes</th>
                  <th>
                    {money(
                      itemsSummary.reduce(
                        (total, item) => total + item.amount,
                        0,
                      ),
                    )}
                  </th>
                  <th></th>
                </tr>
              </tfoot>
            </Table>

            {hasDifferences ? (
              <>
                <Alert variant="warning" className="py-2 small">
                  <strong>Hay diferencias que necesitan una explicación.</strong>{" "}
                  Las ventas registradas en Ventas no coinciden con las
                  unidades calculadas usando lo que salió y lo que volvió. El
                  sistema muestra ambas cantidades por producto y no modifica
                  las ventas que registraste.{" "}
                  {stage === "reporte"
                    ? "Seleccioná el motivo y explicá qué pasó antes de guardar el cierre."
                    : "El motivo y la explicación quedaron guardados en el historial del reparto."}
                </Alert>

                {stage === "reporte" ? (
                  <Row className="g-2 mb-3">
                    <Col md={5}>
                      <Form.Group>
                        <Form.Label>¿Qué pasó?</Form.Label>

                        <Form.Select
                          value={differenceReason}
                          onChange={(e) =>
                            setDifferenceReason(
                              e.target.value as DifferenceReason | "",
                            )
                          }
                          required
                        >
                          <option value="">Seleccioná un motivo</option>

                          <option value="Robo de envases o productos">
                            Robo de envases o productos
                          </option>

                          <option value="Caída o pérdida durante el reparto">
                            Se cayó o se perdió durante el reparto
                          </option>

                          <option value="Rotura">
                            Rotura de envase o producto
                          </option>

                          <option value="Otro">Otro motivo</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>

                    <Col md={7}>
                      <Form.Group>
                        <Form.Label>Explicación de lo ocurrido</Form.Label>

                        <Form.Control
                          as="textarea"
                          rows={2}
                          value={differenceDetail}
                          onChange={(e) => setDifferenceDetail(e.target.value)}
                          placeholder="Ejemplo: se cayó un bidón del camión durante el recorrido."
                          required
                        />
                      </Form.Group>
                    </Col>
                  </Row>
                ) : (
                  <div className="border rounded p-2 mb-3 small">
                    <div>
                      <strong>Motivo:</strong> {differenceReason}
                    </div>

                    <div>
                      <strong>Explicación:</strong> {differenceDetail}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <Alert variant="success" className="py-2 small">
                Las cantidades coinciden: las ventas registradas y los productos
                llenos que volvieron están equilibrados.
              </Alert>
            )}

            {stage === "reporte" && (
              <div className="d-flex flex-wrap gap-2">
                <Button
                  variant="outline-secondary"
                  onClick={() => {
                    changeStage("llegada");
                    setMessage("");
                  }}
                >
                  Volver a llegada
                </Button>

                <Button
                  variant="warning"
                  onClick={finishDelivery}
                >
                  {hasDifferences
                    ? "Guardar motivo y finalizar reparto"
                    : "Confirmar y guardar cierre"}
                </Button>
              </div>
            )}

          </Card.Body>
        </Card>
      )}

      {stage === "finalizado" && (
        <Card className="mb-3">
          <Card.Body>
            <h5>Reparto finalizado</h5>

            <p className="text-muted small">
              El cierre quedó guardado. Cuando quieras, iniciá el próximo
              reparto.
            </p>

            <Button
              variant="warning"
              onClick={() => void startOtherDelivery()}
            >
              Iniciar reparto
            </Button>
          </Card.Body>
        </Card>
      )}
    </Container>
  );
}

export default Delivery;
