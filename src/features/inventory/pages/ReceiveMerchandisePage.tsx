import { useEffect, useState, type FormEvent } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Container,
  Form,
  Spinner,
} from "react-bootstrap";
import {
  isAdmin,
  getUser,
  getClients,
  getStock,
  registerMovementStock,
  type ClientApi,
  type Day,
  type SkuStock,
  type StockCurrent,
  type StockMovementType,
} from "../../../shared/api/api";
import Drawing from "../../../shared/components/Drawing";
import OptionsBig from "../../../shared/components/BigOptions";
import CardQuantity from "../../../shared/components/QuantityCard";
import { useDays } from "../../../shared/hooks/useDays";
import type { KeyDrawing } from "../../../shared/utils/drawings";

type Mode = "compra" | "llenado" | "devolucion" | "baja";

const MODES: Array<{ id: Mode; label: string }> = [
  { id: "compra", label: "Compra de envases" },
  { id: "llenado", label: "Llenado" },
  { id: "devolucion", label: "Devolución de cliente" },
  // Sólo para administradores (el backend lo exige).
  { id: "baja", label: "Dar de baja" },
];

const REASONS_WRITE_OFF = ["Se rompió", "Se perdió", "Se robó", "Otro"] as const;
type ReasonWriteOff = (typeof REASONS_WRITE_OFF)[number];

const TYPE_TO_MODE: Record<Mode, StockMovementType> = {
  compra: "compra-envase",
  llenado: "llenado",
  devolucion: "recepcion-vacio",
  baja: "baja",
};

const ACLARACION_TO_MODE: Record<Mode, string> = {
  compra:
    "Registrá la compra de envases vacíos o dispensers a un proveedor. " +
    "La mercadería entra al depósito.",
  llenado:
    "Convertí bidones vacíos en llenos del mismo tamaño: descuenta el vacío " +
    "y suma el lleno. El total físico no cambia.",
  devolucion:
    "Recibí envases o dispensers de un cliente: entran al depósito y baja " +
    "el contador de la ficha del cliente.",
  baja:
    "Sacá de circulación un envase o equipo que se rompió o se perdió: se " +
    "descuenta del depósito y queda registrado como baja.",
};

const LABEL_ENVIO: Record<Mode, string> = {
  compra: "Registrar compra",
  llenado: "Registrar llenado",
  devolucion: "Registrar devolución",
  baja: "Registrar baja",
};

const SKUS_TO_MODE: Record<Mode, SkuStock[]> = {
  compra: ["VA-12", "VA-20", "VA-SODA", "DSP-NAT", "DSP-FRI"],
  llenado: ["LL-12", "LL-20", "LL-SODA"],
  devolucion: ["VA-12", "VA-20", "VA-SODA", "DSP-NAT", "DSP-FRI"],
  baja: [
    "LL-12",
    "LL-20",
    "LL-SODA",
    "VA-12",
    "VA-20",
    "VA-SODA",
    "DSP-NAT",
    "DSP-FRI",
  ],
};

// Valores reales de Cliente.diaHabitual (mismos que Clientes/Reparto).

const SKUS: SkuStock[] = [
  "LL-12",
  "LL-20",
  "LL-SODA",
  "VA-12",
  "VA-20",
  "VA-SODA",
  "DSP-NAT",
  "DSP-FRI",
];

const NAME_SKU: Record<SkuStock, string> = {
  "LL-12": "Bidón lleno 12 L",
  "LL-20": "Bidón lleno 20 L",
  "LL-SODA": "Soda 1,5 L llena",
  "VA-12": "Bidón vacío 12 L",
  "VA-20": "Bidón vacío 20 L",
  "VA-SODA": "Envase de soda 1,5 L",
  "DSP-NAT": "Dispenser natural",
  "DSP-FRI": "Dispenser frío/calor",
};

const DRAWING_SKU: Record<SkuStock, { key: KeyDrawing; empty: boolean }> = {
  "LL-12": { key: "bidon12", empty: false },
  "LL-20": { key: "bidon20", empty: false },
  "LL-SODA": { key: "soda", empty: false },
  "VA-12": { key: "bidon12", empty: true },
  "VA-20": { key: "bidon20", empty: true },
  "VA-SODA": { key: "soda", empty: true },
  "DSP-NAT": { key: "natural", empty: false },
  "DSP-FRI": { key: "frio", empty: false },
};

type ContainerField =
  | "containers12L"
  | "containers20L"
  | "sodaContainers"
  | "naturalDispenser"
  | "hotColdDispenser";

const FIELD_CONTAINER: Partial<Record<SkuStock, ContainerField>> = {
  "VA-12": "containers12L",
  "VA-20": "containers20L",
  "VA-SODA": "sodaContainers",
  "DSP-NAT": "naturalDispenser",
  "DSP-FRI": "hotColdDispenser",
};

