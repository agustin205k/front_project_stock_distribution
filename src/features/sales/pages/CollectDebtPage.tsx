import { useEffect, useRef, useState, type FormEvent } from "react";
import { Alert, Button, Card, Container, Form } from "react-bootstrap";
import OptionsBig from "../../../shared/components/BigOptions";
import { useLocation, useNavigate, useParams } from "react-router";
import {
  getSalesByClient,
  getMovementsByClient,
  registerMovementAccount,
  ErrorAccounts,
  type AccountMovementApi,
  type AccountMovementData,
} from "../../../shared/api/api";
import {
  loadClients,
  loadAccounts,
  loadVisits,
  saveList,
  adaptSaleAVisit,
  breakdownDebtClient,
  mergeMovements,
  formatPrice,
  getDateLocal,
  ACCOUNTS_KEY,
  type Client,
  type AccountMovement,
  type Visit,
} from "../utils/salesStorage";

/* =============================================
   Pendientes de cobro (intento sin confirmar)
   ============================================= */

// Un intento de cobro que todavía no tiene confirmación del servidor.
// Se persiste ANTES de enviar para poder reenviarlo con la MISMA
// clave y el MISMA payload si la respuesta se pierde o se corta la
// conexión. Nunca se genera una clave nueva para un reintento.
type PendingCollection = {
  uniqueKey: string;
  clientId: string;
  payload: AccountMovementData;
  createdIn: string;
};

const PENDING_KEY = "agua-y-soda-cobro-pendientes";

function readPending(): PendingCollection[] {
  try {
    const data = localStorage.getItem(PENDING_KEY);
    if (!data) return [];

    const result: unknown = JSON.parse(data);
    return Array.isArray(result) ? (result as PendingCollection[]) : [];
  } catch {
    return [];
  }
}

function writePending(list: PendingCollection[]): void {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(list));
  } catch {
    // Sin espacio en localStorage: el intento sigue vivo en memoria
    // durante la sesión; no se corta el flujo por eso.
  }
}

function savePending(pending: PendingCollection): void {
  const all = readPending();
  writePending([
    ...all.filter((item) => item.uniqueKey !== pending.uniqueKey),
    pending,
  ]);
}

function removePending(uniqueKey: string): void {
  writePending(
    readPending().filter((item) => item.uniqueKey !== uniqueKey),
  );
}

function pendingOfClient(clientId: string): PendingCollection[] {
  return readPending().filter((item) => item.clientId === clientId);
}

/* =============================================
   Idempotencia — clave por intento
   ============================================= */

// Una clave por intento de pago (patrón crearSolicitudId de
// RegistrarVenta). Se genera al primer envío y se reutiliza en cada
// reintento mientras el payload no cambie.
function createKeyIntento(clientId: string): string {
  const uuid =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

  return `pago-${clientId}-${uuid}`;
}

// Dos payloads son el mismo intento si coinciden todos los campos de
// negocio (la clave se ignora a propósito: es lo que queremos reusar).
function payloadMatches(
  a: AccountMovementData,
  b: AccountMovementData,
): boolean {
  return (
    a.clientId === b.clientId &&
    a.date === b.date &&
    a.type === b.type &&
    a.amount === b.amount &&
    a.paymentMethod === b.paymentMethod &&
    a.description === b.description
  );
}

// Compara el movimiento existente (409) con el payload de este
// intento. Si coinciden, es el mismo pago ya registrado: se reconcilia
// sin duplicar. Si difieren, es un conflicto real.
function movementMatchesWithPayload(
  doc: AccountMovementApi,
  payload: AccountMovementData,
): boolean {
  return (
    doc.clientId.trim() === payload.clientId.trim() &&
    doc.date === payload.date &&
    doc.type === payload.type &&
    doc.amount === payload.amount &&
    (doc.paymentMethod ?? undefined) === (payload.paymentMethod ?? undefined) &&
    doc.description.trim() === payload.description.trim()
  );
}

/* =============================================
   Adaptación API ↔ local (sin doble conteo)
   ============================================= */

