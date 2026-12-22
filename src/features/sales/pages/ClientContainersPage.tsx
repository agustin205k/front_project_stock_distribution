import { useEffect, useState } from "react";
import { Alert, Button, Card, Container } from "react-bootstrap";
import { useLocation, useNavigate, useParams } from "react-router";
import { getClient, type ClientApi } from "../../../shared/api/api";
import Drawing from "../../../shared/components/Drawing";
import type { KeyDrawing } from "../../../shared/utils/drawings";
import { loadClients, type Client } from "../utils/salesStorage";

function adaptClientApi(clientApi: ClientApi): Client {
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

function ContainersClient() {
  const { clientId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const id = clientId ?? "";

  function searchClientLocal(): Client | null {
    if (!id) return null;

    return loadClients().find((item) => String(item.id) === id) ?? null;
  }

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

  const [client, setClient] = useState<Client | null>(searchClientLocal);
  const [loading, setLoading] = useState(
    () => Boolean(id) && searchClientLocal() === null,
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;

    let live = true;

    getClient(id)
      .then((clientApi) => {
        if (!live) return;

        setClient(adaptClientApi(clientApi));
      })
      .catch((errorApi: Error) => {
        // Si la API no responde, se conserva el espejo local.
        if (!live || errorApi.message === "CLIENTE-NO-ENCONTRADO") return;

        setError(
          errorApi.message === "CONEXION"
            ? "No se pudo conectar con el servidor."
            : "No se pudo cargar el cliente.",
        );
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [id]);

  if (loading) {
    return (
      <Container className="py-4">
        <Alert variant="info">Cargando cliente...</Alert>

        <Button onClick={returnASales}>
          Volver a Ventas
        </Button>
      </Container>
    );
  }

  if (!client) {
    return (
      <Container className="py-4">
        <Alert variant="warning">
          {error || "No se encontró el cliente."}
        </Alert>
        <Button onClick={returnASales}>
          Volver a Ventas
        </Button>
      </Container>
    );
  }

  const containers = [
    {
      name: "Soda 1,5 L",
      quantity: client.sodaContainers ?? 0,
      drawing: "soda" as KeyDrawing,
    },
    {
      name: "Bidón de 12 L",
      quantity: client.containers12L ?? 0,
      drawing: "bidon12" as KeyDrawing,
    },
    {
      name: "Bidón de 20 L",
      quantity: client.containers20L ?? 0,
      drawing: "bidon20" as KeyDrawing,
    },
  ];

  return (
    <Container className="py-4">
      <Button
        variant="outline-primary"
        className="mb-3"
        onClick={returnASales}
      >
        ← Volver a Ventas
      </Button>

      <h1 className="h3 mb-1">Envases del cliente</h1>
      <p className="text-muted mb-4">{client.name}</p>

      {error && (
        <Alert variant="warning">
          {error} Se muestran los datos guardados en este dispositivo.
        </Alert>
      )}

      <Card className="mb-3">
        <Card.Body>
          <h5 className="mb-3">Envases registrados</h5>

          <div className="tarjetas-grilla">
            {containers.map((container) => (
              <div
                key={container.name}
                className={`tarjeta-cant${container.quantity > 0 ? " activa" : ""}`}
              >
                <Drawing drawing={container.drawing} empty />
                <strong className="tarjeta-cant-titulo">{container.name}</strong>
                <span className="tarjeta-cant-numero">{container.quantity}</span>
                <small className="tarjeta-cant-sub">
                  {container.quantity === 1 ? "envase" : "envases"}
                </small>
              </div>
            ))}
          </div>
        </Card.Body>
      </Card>

      <Alert variant="info">
        Esta pantalla muestra las cantidades guardadas en la ficha del cliente.
        No modifica el inventario ni los envases registrados.
      </Alert>

      <Button
        variant="primary"
        onClick={() => navigate("/clients")}
      >
        Ir a Clientes para editar sus datos
      </Button>
    </Container>
  );
}

export default ContainersClient;