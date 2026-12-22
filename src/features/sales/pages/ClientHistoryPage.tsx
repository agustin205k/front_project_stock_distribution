import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, Container } from "react-bootstrap";
import { useLocation, useNavigate, useParams } from "react-router";
import {
  API_URL,
  fetchAuth,
  getClosingsDelivery,
  getSalesByClient,
  textOfError,
  type SaleApi,
} from "../../../shared/api/api";
import {
  loadClients,
  loadProducts,
  loadVisits,
  formatPrice,
  readList,
  type Client,
  type Visit,
} from "../utils/salesStorage";

const DELIVERIES_KEY = "agua-y-soda-repartos";

type ProductHistory = {
  productId?: string | number;
  name?: string;
};

type DeliveryHistory = {
  items?: ProductHistory[];
};

function searchClientLocal(id: string): Client | null {
  if (!id) return null;

  return loadClients().find((item) => String(item.id) === id) ?? null;
}

function visitsLocals(id: string): Visit[] {
  if (!id) return [];

  return loadVisits().filter((visit) => String(visit.clientId) === id);
}

function sortVisits(visits: Visit[]): Visit[] {
  return [...visits].sort((a, b) => b.date.localeCompare(a.date));
}

function adaptSale(sale: SaleApi): Visit {
  const quantities: Record<string, number> = {};
  const subtotals: Record<string, number> = {};

  for (const product of sale.products) {
    quantities[product.productId] = product.quantity;
    subtotals[product.productId] = product.subtotal;
  }

  return {
    _id: sale._id,
    clientId: sale.clientId,
    date: sale.date,
    dayVisit: sale.day,
    visitType: sale.type,
    deliverySignature: sale.deliverySignature,
    status: sale.status,
    quantities,
    subtotals,
    total: sale.total,
    paymentMethod: sale.paymentMethod,
    initialPayment: sale.initialPayment,
    debtReference: sale.debtReference,
  };
}

function namesProductsLocals(): Record<string, string> {
  const names: Record<string, string> = {};

  for (const product of loadProducts()) {
    const key = String(product.productId);

    if (key && product.name) names[key] = product.name;
  }

  for (const delivery of readList<DeliveryHistory>(DELIVERIES_KEY)) {
    for (const product of delivery.items ?? []) {
      const key = String(product.productId ?? "");

      if (key && product.name && !names[key]) {
        names[key] = product.name;
      }
    }
  }

  return names;
}