// A lo sumo UNA entrada local por clave de intento: si el espejo ya
// existe (fallback de un intento anterior) no se vuelve a escribir.
function asegurarMirrorLocal(payload: AccountMovementData): void {
  try {
    const locals = loadAccounts();
    const key = payload.uniqueKey;

    const alreadyExiste = locals.some(
      (movement) => movement.reference === key || movement.id === key,
    );
    if (alreadyExiste) return;

    const mirror: AccountMovement = {
      id: key,
      clientId: payload.clientId,
      date: payload.date,
      type: "pago",
      amount: payload.amount,
      paymentMethod: payload.paymentMethod ?? "efectivo",
      description: payload.description,
      reference: key,
    };

    saveList(ACCOUNTS_KEY, [...locals, mirror]);
  } catch {
    // Si el espejo falla, el intento pendiente sigue garantizado.
  }
}

// Retira el espejo local de un intento descartado (sólo se usa si el
// usuario descarta explícitamente un cobro pendiente).
function withdrawMirrorLocal(uniqueKey: string): void {
  try {
    const locals = loadAccounts().filter(
      (movement) =>
        movement.reference !== uniqueKey && movement.id !== uniqueKey,
    );
    saveList(ACCOUNTS_KEY, locals);
  } catch {
    // Sin espejo no hay nada que retirar.
  }
}

/* =============================================
   Reconciliación de pendientes con la API
   ============================================= */

type ResultReconciliacion = {
  hadChanges: boolean;
  synced: number;
  conflicts: number;
  rejected: number;
};

// Reenvía cada pendiente con SU MISMA clave y payload (idempotente).
// - Confirmación (201 / 200 yaAplicado) → se limpia el pendiente y se
//   asegura el espejo local.
// - 409 con el mismo contenido → reconcilia igual (ya estaba).
// - 409 con contenido distinto → se conserva el pendiente (conflicto
//   para revisión del usuario).
// - 400 → el payload fue rechazado: se limpia el pendiente (no se
//   puede guardar nunca tal cual).
// - Conexión / 5xx / 401 / 403 → se conserva el pendiente.
async function reconcilePending(): Promise<ResultReconciliacion> {
  const result: ResultReconciliacion = {
    hadChanges: false,
    synced: 0,
    conflicts: 0,
    rejected: 0,
  };

  for (const pending of readPending()) {
    try {
      await registerMovementAccount(pending.payload);
      removePending(pending.uniqueKey);
      asegurarMirrorLocal(pending.payload);
      result.hadChanges = true;
      result.synced += 1;
    } catch (error) {
      const code = error instanceof Error ? error.message : "";

      if (
        error instanceof ErrorAccounts &&
        code === "CLAVE-UNICA-CONFLICTO"
      ) {
        const existing = error.movement;

        if (existing && movementMatchesWithPayload(existing, pending.payload)) {
          // Mismo intento y mismo contenido: ya estaba registrado.
          removePending(pending.uniqueKey);
          asegurarMirrorLocal(pending.payload);
          result.hadChanges = true;
          result.synced += 1;
        } else {
          result.conflicts += 1;
        }
        continue;
      }

      if (error instanceof ErrorAccounts && code === "VALIDACION") {
        // El servidor rechazó el payload: no se guardó nada y no se
        // podrá guardar nunca tal cual. Se retira el intento y su
        // espejo para no dejar un pago inválido contando.
        removePending(pending.uniqueKey);
        withdrawMirrorLocal(pending.uniqueKey);
        result.hadChanges = true;
        result.rejected += 1;
      }

      // CONEXION / SIN-CONFIRMACION / SIN-SESION / SIN-PERMISO /
      // ERROR-SERVIDOR: se conserva el pendiente para reintentar.
    }
  }

  return result;
}