// La ficha siempre muestra los 5 contadores; el marker "← se recibe"
// señala sólo el que corresponde al SKU elegido (CAMPO_ENVASE).
const CONTAINERS_CLIENT: Array<{ field: ContainerField; label: string }> = [
  { field: "containers12L", label: "Bidón 12 L" },
  { field: "containers20L", label: "Bidón 20 L" },
  { field: "sodaContainers", label: "Soda 1,5 L" },
  { field: "naturalDispenser", label: "Dispenser natural" },
  { field: "hotColdDispenser", label: "Dispenser frío/calor" },
];

// Normaliza para comparar búsquedas con nombres: minúsculas, sin acentos,
// sin espacios duros (NBSP) ni invisibles (zero-width) y con espacios
// internos colapsados — así "BÍANCA\u00A0  Martina" encuentra "Bianca martina".
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u00a0\u200b-\u200d\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// En devolución, los dispensers usan el movimiento reservado
// "devolucion-dispenser"; los envases vacíos siguen en "recepcion-vacio".
function typeOfMovement(mode: Mode, skuChosen: SkuStock): StockMovementType {
  if (mode === "devolucion" && skuChosen.startsWith("DSP-")) {
    return "devolucion-dispenser";
  }

  return TYPE_TO_MODE[mode];
}

