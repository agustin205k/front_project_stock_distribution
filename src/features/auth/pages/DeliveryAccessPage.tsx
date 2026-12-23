import { useEffect, useState } from "react";
import { Alert, Card, Container, Spinner } from "react-bootstrap";
import { Link, Navigate, useLocation } from "react-router";
import { enterDelivery, getToken } from "../../../shared/api/api";
import { messageOf } from "../../../shared/api/request";
import "../../../styles/app.css";

// El enlace vale una sola vez: aunque la pantalla se monte dos veces, se usa
// el mismo pedido.
let access: { key: string; request: Promise<void> } | null = null;

function openDelivery(key: string): Promise<void> {
  if (access?.key !== key) access = { key, request: enterDelivery(key) };

  return access.request;
}

// Se abre con el enlace que manda administración y entra directo a Reparto.
function DeliveryAccess() {
  const key = useLocation().hash.slice(1);
  const [ready, setReady] = useState(() => getToken() !== null);
  const [error, setError] = useState(
    key ? "" : "Pedile a administración el enlace de reparto y abrilo acá.",
  );

  useEffect(() => {
    if (ready || !key) return;

    openDelivery(key)
      .then(() => setReady(true))
      .catch((errorAccess: unknown) => setError(messageOf(errorAccess)));
  }, [key, ready]);

  if (ready) return <Navigate to="/delivery" replace />;

  return (
    <main className="login-page">
      <Container className="login-container">
        <Card className="login-card border-0 shadow">
          <Card.Body className="p-4 p-md-5 text-center">
            <h1 className="login-title mb-4">Reparto</h1>
            {error ? (
              <Alert variant="warning" className="mb-0">
                {error}
              </Alert>
            ) : (
              <>
                <Spinner animation="border" size="sm" /> Entrando...
              </>
            )}
          </Card.Body>
        </Card>

        <Link className="login-store-link" to="/tienda">
          Ir a la tienda
        </Link>
      </Container>
    </main>
  );
}

export default DeliveryAccess;