function CollectDebt() {
  const { clientId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const id = clientId ?? "";

  function returnASales() {
    // Durante un reparto se vuelve al reparto, no a la pantalla Ventas.
    const { integrated } = (location.state ?? {}) as { integrated?: boolean };

    navigate(integrated ? "/delivery" : "/sales", {
      state: {
        ...(location.state ?? {}),
        clientId: client?.id ?? clientId,
      },
    });
  }

  const [client] = useState<Client | null>(() => {
    return loadClients().find((item) => String(item.id) === id) ?? null;
  });

  const [movements, setMovements] = useState<AccountMovement[]>(() => {
    return loadAccounts().filter(
      (movement) => String(movement.clientId) === id,
    );
  });

  const [visits, setVisits] = useState<Visit[]>(() => {
    return loadVisits().filter(
      (visit) => String(visit.clientId) === id,
    );
  });

  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "efectivo" | "transferencia"
  >("efectivo");
  const [message, setMessage] = useState("");
  const [typeMessage, setTypeMessage] = useState<
    "success" | "warning"
  >("success");

  // Envío en curso. `enviandoRef` es la guarda SÍNCRONA contra el
  // doble clic: el estado de React se actualiza después del render,
  // mientras que el ref se ve en el mismo instante del click.
  const [sending, setSending] = useState(false);

  // true si no se pudieron traer los pagos del servidor: el saldo se
  // calcula sólo con los datos de este dispositivo y puede estar incompleto.
  const [paymentsOutdated, setPaymentsOutdated] = useState(false);
  const sendingRef = useRef(false);

  // Pendientes de ESTE cliente (para el banner de reintento).
  const [pending, setPending] = useState<PendingCollection[]>(() =>
    pendingOfClient(id),
  );

  function reloadPending() {
    setPending(pendingOfClient(id));
  }

  // Movimientos visibles = API fusionada con el espejo local.
  async function refrescarMovements(): Promise<void> {
    const locals = loadAccounts().filter(
      (movement) => String(movement.clientId) === id,
    );

    try {
      const api = await getMovementsByClient(id);
      setMovements(mergeMovements(api, locals));
      setPaymentsOutdated(false);
    } catch {
      // Sin API: se conserva el espejo local.
      setMovements(locals);
      setPaymentsOutdated(true);
    }
  }

  useEffect(() => {
    if (!id) return;

    let live = true;

    getSalesByClient(id)
      .then((salesApi) => {
        if (!live) return;

        setVisits(salesApi.map(adaptSaleAVisit));
      })
      .catch(() => {
        // Si la API no responde, se conserva el espejo local.
      });

    return () => {
      live = false;
    };
  }, [id]);

  // Al montar: movimientos desde la API (fusionados con lo local) y
  // reconciliación de los cobros pendientes con SU MISMA clave (nunca
  // se genera una clave nueva automáticamente).
  useEffect(() => {
    if (!id) return;

    let live = true;

    async function load(): Promise<void> {
      try {
        const api = await getMovementsByClient(id);
        if (!live) return;
        setMovements(
          mergeMovements(
            api,
            loadAccounts().filter(
              (movement) => String(movement.clientId) === id,
            ),
          ),
        );
        setPaymentsOutdated(false);
      } catch {
        // Sin API se conserva el espejo local ya cargado.
        if (live) setPaymentsOutdated(true);
      }

      const result = await reconcilePending();
      if (!live) return;

      if (result.hadChanges) {
        await refrescarMovements();
        if (!live) return;
      }

      reloadPending();

      if (result.synced > 0) {
        setTypeMessage("success");
        setMessage(
          result.synced === 1
            ? "Un cobro pendiente se sincronizó con el servidor."
            : `${result.synced} cobros pendientes se sincronizaron con el servidor.`,
        );
      } else if (result.conflicts > 0) {
        setTypeMessage("warning");
        setMessage(
          "Hay un cobro pendiente en conflicto con un movimiento existente. Revisá los datos o descartalo.",
        );
      } else if (result.rejected > 0) {
        setTypeMessage("warning");
        setMessage(
          "Un cobro pendiente fue rechazado por el servidor y se retiró. Revisá los datos.",
        );
      }
    }

    void load();

    return () => {
      live = false;
    };
    // refrescarMovimientos / recargarPendientes son funciones de este
    // componente que sólo usan `id` + setters (estables); el lint las
    // pide en las deps y no cambian entre renders de forma relevante.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Misma fórmula (función compartida) que usa la cartilla de Ventas
  // y el Dashboard.
  const { balance, totalDebt, paid: totalPaid, missing } =
    breakdownDebtClient(visits, movements, id);

  // Reenvía los pendientes de ESTE cliente con sus mismas claves.
  async function retryPending(): Promise<void> {
    if (sendingRef.current) return;

    sendingRef.current = true;
    setSending(true);

    try {
      const result = await reconcilePending();
      await refrescarMovements();
      reloadPending();

      if (result.synced > 0) {
        setTypeMessage("success");
        setMessage("El cobro pendiente se sincronizó con el servidor.");
      } else if (result.conflicts > 0) {
        setTypeMessage("warning");
        setMessage(
          "Conflicto: ya existe un movimiento con datos distintos. Revisá antes de reintentar.",
        );
      } else if (result.rejected > 0) {
        setTypeMessage("warning");
        setMessage(
          "El cobro pendiente fue rechazado por el servidor y se retiró.",
        );
      } else {
        setTypeMessage("warning");
        setMessage(
          "No se pudo enviar el cobro: sigue pendiente de sincronización.",
        );
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  // Descarte explícito: retira el intento y su espejo local. Sólo se
  // pierde el pago si el servidor nunca lo tuvo (si lo tuviera, el
  // GET lo sigue mostrando).
  function discardPending(): void {
    for (const pending of pendingOfClient(id)) {
      removePending(pending.uniqueKey);
      withdrawMirrorLocal(pending.uniqueKey);
    }

    reloadPending();
    void refrescarMovements();

    setTypeMessage("success");
    setMessage("El cobro pendiente fue descartado.");
  }

  async function registerPayment(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setMessage("");

    if (!client || !id) return;

    // Guarda síncrona: el segundo clic de un doble clic no entra.
    if (sendingRef.current) return;

    const clientIdText = String(client.id);

    const payment = Number(amount);

    if (!Number.isFinite(payment) || payment <= 0) {
      setTypeMessage("warning");
      setMessage("Ingresá un importe mayor que cero.");
      return;
    }

    const payloadBase = {
      clientId: clientIdText,
      date: getDateLocal(),
      type: "pago" as const,
      amount: payment,
      paymentMethod,
      description: `Pago de deuda mediante ${paymentMethod}`,
    };

    const pendingClient = pendingOfClient(clientIdText);
    const matching = pendingClient.find((pending) =>
      payloadMatches(pending.payload, {
        ...payloadBase,
        uniqueKey: pending.uniqueKey,
      }),
    );

    // Con un intento pendiente sin confirmar sólo se permite
    // reenviarlo tal cual (misma clave, mismo payload) o descartarlo
    // desde el banner: nunca se crea un segundo intento en paralelo.
    if (pendingClient.length > 0 && !matching) {
      setTypeMessage("warning");
      setMessage(
        "Hay un cobro pendiente para este cliente. Reintentá o descartalo antes de registrar otro cobro.",
      );
      reloadPending();
      return;
    }

    // La validación de saldo sólo aplica al CREAR un intento nuevo:
    // un reintento reutiliza el payload ya validado (además el
    // espejo local del fallback ya descuenta este pago).
    if (!matching) {
      const { balance: balanceCurrent } = breakdownDebtClient(
        visits,
        movements,
        id,
      );

      if (payment > balanceCurrent) {
        setTypeMessage("warning");
        setMessage("El pago no puede superar la deuda pendiente.");
        return;
      }
    }

    const uniqueKey =
      matching?.uniqueKey ?? createKeyIntento(clientIdText);

    const payload: AccountMovementData = matching
      ? matching.payload
      : { ...payloadBase, uniqueKey };

    // Se persiste el intento ANTES de enviar: si la respuesta se
    // pierde, queda la clave y el payload exactos para reintentar.
    savePending({
      uniqueKey,
      clientId: clientIdText,
      payload,
      createdIn: new Date().toISOString(),
    });
    reloadPending();

    sendingRef.current = true;
    setSending(true);

    try {
      const result = await registerMovementAccount(payload);

      // Confirmación del servidor (201 o 200 yaAplicado).
      removePending(uniqueKey);
      asegurarMirrorLocal(payload);
      setAmount("");
      setTypeMessage("success");
      setMessage(
        result.alreadyApplied
          ? "El pago ya estaba registrado: no se duplicó."
          : "Pago registrado correctamente.",
      );
      await refrescarMovements();
      reloadPending();
    } catch (errorApi) {
      const code = errorApi instanceof Error ? errorApi.message : "";
      const detail = errorApi instanceof ErrorAccounts ? errorApi.detail : undefined;

      if (code === "CONEXION" || code === "SIN-CONFIRMACION") {
        // Resultado desconocido: el intento queda pendiente con la
        // misma clave; el espejo local evita perder el cobro. NO se
        // afirma que MongoDB guardó nada.
        asegurarMirrorLocal(payload);
        setTypeMessage("warning");
        setMessage(
          "No se pudo confirmar el pago con el servidor. Quedó pendiente de sincronización: reintentá cuando haya conexión.",
        );
        await refrescarMovements();
        reloadPending();
      } else if (code === "CLAVE-UNICA-CONFLICTO") {
        const existing =
          errorApi instanceof ErrorAccounts ? errorApi.movement : null;

        if (existing && movementMatchesWithPayload(existing, payload)) {
          // Mismo intento y mismo contenido: reconciliar sin duplicar.
          removePending(uniqueKey);
          asegurarMirrorLocal(payload);
          setAmount("");
          setTypeMessage("success");
          setMessage("El pago ya estaba registrado: no se duplicó.");
          await refrescarMovements();
          reloadPending();
        } else {
          // Contenido distinto: se informa y se preservan los datos
          // (formulario + pendiente) para su revisión.
          setTypeMessage("warning");
          setMessage(
            "Conflicto: ya existe un movimiento con esta clave pero con datos distintos. Revisá el cobro pendiente antes de reintentar.",
          );
          reloadPending();
        }
      } else if (code === "VALIDACION") {
        // Rechazo definitivo: no se guardó nada; se retira el
        // intento (y su copia local, si la había) para no bloquear los
        // próximos cobros ni descontar un pago que no existe.
        removePending(uniqueKey);
        withdrawMirrorLocal(uniqueKey);
        await refrescarMovements();
        setTypeMessage("warning");
        setMessage(detail ?? "Los datos del pago no son válidos para el servidor.");
        reloadPending();
      } else {
        // SIN-SESION / SIN-PERMISO / ERROR-SERVIDOR: sin
        // confirmación. Se conserva el pendiente para reintentar.
        setTypeMessage("warning");
        setMessage(
          code === "SIN-SESION"
            ? "Tu sesión expiró: iniciá sesión de nuevo y reintentá el cobro pendiente."
            : code === "SIN-PERMISO"
              ? "No tenés permisos para registrar cobros."
              : (detail ??
                "No se pudo registrar el pago. Quedó pendiente de reintentar."),
        );
        reloadPending();
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  if (!client) {
    return (
      <Container className="py-4">
        <Alert variant="warning">No se encontró el cliente.</Alert>
        <Button onClick={returnASales}>
          Volver a Ventas
        </Button>
      </Container>
    );
  }

  return (
    <Container className="py-4">
      <Button
        variant="outline-primary"
        className="mb-3"
        onClick={returnASales}
      >
        ← Volver a Ventas
      </Button>

      <h1 className="h3">Deuda del cliente</h1>
      <p className="text-muted">{client.name}</p>

      {paymentsOutdated && (
        <Alert variant="warning">
          No se pudieron cargar los pagos del servidor. El saldo se calcula
          sólo con los datos de este dispositivo y puede estar
          desactualizado.
        </Alert>
      )}

      {message && <Alert variant={typeMessage}>{message}</Alert>}

      {pending.length > 0 && (
        <Alert variant="warning">
          <strong>
            {pending.length === 1
              ? "Hay 1 cobro pendiente de sincronización."
              : `Hay ${pending.length} cobros pendientes de sincronización.`}
          </strong>{" "}
          No se confirmó con el servidor: la clave y los datos quedaron
          guardados para reintentar sin riesgo de duplicar.
          <div className="mt-2 d-flex gap-2">
            <Button
              size="sm"
              variant="outline-warning"
              onClick={() => void retryPending()}
              disabled={sending}
            >
              {sending ? "Enviando..." : "Reintentar ahora"}
            </Button>
            <Button
              size="sm"
              variant="outline-secondary"
              onClick={discardPending}
              disabled={sending}
            >
              Descartar
            </Button>
          </div>
        </Alert>
      )}

      <Card className="mb-4">
        <Card.Body>
          <dl className="cifras mb-0">
            <div>
              <dt>Saldo pendiente</dt>
              <dd className={balance > 0 ? "debe" : "favor"}>
                {formatPrice(balance)}
              </dd>
            </div>
            <div>
              <dt>Total de deudas registradas</dt>
              <dd>{formatPrice(totalDebt)}</dd>
            </div>
            <div>
              <dt>Total de pagos registrados</dt>
              <dd>{formatPrice(totalPaid)}</dd>
            </div>
          </dl>

          {missing > 0 && (
            <div className="text-muted mt-3">
              Incluye {formatPrice(missing)} de ventas fiadas que todavía
              no tienen movimiento de deuda registrado.
            </div>
          )}
        </Card.Body>
      </Card>

      {balance > 0 ? (
        <Card className="mb-4">
          <Card.Body>
            <h2 className="h5">Registrar un pago</h2>

            <Form onSubmit={(event) => void registerPayment(event)}>
              <Form.Group className="mb-3">
                <Form.Label>Importe del pago</Form.Label>
                <Form.Control
                  type="number"
                  min="0.01"
                  max={balance}
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  required
                  disabled={sending}
                />
              </Form.Group>

              <OptionsBig<"efectivo" | "transferencia">
                title="Medio de pago"
                value={paymentMethod}
                onChange={setPaymentMethod}
                disabled={sending}
                options={[
                  { value: "efectivo", text: "Efectivo" },
                  { value: "transferencia", text: "Transferencia" },
                ]}
              />

              <Button
                type="submit"
                variant="warning"
                size="lg"
                disabled={sending}
              >
                {sending ? "Guardando..." : "Guardar pago"}
              </Button>
            </Form>
          </Card.Body>
        </Card>
      ) : (
        <Alert variant="success">
          Este cliente no tiene deuda pendiente.
        </Alert>
      )}

      <Card>
        <Card.Body>
          <h2 className="h5">Movimientos de cuenta</h2>

          {movements.length === 0 ? (
            <p className="text-muted mb-0">
              Todavía no hay movimientos registrados.
            </p>
          ) : (
            <div className="movimientos-lista">
              {[...movements]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((movement) => (
                  <div key={movement.id} className="movimiento-tarjeta">
                    <div className="movimiento-info">
                      <span className="movimiento-fecha">
                        {movement.date}
                      </span>
                      <strong>
                        {movement.type === "deuda"
                          ? "Deuda"
                          : movement.type === "pago"
                            ? "Pago de deuda"
                            : "Venta cobrada"}
                      </strong>
                      <span className="movimiento-detalle">
                        {movement.description}
                        {movement.type !== "deuda" &&
                          ` · ${movement.paymentMethod}`}
                      </span>
                    </div>

                    <span
                      className={`movimiento-importe ${movement.type === "deuda" ? "debe" : "favor"}`}
                    >
                      {formatPrice(movement.amount)}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </Card.Body>
      </Card>
    </Container>
  );
}

export default CollectDebt;
