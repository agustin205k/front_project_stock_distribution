import { useState } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { createDeliveryLink } from "../../shared/api/api";
import { messageOf } from "../../shared/api/request";

// Enlace para que un celular entre a reparto sin email, contraseña ni código.
function DeliveryLink({ onBack }: { onBack: () => void }) {
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  async function create() {
    setCreating(true);
    setCopied(false);
    setError("");

    try {
      setLink(await createDeliveryLink());
    } catch (errorCreate) {
      setError(messageOf(errorCreate));
    } finally {
      setCreating(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError("No se pudo copiar. Mantené apretado el enlace y copialo.");
    }
  }

  return (
    <>
      <p>
        Mandale el enlace al repartidor y que lo abra en su celular: entra
        directo a Reparto. Sirve <strong>una sola vez</strong> y vence en 24
        horas. Creá uno por celular.
      </p>

      {error && <Alert variant="danger">{error}</Alert>}

      {link && (
        <>
          <Form.Control
            readOnly
            className="mb-2"
            aria-label="Enlace de reparto"
            value={link}
            onFocus={(event) => event.target.select()}
          />
          <Button
            type="button"
            variant="outline-primary"
            className="w-100 mb-2"
            onClick={() => void copy()}
          >
            {copied ? "Copiado" : "Copiar enlace"}
          </Button>
          <a
            className="btn btn-success w-100 mb-2"
            href={`https://wa.me/?text=${encodeURIComponent(`Abrí este enlace en tu celular para entrar a Reparto: ${link}`)}`}
            target="_blank"
            rel="noreferrer"
          >
            Enviar por WhatsApp
          </a>
        </>
      )}

      <Button
        type="button"
        variant={link ? "outline-secondary" : "warning"}
        className="w-100 mb-2"
        disabled={creating}
        onClick={() => void create()}
      >
        {creating ? "Creando..." : link ? "Crear otro enlace" : "Crear enlace"}
      </Button>
      <Button
        type="button"
        variant="outline-secondary"
        className="w-100"
        onClick={onBack}
      >
        Volver
      </Button>
    </>
  );
}

export default DeliveryLink;
