import { useEffect, useRef, useState, type FormEvent } from "react";
import { Alert, Button, Card, Container, Form } from "react-bootstrap";
import AccountStatement from "../../../shared/components/AccountStatement";
import MoneyInput from "../../../shared/components/MoneyInput";
import AliasPicker from "../../transfers/components/AliasPicker";
import { clientStatement } from "../utils/clientStatement";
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

function createKeyIntento(clientId: string): string {
  const uuid =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

  return `pago-${clientId}-${uuid}`;
}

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
    a.transferAlias === b.transferAlias &&
    a.description === b.description
  );
}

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
    (doc.transferAlias ?? undefined) === (payload.transferAlias ?? undefined) &&
    doc.description.trim() === payload.description.trim()
  );
}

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
      transferAlias: payload.transferAlias,
      description: payload.description,
      reference: key,
    };

    saveList(ACCOUNTS_KEY, [...locals, mirror]);
  } catch {
  }
}

function withdrawMirrorLocal(uniqueKey: string): void {
  try {
    const locals = loadAccounts().filter(
      (movement) =>
        movement.reference !== uniqueKey && movement.id !== uniqueKey,
    );
    saveList(ACCOUNTS_KEY, locals);
  } catch {
  }
}

type ResultReconciliacion = {
  hadChanges: boolean;
  synced: number;
  conflicts: number;
  rejected: number;
};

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
        removePending(pending.uniqueKey);
        withdrawMirrorLocal(pending.uniqueKey);
        result.hadChanges = true;
        result.rejected += 1;
      }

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
  const [transferAlias, setTransferAlias] = useState("");
  const [message, setMessage] = useState("");
  const [typeMessage, setTypeMessage] = useState<
    "success" | "warning"
  >("success");

  const [sending, setSending] = useState(false);

  const [paymentsOutdated, setPaymentsOutdated] = useState(false);
  const sendingRef = useRef(false);

  const [pending, setPending] = useState<PendingCollection[]>(() =>
    pendingOfClient(id),
  );

  function reloadPending() {
    setPending(pendingOfClient(id));
  }

  async function refrescarMovements(): Promise<void> {
    const locals = loadAccounts().filter(
      (movement) => String(movement.clientId) === id,
    );

    try {
      const api = await getMovementsByClient(id);
      setMovements(mergeMovements(api, locals));
      setPaymentsOutdated(false);
    } catch {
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
      });

    return () => {
      live = false;
    };
  }, [id]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const { balance } = breakdownDebtClient(visits, movements, id);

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

    if (sendingRef.current) return;

    const clientIdText = String(client.id);

    const payment = Number(amount);

    if (!Number.isFinite(payment) || payment <= 0) {
      setTypeMessage("warning");
      setMessage("Ingresá un importe mayor que cero.");
      return;
    }

    if (paymentMethod === "transferencia" && !transferAlias) {
      setTypeMessage("warning");
      setMessage("Elegí a qué alias transfirió, o agendá uno.");
      return;
    }

    const payloadBase = {
      clientId: clientIdText,
      date: getDateLocal(),
      type: "pago" as const,
      amount: payment,
      paymentMethod,
      transferAlias:
        paymentMethod === "transferencia" ? transferAlias : undefined,
      description: `Pago de deuda mediante ${paymentMethod}`,
    };

    const pendingClient = pendingOfClient(clientIdText);
    const matching = pendingClient.find((pending) =>
      payloadMatches(pending.payload, {
        ...payloadBase,
        uniqueKey: pending.uniqueKey,
      }),
    );

    if (pendingClient.length > 0 && !matching) {
      setTypeMessage("warning");
      setMessage(
        "Hay un cobro pendiente para este cliente. Reintentá o descartalo antes de registrar otro cobro.",
      );
      reloadPending();
      return;
    }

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
          removePending(uniqueKey);
          asegurarMirrorLocal(payload);
          setAmount("");
          setTypeMessage("success");
          setMessage("El pago ya estaba registrado: no se duplicó.");
          await refrescarMovements();
          reloadPending();
        } else {
          setTypeMessage("warning");
          setMessage(
            "Conflicto: ya existe un movimiento con esta clave pero con datos distintos. Revisá el cobro pendiente antes de reintentar.",
          );
          reloadPending();
        }
      } else if (code === "VALIDACION") {
        removePending(uniqueKey);
        withdrawMirrorLocal(uniqueKey);
        await refrescarMovements();
        setTypeMessage("warning");
        setMessage(detail ?? "Los datos del pago no son válidos para el servidor.");
        reloadPending();
      } else {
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

      <h1 className="h3">Cuenta corriente</h1>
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
          </dl>
        </Card.Body>
      </Card>

      {balance > 0 ? (
        <Card className="mb-4">
          <Card.Body>
            <h2 className="h5">Registrar un pago</h2>

            <Form onSubmit={(event) => void registerPayment(event)}>
              <Form.Group className="mb-3">
                <Form.Label>Importe del pago</Form.Label>
                <MoneyInput
                  value={amount}
                  onChange={setAmount}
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

              {paymentMethod === "transferencia" && (
                <AliasPicker
                  value={transferAlias}
                  onChange={setTransferAlias}
                  disabled={sending}
                />
              )}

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
          <h2 className="h5">Movimientos</h2>
          <AccountStatement
            name={client.name}
            phone={client.phone}
            balanceLabel="Saldo pendiente"
            statement={clientStatement(visits, movements)}
          />
        </Card.Body>
      </Card>
    </Container>
  );
}

export default CollectDebt;