// Un UUID por intento de guardado: si el request se reintenta, el
// backend devuelve el movimiento ya registrado en lugar de duplicarlo.
function createRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `solicitud-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function messageOf(errorApi: unknown): string {
  const message = errorApi instanceof Error ? errorApi.message : "";

  if (message === "CONEXION") return "No se pudo conectar con el servidor.";
  if (message === "SIN-SESION")
    return "Tu sesión expiró. Cerrá sesión y volvé a entrar.";
  if (message === "ERROR-SERVIDOR")
    return "El servidor no respondió correctamente.";

  return message || "No se pudo completar la operación.";
}

function EnterMerchandise() {
  const [mode, setMode] = useState<Mode>("compra");
  const [sku, setSku] = useState<SkuStock>(SKUS_TO_MODE.compra[0]);
  const [clientId, setClientId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [reasonWriteOff, setReasonWriteOff] = useState<ReasonWriteOff>("Se rompió");
  const [requestId, setRequestId] = useState(createRequestId);

  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const [stock, setStock] = useState<StockCurrent | null>(null);
  const [errorStock, setErrorStock] = useState("");

  const [clients, setClients] = useState<ClientApi[]>([]);
  // Días de reparto: los de siempre, los creados y los de algún cliente.
  const { days: DAYS } = useDays(clients.map((client) => client.usualDay));
  const [loadingClients, setLoadingClients] = useState(true);
  const [errorClients, setErrorClients] = useState("");

  const [dayReturn, setDayReturn] = useState<Day | "">("");
  const [searchClient, setSearchClient] = useState("");

  async function loadStock(): Promise<void> {
    try {
      setStock(await getStock());
      setErrorStock("");
    } catch (errorApi) {
      setErrorStock(messageOf(errorApi));
    }
  }

  useEffect(() => {
    getStock()
      .then(setStock)
      .catch((errorApi) => setErrorStock(messageOf(errorApi)));

    getClients()
      .then(setClients)
      .catch((errorApi) => setErrorClients(messageOf(errorApi)))
      .finally(() => setLoadingClients(false));
  }, []);

  function changeMode(newMode: Mode): void {
    if (newMode === mode) return;

    setMode(newMode);
    setSku(SKUS_TO_MODE[newMode][0]);
    setSuccess("");
    setError("");
  }

  const clientSelected =
    clients.find((client) => client._id === clientId) ?? null;

  function changeDay(newDay: Day | ""): void {
    setDayReturn(newDay);
    setClientId("");
    setSearchClient("");
  }

  const textSearch = normalizeText(searchClient);

  const clientsOfDay = clients.filter(
    (client) => client.usualDay === dayReturn,
  );

  const clientsVisible = clientsOfDay
    .filter(
      (client) =>
        !textSearch || normalizeText(client.name).includes(textSearch),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  // Las bajas las puede registrar sólo un administrador.
  const modesVisible = isAdmin(getUser())
    ? MODES
    : MODES.filter((option) => option.id !== "baja");

  const writeOffsRegistradas = Object.entries(stock?.writeOffs ?? {}).filter(
    ([, total]) => Math.abs(Number(total)) > 0,
  );

  async function send(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    setSuccess("");
    setError("");

    const quantityNumerica = Number(quantity);

    if (!Number.isInteger(quantityNumerica) || quantityNumerica < 1) {
      setError("Ingresá una cantidad entera mayor a cero.");
      return;
    }

    if (mode === "devolucion" && !clientId) {
      setError("Seleccioná el cliente que devuelve los envases.");
      return;
    }

    setSending(true);

    try {
      const result = await registerMovementStock({
        type: typeOfMovement(mode, sku),
        sku,
        quantity: quantityNumerica,
        // En una baja el motivo es obligatorio: se elige uno y, si hace
        // falta, se aclara en la nota.
        reason:
          mode === "baja"
            ? note.trim()
              ? `${reasonWriteOff}: ${note.trim()}`
              : reasonWriteOff
            : note.trim()
              ? note.trim()
              : undefined,
        requestId,
        clientId: mode === "devolucion" ? clientId : undefined,
      });

      // Un reintento devuelve lo que ya se había guardado, que puede no ser
      // la cantidad que se escribió después.
      const savedQuantity = Math.abs(
        result.movements[0]?.quantity ?? quantityNumerica,
      );

      if (result.alreadyApplied && savedQuantity !== quantityNumerica) {
        setError(
          `El intento anterior sí se había guardado, con cantidad ${savedQuantity}. La cantidad ${quantityNumerica} no se registró: revisá el depósito.`,
        );
      } else {
        setSuccess(
          result.alreadyApplied
            ? "Este movimiento ya estaba registrado: no se duplicó."
            : "Movimiento registrado. El depósito quedó actualizado.",
        );
      }
      setQuantity("");
      setRequestId(createRequestId());

      await loadStock();
    } catch (errorApi) {
      setError(messageOf(errorApi));
    } finally {
      setSending(false);
    }
  }

  return (
    <Container className="py-4 im-pagina">
      <h1 className="h3 mb-1">Ingresar mercadería</h1>
      <p className="im-aclaracion mb-0">{ACLARACION_TO_MODE[mode]}</p>

      <div className="im-modos" role="group" aria-label="Tipo de ingreso">
        {modesVisible.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`im-modo${mode === option.id ? " im-modo--activo" : ""}`}
            aria-pressed={mode === option.id}
            onClick={() => changeMode(option.id)}
            disabled={sending}
          >
            {option.label}
          </button>
        ))}
      </div>

      {mode === "compra" && !isAdmin(getUser()) ? (
        <p className="im-aclaracion">
          La compra de envases la registra el administrador. Acá podés ver el
          depósito actual.
        </p>
      ) : (
      <Card className="im-formulario">
        <Card.Body>
          <Form onSubmit={send}>
            {mode === "devolucion" && (
              <>
                <div className="im-fila">
                  <OptionsBig<Day | "">
                    title="Día habitual del cliente"
                    value={dayReturn}
                    onChange={changeDay}
                    disabled={sending}
                    options={DAYS.map((day) => ({ value: day, text: day }))}
                  />
                </div>

                {dayReturn !== "" && (
                  <Form.Group className="im-fila" controlId="im-cliente">
                    <Form.Label>Buscar cliente</Form.Label>

                    <Form.Control
                      type="search"
                      value={searchClient}
                      onChange={(event) =>
                        setSearchClient(event.target.value)
                      }
                      placeholder="Escribí un nombre…"
                      disabled={sending}
                    />

                    {errorClients && (
                      <Form.Text muted>
                        No se pudo cargar la lista de clientes:{" "}
                        {errorClients}
                      </Form.Text>
                    )}

                    {!errorClients &&
                      (loadingClients ? (
                        <Form.Text muted>Cargando clientes…</Form.Text>
                      ) : clientsOfDay.length === 0 ? (
                        <Alert variant="light" className="mt-2 mb-0">
                          No hay clientes con día habitual {dayReturn}.
                          Cargá el cliente en la pantalla Clientes.
                        </Alert>
                      ) : clientsVisible.length === 0 ? (
                        <Alert variant="light" className="mt-2 mb-0">
                          No se encontraron clientes de {dayReturn} para
                          "{searchClient.trim()}". Probá con otro nombre.
                        </Alert>
                      ) : (
                        <Form.Select
                          className="mt-2"
                          value={clientId}
                          onChange={(event) => setClientId(event.target.value)}
                          disabled={sending}
                          aria-label="Cliente que devuelve"
                        >
                          <option value="">
                            {loadingClients
                              ? "Cargando clientes…"
                              : "Seleccioná un cliente…"}
                          </option>

                          {clientsVisible.map((client) => (
                            <option key={client._id} value={client._id}>
                              {client.name}
                            </option>
                          ))}
                        </Form.Select>
                      ))}

                    {clientSelected && (
                      <ul className="im-envases-cliente">
                        {CONTAINERS_CLIENT.map(({ field, label }) => (
                          <li key={field}>
                            {label}:{" "}
                            <strong>{clientSelected[field] ?? 0}</strong>
                            {FIELD_CONTAINER[sku] === field ? " ← se recibe" : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Form.Group>
                )}
              </>
            )}

            <div className="im-fila">
              <span className="im-subtitulo">Producto</span>

              <div className="tarjetas-grilla">
                {SKUS_TO_MODE[mode].map((skuOption) => (
                  <button
                    key={skuOption}
                    type="button"
                    className={`tarjeta-cant tarjeta-elegible${sku === skuOption ? " activa" : ""}`}
                    aria-pressed={sku === skuOption}
                    disabled={sending}
                    onClick={() => setSku(skuOption)}
                  >
                    <Drawing
                      drawing={DRAWING_SKU[skuOption].key}
                      empty={DRAWING_SKU[skuOption].empty}
                    />
                    <strong className="tarjeta-cant-titulo">
                      {NAME_SKU[skuOption]}
                    </strong>
                    <small className="tarjeta-cant-sub">{skuOption}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="im-fila">
              <span className="im-subtitulo">Cantidad</span>

              <div className="tarjeta-unica">
                <CardQuantity
                  title={NAME_SKU[sku]}
                  drawing={DRAWING_SKU[sku].key}
                  empty={DRAWING_SKU[sku].empty}
                  value={Number(quantity) || 0}
                  onChange={(fresh) =>
                    setQuantity(fresh > 0 ? String(fresh) : "")
                  }
                />
              </div>
            </div>

            {mode === "baja" && (
              <div className="im-fila">
                <OptionsBig<ReasonWriteOff>
                  compact
                  title="Motivo de la baja"
                  value={reasonWriteOff}
                  onChange={setReasonWriteOff}
                  disabled={sending}
                  options={REASONS_WRITE_OFF.map((reason) => ({
                    value: reason,
                    text: reason,
                  }))}
                />
              </div>
            )}

            <Form.Group className="im-fila" controlId="im-nota">
              <Form.Label>Nota (opcional)</Form.Label>

              <Form.Control
                type="text"
                maxLength={500}
                placeholder="Ej.: factura, proveedor, motivo…"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                disabled={sending}
              />
            </Form.Group>

            {error && <Alert variant="danger">{error}</Alert>}
            {success && <Alert variant="success">{success}</Alert>}

            <Button
              type="submit"
              variant="warning"
              size="lg"
              disabled={sending}
            >
              {sending ? (
                <>
                  <Spinner
                    animation="border"
                    size="sm"
                    className="me-2"
                    aria-hidden="true"
                  />
                  Registrando…
                </>
              ) : (
                LABEL_ENVIO[mode]
              )}
            </Button>
          </Form>
        </Card.Body>
      </Card>
      )}

      <Card className="im-stock">
        <Card.Body>
          <div className="im-stock-cabecera">
            <h5 className="mb-0">Depósito actual</h5>

            <Button
              type="button"
              size="sm"
              variant="outline-primary"
              onClick={() => void loadStock()}
              disabled={sending}
            >
              Actualizar
            </Button>
          </div>

          {stock ? (
            <div className="im-grilla">
              {SKUS.map((skuItem) => {
                const balance = stock.warehouse[skuItem] ?? 0;
                const threshold = stock.thresholds[skuItem];
                const belowThreshold =
                  typeof threshold === "number" && balance < threshold;

                return (
                  <div
                    key={skuItem}
                    className={`im-saldo${belowThreshold ? " im-saldo--alerta" : ""}`}
                  >
                    <Drawing
                      drawing={DRAWING_SKU[skuItem].key}
                      empty={DRAWING_SKU[skuItem].empty}
                    />
                    <span className="im-saldo-sku">{skuItem}</span>
                    <span className="im-saldo-nombre">{NAME_SKU[skuItem]}</span>
                    <strong className="im-saldo-valor">{balance}</strong>

                    {belowThreshold && (
                      <Badge bg="warning" text="dark">
                        bajo umbral ({threshold})
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            !errorStock && <p className="im-aclaracion mb-0">Cargando stock…</p>
          )}

          {writeOffsRegistradas.length > 0 && (
            <p className="im-aclaracion mt-3 mb-0">
              <strong>Dados de baja:</strong>{" "}
              {writeOffsRegistradas
                .map(
                  ([skuWriteOff, total]) =>
                    `${NAME_SKU[skuWriteOff as SkuStock] ?? skuWriteOff}: ${Math.abs(Number(total))}`,
                )
                .join(" · ")}
            </p>
          )}

          {errorStock && !stock && (
            <Alert variant="warning" className="mt-2 mb-0">
              {errorStock}
            </Alert>
          )}
        </Card.Body>
      </Card>
    </Container>
  );
}

export default EnterMerchandise;
