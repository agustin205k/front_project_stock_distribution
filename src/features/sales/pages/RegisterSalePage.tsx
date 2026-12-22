
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Alert, Badge, Button, Card, Container, Form } from "react-bootstrap";
import MoneyInput from "../../../shared/components/MoneyInput";
import { CONTAINERS, containerOf } from "../../../shared/utils/containers";
import AliasPicker from "../../transfers/components/AliasPicker";
import CardQuantity from "../../../shared/components/QuantityCard";
import OptionsBig from "../../../shared/components/BigOptions";
import { chooseDrawing } from "../../../shared/utils/drawings";
import { useAssetsProducts, useImagesProducts } from "../../../shared/utils/productImages";
import { DAYS_OF__WEEK } from "../../../shared/utils/days";
import { signatureOfDelivery } from "../../delivery/utils/deliverySync";
import { useLocation, useNavigate, useParams } from "react-router";
import {
  adaptSaleAVisit,
  loadClients,
  loadProducts,
  loadVisits,
  loadAccounts,
  saveList,
  getDateLocal,
  formatPrice,
  keyVisit,
  combineVisits,
  mirrorClients,
  VISITS_KEY,
  ACCOUNTS_KEY,
  type Client,
  type ProductDelivery,
  type Visit,
  type AccountMovement,
  type Day,
  type PaymentMethod,
  type VisitStatus,
  type VisitType,
} from "../utils/salesStorage";
import {
  createSale,
  updateSale,
  updateSpecialPrices,
  getClient,
  getSalesByClient,
  ErrorSale,
  type ClientApi,
  type CreateSaleData,
  type ReturnedContainers,
  type SaleApi,
} from "../../../shared/api/api";

type StatusNavegacion = {
  clientId?: string | number;
  deliveryDay?: Day;
  dateDelivery?: string;
  integrated?: boolean;
  search?: string;
  modeClientsSpecial?: boolean;
};

// En localStorage conviven ids numéricos (legados) y ObjectIds string.
type ClientSale = Omit<Client, "id"> & { id: string | number };

type VisitSale = Omit<Visit, "clienteId"> & {
  clientId: string | number;
};

type MovementSale = Omit<AccountMovement, "clienteId"> & {
  clientId: string | number;
};

function searchClientLocal(
  clientId: string | undefined,
): ClientSale | null {
  if (!clientId) return null;

  return (
    loadClients().find((item) => String(item.id) === clientId) ?? null
  );
}

function adaptClientApi(clientApi: ClientApi): ClientSale {
  return {
    id: clientApi._id,
    name: clientApi.name,
    phone: clientApi.phone,
    address: clientApi.address,
    usualDay: clientApi.usualDay,
    specialPrices: clientApi.specialPrices,
    sodaContainers: clientApi.sodaContainers,
    containers12L: clientApi.containers12L,
    containers20L: clientApi.containers20L,
  };
}

// Firma del reparto: misma fórmula que usa el backend y Ventas.

// Visitas de este cliente en este reparto (misma clave que el backend).
function visitsOfDelivery(
  list: Visit[],
  clientId: string,
  date: string,
  deliverySignature: string,
): VisitSale[] {
  return list.filter(
    (visit) =>
      String(visit.clientId) === clientId &&
      visit.date === date &&
      visit.deliverySignature === deliverySignature,
  );
}