function HistoryClient() {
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

  const [client] = useState<Client | null>(() => searchClientLocal(id));

  const [visits, setVisits] = useState<Visit[]>(() =>
    sortVisits(visitsLocals(id)),
  );

  const [names, setNames] = useState<Record<string, string>>(
    namesProductsLocals,
  );

  const [loadingVisits, setLoadingVisits] = useState(() => Boolean(id));
  const [errorVisits, setErrorVisits] = useState("");

  useEffect(() => {
    if (!id) return;

    let live = true;

    getSalesByClient(id)
      .then((salesApi) => {
        if (!live) return;

        setVisits(sortVisits(salesApi.map(adaptSale)));
        setErrorVisits("");
      })
      .catch((error: Error) => {
        if (!live) return;

        setErrorVisits(
          textOfError(error, "No se pudieron cargar las ventas."),
        );
      })
      .finally(() => {
        if (live) setLoadingVisits(false);
      });

    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => {
    let live = true;

    fetchAuth(`${API_URL}/products`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!live || !Array.isArray(data)) return;

        const products = data as Array<{ _id: string; name: string }>;

        setNames((current) => {
          const next = { ...current };

          for (const product of products) {
            const key = String(product._id);

            if (key && product.name) {
              next[key] = product.name;
            }
          }

          return next;
        });
      })
      .catch(() => {
        // Si la API no responde, se conservan los nombres locales.
      });

    return () => {
      live = false;
    };
  }, []);

  // Nombres que figuran en los cierres de reparto del servidor (sirven
  // para productos que ya no existen). No pisan los de la API de productos.
  useEffect(() => {
    let live = true;

    getClosingsDelivery()
      .then((closings) => {
        if (!live) return;

        setNames((current) => {
          const next = { ...current };

          for (const closing of closings) {
            for (const item of closing.items) {
              const key = String(item.productId);

              if (key && item.name && !next[key]) {
                next[key] = item.name;
              }
            }
          }

          return next;
        });
      })
      .catch(() => {
        // Si la API no responde, se conservan los nombres locales.
      });

    return () => {
      live = false;
    };
  }, []);

  function nameProduct(productId: string | number): string {
    const key = String(productId);

    return names[key] ?? `Producto ${key}`;
  }

  if (!client) {
    return (
      <Container className="py-4">
        <Alert variant="warning">
          No se encontró el cliente.
        </Alert>

        <Button onClick={returnASales}>
          Volver a Ventas
        </Button>
      </Container>
    );
  }

  function nameStatus(status: Visit["status"]) {
    switch (status) {
      case "compro":
        return "Compró";
      case "no-compro":
        return "No compró";
      case "no-domicilio":
        return "No estaba";
      case "repasar":
        return "Repasar";
    }
  }

  function colorStatus(status: Visit["status"]) {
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

  function detailProducts(visit: Visit) {
    if (visit.status !== "compro") {
      return "Sin venta";
    }

    const details = Object.entries(visit.quantities)
      .filter(([, quantity]) => quantity > 0)
      .map(([productId, quantity]) => `${nameProduct(productId)}: ${quantity}`);

    return details.length > 0
      ? details.join(" · ")
      : "Sin productos detallados";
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

      <h1 className="h3">Historial del cliente</h1>
      <p className="text-muted">{client.name}</p>

      <Card className="mb-4">
        <Card.Body>
          <dl className="cifras mb-0">
            <div>
              <dt>Visitas registradas</dt>
              <dd>{visits.length}</dd>
            </div>
            <div>
              <dt>Total vendido en las visitas registradas</dt>
              <dd>
                {formatPrice(
                  visits.reduce(
                    (total, visit) =>
                      total +
                      (visit.status === "compro" ? visit.total : 0),
                    0,
                  ),
                )}
              </dd>
            </div>
          </dl>
        </Card.Body>
      </Card>

      {loadingVisits && visits.length === 0 && (
        <Alert variant="info">
          Cargando ventas desde el servidor...
        </Alert>
      )}

      {errorVisits && (
        <Alert variant="warning">
          {errorVisits} Se muestran las ventas guardadas en este dispositivo.
        </Alert>
      )}

      {!loadingVisits && !errorVisits && visits.length === 0 && (
        <Alert variant="info">
          Este cliente todavía no tiene visitas registradas.
        </Alert>
      )}

      {visits.length > 0 && (
        <Card>
          <Card.Body>
            <div className="movimientos-lista">
              {visits.map((visit, index) => (
                <div
                  key={`${visit.date}-${visit.deliverySignature}-${index}`}
                  className="movimiento-tarjeta"
                >
                  <div className="movimiento-info">
                    <span className="movimiento-fecha">
                      {visit.date} · {visit.dayVisit}
                    </span>

                    <div>
                      <Badge bg={colorStatus(visit.status)}>
                        {nameStatus(visit.status)}
                      </Badge>
                    </div>

                    <span className="movimiento-detalle">
                      {detailProducts(visit)}
                    </span>

                    <span className="movimiento-detalle">
                      Pago:{" "}
                      {visit.paymentMethod === "fiado"
                        ? "Fiado"
                        : visit.paymentMethod === "efectivo"
                          ? "Efectivo"
                          : visit.paymentMethod === "transferencia"
                            ? "Transferencia"
                            : "—"}
                    </span>
                  </div>

                  <span className="movimiento-importe">
                    {formatPrice(
                      visit.status === "compro" ? visit.total : 0,
                    )}
                  </span>
                </div>
              ))}
            </div>
          </Card.Body>
        </Card>
      )}
    </Container>
  );
}

export default HistoryClient;