// Un UUID por intento de guardado: si el request se reintenta, el
// backend devuelve la venta que ya creó en lugar de duplicarla.
function createRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `solicitud-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function nameVisitStatus(status: VisitStatus): string {
  if (status === "compro") return "Compró";
  if (status === "no-compro") return "No compró";
  if (status === "no-domicilio") return "No estaba en el domicilio";
  return "Repasar más tarde";
}

function messageErrorClient(code: string): string {
  if (code === "CONEXION") return "No se pudo conectar con el servidor.";
  if (code === "CLIENTE-NO-ENCONTRADO") return "No se encontró el cliente.";
  if (code === "ERROR-SERVIDOR") return "No se pudo cargar el cliente.";
  return code || "No se pudo cargar el cliente.";
}

function messageErrorSaved(code: string, detail?: string): string {
  if (code === "CONEXION")
    return "No se pudo confirmar con el servidor. Tocá Guardar de nuevo: la venta no se duplica.";
  if (code === "VENTA-DUPLICADA")
    return "Este cliente ya tiene una visita registrada en este reparto.";
  if (code === "VISITA-PENDIENTE-DE-ACTUALIZAR")
    return "Este cliente ya tiene una visita sin comprar en este reparto. Se cargó esa visita para actualizarla: ajustá los datos y guardá de nuevo.";
  if (code === "VENTA-COMPRO-NO-EDITABLE")
    return "No se puede modificar una visita con compra cerrada. Registrá una venta nueva.";
  if (code === "VENTA-NOT-FOUND")
    return "Esa visita ya no existe. Volvé a intentarlo.";
  if (code === "ERROR-SERVIDOR")
    return "No se pudo guardar la venta. Probá de nuevo.";
  return detail || code || "No se pudo guardar la venta.";
}

// Si el primer intento se guardó pero la respuesta se perdió, el servidor
// devuelve esa venta: puede no tener los datos que se cambiaron después.
function matchesSent(sale: SaleApi, data: CreateSaleData): boolean {
  return (
    sale.status === data.status &&
    (data.status !== "compro" || sale.paymentMethod === data.paymentMethod) &&
    (sale.transferAlias ?? "") === (data.transferAlias ?? "") &&
    CONTAINERS.every(
      ({ field }) =>
        (sale.returnedContainers?.[field] ?? 0) ===
        (data.returnedContainers?.[field] ?? 0),
    ) &&
    sale.products.length === data.products.length &&
    data.products.every((sent) =>
      sale.products.some(
        (saved) =>
          String(saved.productId) === sent.productId &&
          saved.quantity === sent.quantity,
      ),
    )
  );
}

const NO_CONTAINERS: ReturnedContainers = {
  sodaContainers: 0,
  containers12L: 0,
  containers20L: 0,
};

function RegisterSale() {
  const { clientId } = useParams();
  const imageOf = useImagesProducts();
  const assetOf = useAssetsProducts();
  const navigate = useNavigate();
  const location = useLocation();

  const statusPrevious = (location.state ?? {}) as StatusNavegacion;

  const [client, setClient] = useState<ClientSale | null>(() =>
    searchClientLocal(clientId),
  );
  const [loadingClient, setLoadingClient] = useState(
    () => Boolean(clientId) && searchClientLocal(clientId) === null,
  );
  const [errorClient, setErrorClient] = useState("");
  const [saving, setSaving] = useState(false);

  const [products] = useState<ProductDelivery[]>(() => loadProducts());
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [status, setStatus] = useState<VisitStatus>("compro");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("efectivo");
  const [transferAlias, setTransferAlias] = useState("");
  // Una compra se carga en dos pasos: lo que se vende y los envases que
  // devuelve el cliente.
  const [step, setStep] = useState<"venta" | "envases">("venta");
  const [returned, setReturned] = useState(NO_CONTAINERS);
  // Edición del precio especial de un producto (un producto a la vez).
  const [editingPrice, setEditingPrice] = useState<string | null>(null);
  const [priceNew, setPriceNew] = useState("");
  const [savingPrice, setSavingPrice] = useState(false);
  const [message, setMessage] = useState("");

  // Visitas de este cliente en este reparto (para editar o agregar otra).
  const [visitsDelivery, setVisitsDelivery] = useState<VisitSale[]>([]);
  const [visitAEdit, setVisitAEdit] = useState<VisitSale | null>(
    null,
  );
  // Un UUID por intento de guardado (idempotencia en el backend).
  const [requestId, setRequestId] = useState(createRequestId);
  const prefillVisit = useRef(false);

  const dateVisit = statusPrevious.dateDelivery ?? getDateLocal();
  const signatureDelivery = signatureOfDelivery(products);

  useEffect(() => {
    if (client || !clientId) return;

    let active = true;

    getClient(clientId)
      .then((clientApi) => {
        if (!active) return;
        setClient(adaptClientApi(clientApi));
        setErrorClient("");
      })
      .catch((error: Error) => {
        if (!active) return;
        setErrorClient(messageErrorClient(error.message));
      })
      .finally(() => {
        if (active) setLoadingClient(false);
      });

    return () => {
      active = false;
    };
  }, [client, clientId]);

  // Visitas que ya existen de este cliente en este reparto.
  // Si hay una sin comprar (repasar / no estaba / no compró), la
  // pantalla pasa en modo edición: se actualiza esa misma visita.
  useEffect(() => {
    if (!clientId) return;

    let active = true;

    function apply(list: VisitSale[]) {
      if (!active) return;

      setVisitsDelivery(list);

      const pending = list.find(
        (visit) => visit.status !== "compro",
      );

      if (pending && !prefillVisit.current) {
        prefillVisit.current = true;
        setVisitAEdit(pending);
        setStatus(pending.status);
      }
    }

    apply(
      visitsOfDelivery(loadVisits(), clientId, dateVisit, signatureDelivery),
    );

    getSalesByClient(clientId)
      .then((salesApi) => {
        if (!active) return;

        const remote = visitsOfDelivery(
          salesApi.map(adaptSaleAVisit),
          clientId,
          dateVisit,
          signatureDelivery,
        );

        apply(
          combineVisits(
            visitsOfDelivery(
              loadVisits(),
              clientId,
              dateVisit,
              signatureDelivery,
            ),
            remote,
          ),
        );
      })
      .catch(() => {
        // Sin respuesta del servidor: se conserva el espejo local.
      });

    return () => {
      active = false;
    };
  }, [clientId, dateVisit, signatureDelivery]);

  // Si el backend rechazó la creación porque ya había una visita
  // pendiente, se carga esa visita para poder actualizarla.
  function reloadVisitPending() {
    setStep("venta");
    if (!clientId) return;

    getSalesByClient(clientId)
      .then((salesApi) => {
        const remote = visitsOfDelivery(
          salesApi.map(adaptSaleAVisit),
          clientId,
          dateVisit,
          signatureDelivery,
        );

        const combined = combineVisits(
          visitsOfDelivery(
            loadVisits(),
            clientId,
            dateVisit,
            signatureDelivery,
          ),
          remote,
        );

        setVisitsDelivery(combined);

        const pending = combined.find(
          (visit) => visit.status !== "compro",
        );

        if (pending) {
          setVisitAEdit(pending);
          setStatus(pending.status);
        }
      })
      .catch(() => {
        // Sin respuesta del servidor: queda el aviso en pantalla.
      });
  }

  function routeOfReturn(): string {
    return statusPrevious.integrated ? "/delivery" : "/sales";
  }

  function returnASales() {
    navigate(routeOfReturn(), {
      state: {
        ...statusPrevious,
        clientId: client?.id ?? clientId,
      } satisfies StatusNavegacion,
    });
  }

  function changeQuantity(productId: string, value: string) {
    const quantity = Math.max(0, Number(value) || 0);

    setQuantities((current) => ({
      ...current,
      [productId]: quantity,
    }));
  }

  function openPrice(productId: string, priceCurrent: number) {
    setEditingPrice(productId);
    setPriceNew(String(priceCurrent));
    setMessage("");
  }

  // Guarda (o quita, con null) el precio especial de este cliente para un
  // producto. Queda guardado en el cliente: las próximas ventas lo usan
  // solas hasta que se lo quite. Se guarda ANTES de la venta porque el
  // servidor calcula el total con el precio que tiene el cliente.
  async function saveSpecialPrice(
    productId: string,
    price: number | null,
  ) {
    if (!client || savingPrice) return;

    const fresh = { ...client.specialPrices };

    if (price === null) {
      delete fresh[productId];
    } else {
      fresh[productId] = price;
    }

    setSavingPrice(true);
    setMessage("");

    try {
      const saved = await updateSpecialPrices(
        String(client.id),
        fresh,
      );
      const updated = { ...client, specialPrices: saved };

      setClient(updated);
      mirrorClients([{ ...updated, id: String(updated.id) }]);
      setEditingPrice(null);
      setMessage(
        price === null
          ? "Precio especial quitado correctamente: vuelve al precio general."
          : "Precio especial guardado correctamente para este cliente.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error && error.message === "CONEXION"
          ? "No se pudo conectar con el servidor: el precio no se guardó."
          : "No se pudo guardar el precio especial.",
      );
    } finally {
      setSavingPrice(false);
    }
  }

  function applyPrice(productId: string) {
    const value = Number(priceNew);

    if (!Number.isFinite(value) || value <= 0) {
      setMessage("El precio especial tiene que ser mayor a cero.");
      return;
    }

    void saveSpecialPrice(productId, value);
  }

  async function saveSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    setMessage("");

    if (!client) {
      setMessage("No se encontró el cliente.");
      return;
    }

    if (products.length === 0) {
      setMessage("No hay reparto activo. Iniciá un reparto.");
      return;
    }

    const date = dateVisit;
    const days: Day[] = [...DAYS_OF__WEEK];

    const nameDay = new Intl.DateTimeFormat("es-AR", {
      weekday: "long",
    }).format(new Date(`${date}T12:00:00`));

    const dayVisit =
      days.find(
        (day) => day.toLocaleLowerCase() === nameDay.toLocaleLowerCase(),
      ) ?? client.usualDay;

    const dayActive = statusPrevious.deliveryDay ?? dayVisit;
    const visitType: VisitType =
      client.usualDay === dayActive ? "Habitual" : "Especial";

    const visitsPrevious = loadVisits();

    if (
      status === "compro" &&
      !products.some((product) => (quantities[product.productId] ?? 0) > 0)
    ) {
      setMessage("Ingresá al menos una cantidad para registrar la venta.");
      return;
    }

    for (const product of products) {
      const quantity = quantities[product.productId] ?? 0;

      if (!Number.isInteger(quantity) || quantity < 0) {
        setMessage(`La cantidad de ${product.name} no es válida.`);
        return;
      }

      // Se descuenta lo que ya se vendió en este reparto (de cualquier
      // cliente, incluido este: puede haber una compra anterior).
      const soldInDelivery = visitsPrevious
        .filter(
          (visit) =>
            visit.date === date &&
            visit.deliverySignature === signatureDelivery &&
            visit.status === "compro",
        )
        .reduce(
          (total, visit) =>
            total + (visit.quantities[product.productId] ?? 0),
          0,
        );

      const available = product.outgoing - soldInDelivery;

      if (status === "compro" && quantity > available) {
        setMessage(
          `No hay suficiente ${product.name}. Disponible: ${Math.max(0, available)}.`,
        );
        return;
      }
    }

    if (status === "compro" && step === "venta") {
      if (paymentMethod === "transferencia" && !transferAlias) {
        setMessage("Elegí a qué alias transfirió, o agendá uno.");
        return;
      }

      setStep("envases");
      return;
    }

    const total = products.reduce((sum, product) => {
      const quantity = quantities[product.productId] ?? 0;
      const price =
        client.specialPrices[product.productId] ?? product.price;

      return sum + quantity * price;
    }, 0);

    // El pago es automático: efectivo y transferencia cancelan el total y
    // fiado deja todo a deber (el cobro se registra después en "Cobrar
    // deuda"). El backend aplica la misma regla.
    const payment = status === "compro" && paymentMethod !== "fiado" ? total : 0;

    const productsSale =
      status === "compro"
        ? products
            .map((product) => ({
              productId: product.productId,
              quantity: quantities[product.productId] ?? 0,
            }))
            .filter((item) => item.quantity > 0)
        : [];

    const data: CreateSaleData = {
      clientId: String(client.id),
      date,
      // Día del reparto (no el día de la semana de la fecha ni el habitual
      // del cliente): así una venta a un cliente especial queda en el
      // mismo día que el resto de su reparto.
      day: dayActive,
      type: visitType,
      deliverySignature: signatureDelivery,
      status,
      products: productsSale,
      paymentMethod: status === "compro" ? paymentMethod : undefined,
      initialPayment: status === "compro" ? payment : undefined,
      transferAlias:
        status === "compro" && paymentMethod === "transferencia"
          ? transferAlias
          : undefined,
      returnedContainers: status === "compro" ? returned : undefined,
    };

    const modeEdition = visitAEdit !== null;

    if (modeEdition && !visitAEdit?._id) {
      setMessage(
        "No se pudo identificar la visita existente de este reparto. Volvé a intentarlo cuando el servidor responda.",
      );
      return;
    }

    setSaving(true);

    try {
      // Si hay una visita pendiente se actualiza esa misma; si no,
      // se crea una venta nueva (puede ser la segunda del reparto).
      const sale =
        modeEdition && visitAEdit
          ? await updateSale(String(visitAEdit._id), data)
          : await createSale({ ...data, requestId });

      const newVisit = adaptSaleAVisit(sale);

      try {
        const locals = loadVisits();
        const keyNew = keyVisit(newVisit);

        // Se reemplaza sólo la visita guardada: las demás se conservan.
        const kept = locals.filter(
          (visit) => keyVisit(visit) !== keyNew,
        );

        saveList(VISITS_KEY, [...kept, newVisit]);

        if (sale.status === "compro") {
          const movements: MovementSale[] = loadAccounts();
          const newMovements: MovementSale[] = [];

          // Una referencia por venta: así dos compras del mismo reparto
          // no comparten ids de movimiento en la cuenta.
          const referenceBase = `${sale.clientId}-${sale.date}-${sale.deliverySignature}`;
          const reference = sale._id
            ? `${referenceBase}-${sale._id}`
            : referenceBase;

          const paymentSale = sale.initialPayment;
          const methodSale = sale.paymentMethod;

          if (
            (methodSale === "efectivo" || methodSale === "transferencia") &&
            paymentSale > 0
          ) {
            newMovements.push({
              id: `${reference}-cobrado`,
              clientId: sale.clientId,
              date: sale.date,
              type: "venta-cobrada",
              amount: paymentSale,
              paymentMethod: methodSale,
              description: `Venta pagada por ${methodSale}`,
              reference,
            });
          }

          if (methodSale === "fiado" && paymentSale > 0) {
            newMovements.push({
              id: `${reference}-inicial`,
              clientId: sale.clientId,
              date: sale.date,
              type: "venta-cobrada",
              amount: paymentSale,
              paymentMethod: "efectivo",
              description: "Pago inicial de venta fiada",
              reference,
            });
          }

          const debt = sale.total - paymentSale;

          if (debt > 0) {
            newMovements.push({
              id: `${reference}-deuda`,
              clientId: sale.clientId,
              date: sale.date,
              type: "deuda",
              amount: debt,
              paymentMethod: "efectivo",
              description: `Deuda por venta del ${sale.date}`,
              reference,
            });
          }

          // Nunca se duplica un movimiento que ya exista.
          const idsExistentes = new Set(
            movements.map((movement) => movement.id),
          );
          const toAdd = newMovements.filter(
            (movement) => !idsExistentes.has(movement.id),
          );

          saveList(ACCOUNTS_KEY, [...movements, ...toAdd]);
        }
      } catch {
        // Si el espejo falla, la venta ya quedó guardada en el servidor.
      }

      if (!modeEdition && !matchesSent(sale, data)) {
        setRequestId(createRequestId());
        setQuantities({});
        setMessage(
          `El intento anterior sí se había guardado, por ${formatPrice(sale.total)} y con otros datos. Tus últimos cambios no se guardaron: revisá la cuenta corriente del cliente.`,
        );
        setSaving(false);
        reloadVisitPending();
        return;
      }

      navigate(routeOfReturn(), {
        state: {
          ...statusPrevious,
          clientId: client.id,
        } satisfies StatusNavegacion,
      });
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      const detail = error instanceof ErrorSale ? error.detail : undefined;

      setMessage(messageErrorSaved(code, detail));
      setSaving(false);

      // El backend detectó una visita sin comprar: se carga para
      // que la pantalla pase en modo edición.
      if (code === "VISITA-PENDIENTE-DE-ACTUALIZAR") {
        reloadVisitPending();
      }

      // El intento anterior ya se había guardado con otros datos: se empieza
      // una venta nueva, porque con la misma clave se rechazaría siempre.
      if (code === "SOLICITUD-ID-CONFLICTO") {
        setRequestId(createRequestId());
        setQuantities({});
        reloadVisitPending();
      }
    }
  }

  if (!client) {
    return (
      <Container className="py-4">
        <Alert variant={loadingClient ? "info" : "warning"}>
          {loadingClient
            ? "Cargando cliente..."
            : errorClient || "No se encontró el cliente."}
        </Alert>
        <Button onClick={returnASales}>Volver a Ventas</Button>
      </Container>
    );
  }

  const saleTotalCurrent = products.reduce((sum, product) => {
    const price =
      client.specialPrices[product.productId] ?? product.price;

    return sum + (quantities[product.productId] ?? 0) * price;
  }, 0);

  const inContainers = status === "compro" && step === "envases";
  const taken = (field: keyof ReturnedContainers) =>
    products
      .filter(
        (product) =>
          containerOf(
            assetOf(product.productId, product.name),
            product.name,
          ) === field,
      )
      .reduce(
        (sum, product) => sum + (quantities[product.productId] ?? 0),
        0,
      );

  const purchasesPrevias = visitsDelivery.filter(
    (visit) => visit.status === "compro",
  );
  const totalPrevious = purchasesPrevias.reduce(
    (sum, visit) => sum + (Number(visit.total) || 0),
    0,
  );

  return (
    <Container className="py-4">
      <Button
        variant="outline-primary"
        className="mb-3"
        onClick={returnASales}
      >
        ← Volver a Ventas
      </Button>

      <h1 className="h3">
        {visitAEdit ? "Actualizar visita" : "Registrar visita"}
      </h1>
      <p className="text-muted">{client.name}</p>

      {message && (
        <Alert
          variant={
            message.includes("correctamente") ? "success" : "warning"
          }
        >
          {message}
        </Alert>
      )}

      {visitAEdit && (
        <Alert variant="info">
          Este cliente ya tiene una visita en este reparto (
          <strong>{nameVisitStatus(visitAEdit.status)}</strong>). Al
          guardar se actualiza esa misma visita.
        </Alert>
      )}

      {!visitAEdit && purchasesPrevias.length > 0 && (
        <Alert variant="info">
          Este cliente ya{" "}
          {purchasesPrevias.length === 1
            ? "registró una compra"
            : `registró ${purchasesPrevias.length} compras`}{" "}
          en este reparto por {formatPrice(totalPrevious)}. Al guardar se
          agrega una venta nueva.
        </Alert>
      )}

      {products.length === 0 && (
        <Alert variant="warning">
          No hay reparto activo. Iniciá un reparto.
        </Alert>
      )}

      <Card>
        <Card.Body>
          <Form onSubmit={saveSale}>
            {inContainers && (
              <>
                <h2 className="h5">¿Cuántos envases vacíos devuelve?</h2>
                <div className="tarjetas-grilla">
                  {CONTAINERS.map(({ field, name, drawing }) => (
                    <CardQuantity
                      key={field}
                      title={name}
                      subtitle={`Se lleva ${taken(field)} · tenía ${client[field] ?? 0}`}
                      drawing={drawing}
                      empty
                      value={returned[field]}
                      onChange={(quantity) =>
                        setReturned((current) => ({
                          ...current,
                          [field]: Math.floor(quantity),
                        }))
                      }
                    />
                  ))}
                </div>
              </>
            )}

            {!inContainers && (
            <OptionsBig<VisitStatus>
              title="Resultado de la visita"
              value={status}
              onChange={setStatus}
              options={[
                { value: "compro", text: "Compró" },
                { value: "no-compro", text: "No compró" },
                { value: "no-domicilio", text: "No estaba en el domicilio" },
                { value: "repasar", text: "Repasar más tarde" },
              ]}
            />
            )}

            {status === "compro" && !inContainers && (
              <>
                <h2 className="h5 mt-4">Productos vendidos</h2>

                <div className="tarjetas-grilla">
                  {products.map((product) => {
                    const price =
                      client.specialPrices[product.productId] ??
                      product.price;
                    const quantity = quantities[product.productId] ?? 0;
                    const hasSpecial =
                      client.specialPrices[product.productId] !==
                      undefined;

                    return (
                      <CardQuantity
                        key={product.productId}
                        title={product.name}
                        subtitle={`${formatPrice(price)} · salida: ${product.outgoing}`}
                        detail={
                          <>
                            {quantity > 0 && (
                              <div>
                                Subtotal:{" "}
                                <strong>
                                  {formatPrice(quantity * price)}
                                </strong>
                              </div>
                            )}

                            {editingPrice === product.productId ? (
                              <div className="precio-especial-edicion">
                                <MoneyInput
                                  value={priceNew}
                                  autoFocus
                                  aria-label={`Precio especial de ${product.name}`}
                                  onChange={setPriceNew}
                                  onEnter={() => applyPrice(product.productId)}
                                />

                                <div className="precio-especial-acciones">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="warning"
                                    disabled={savingPrice}
                                    onClick={() =>
                                      applyPrice(product.productId)
                                    }
                                  >
                                    Guardar
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline-secondary"
                                    disabled={savingPrice}
                                    onClick={() => setEditingPrice(null)}
                                  >
                                    Cancelar
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="precio-especial-acciones">
                                {hasSpecial && (
                                  <Badge bg="warning" text="dark">
                                    Precio especial
                                  </Badge>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline-secondary"
                                  disabled={savingPrice}
                                  onClick={() =>
                                    openPrice(product.productId, price)
                                  }
                                >
                                  {hasSpecial
                                    ? "Cambiar precio"
                                    : "Precio especial"}
                                </Button>
                                {hasSpecial && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline-danger"
                                    disabled={savingPrice}
                                    onClick={() =>
                                      void saveSpecialPrice(
                                        product.productId,
                                        null,
                                      )
                                    }
                                  >
                                    Quitar
                                  </Button>
                                )}
                              </div>
                            )}
                          </>
                        }
                        drawing={
                          assetOf(product.productId, product.name) ??
                          chooseDrawing(product.name)
                        }
                        imageUrl={imageOf(product.productId, product.name)}
                        value={quantity}
                        onChange={(fresh) =>
                          changeQuantity(product.productId, String(fresh))
                        }
                      />
                    );
                  })}
                </div>

                <div className="mt-3">
                  <OptionsBig<PaymentMethod>
                    title="Forma de pago"
                    value={paymentMethod}
                    onChange={setPaymentMethod}
                    options={[
                      { value: "efectivo", text: "Efectivo" },
                      { value: "transferencia", text: "Transferencia" },
                      { value: "fiado", text: "Fiado" },
                    ]}
                  />
                  {paymentMethod === "transferencia" && (
                    <AliasPicker
                      value={transferAlias}
                      onChange={setTransferAlias}
                      disabled={saving}
                    />
                  )}
                </div>
              </>
            )}

            <div className="barra-total">
              {status === "compro" ? (
                <div className="barra-total-monto">
                  <small>Total de esta venta</small>
                  <b>{formatPrice(saleTotalCurrent)}</b>
                </div>
              ) : (
                <div className="barra-total-monto" />
              )}

              <div className="d-flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant="warning"
                  size="lg"
                  disabled={saving}
                >
                  {saving
                    ? "Guardando..."
                    : inContainers
                      ? "Terminar compra"
                      : status === "compro"
                        ? "Seguir: envases"
                        : visitAEdit
                          ? "Actualizar visita"
                          : "Guardar visita"}
                </Button>

                <Button
                  type="button"
                  variant="outline-secondary"
                  size="lg"
                  onClick={() =>
                    inContainers ? setStep("venta") : returnASales()
                  }
                  disabled={saving}
                >
                  {inContainers ? "Volver" : "Cancelar"}
                </Button>
              </div>
            </div>
          </Form>
        </Card.Body>
      </Card>
    </Container>
  );
}

export default RegisterSale;
