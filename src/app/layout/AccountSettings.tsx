import { useState } from "react";
import { Alert, Button, Modal } from "react-bootstrap";
import AccountForm from "./AccountForm";
import AdminCodeForm from "./AdminCodeForm";
import DeliveryLink from "./DeliveryLink";

type Section = "menu" | "code" | "account" | "delivery";

const TITLES: Record<Section, string> = {
  menu: "Cuenta",
  code: "Código de seguridad",
  account: "Email y contraseña",
  delivery: "Celular de reparto",
};

// Datos para ingresar a la app y a la administración.
function AccountSettings({ onClose }: { onClose: () => void }) {
  const [section, setSection] = useState<Section>("menu");
  const [message, setMessage] = useState("");

  function open(next: Section) {
    setMessage("");
    setSection(next);
  }

  function saved(text: string) {
    setMessage(text);
    setSection("menu");
  }

  return (
    <Modal show onHide={onClose} animation={false} centered size="sm">
      <Modal.Header closeButton>
        <Modal.Title className="h5">{TITLES[section]}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {section === "menu" && (
          <>
            {message && <Alert variant="success">{message}</Alert>}
            <Button
              type="button"
              variant="warning"
              className="w-100 mb-2"
              onClick={() => open("delivery")}
            >
              Habilitar celular de reparto
            </Button>
            <Button
              type="button"
              variant="outline-primary"
              className="w-100 mb-2"
              onClick={() => open("code")}
            >
              Cambiar código de seguridad
            </Button>
            <Button
              type="button"
              variant="outline-primary"
              className="w-100"
              onClick={() => open("account")}
            >
              Cambiar email o contraseña
            </Button>
          </>
        )}
        {section === "delivery" && <DeliveryLink onBack={() => open("menu")} />}
        {section === "code" && (
          <AdminCodeForm
            onSaved={() =>
              saved(
                "Código guardado. Se pide la próxima vez que entres a administración.",
              )
            }
            onCancel={() => open("menu")}
          />
        )}
        {section === "account" && (
          <AccountForm
            onSaved={() =>
              saved("Cuenta guardada. Usá esos datos la próxima vez que ingreses.")
            }
            onCancel={() => open("menu")}
          />
        )}
      </Modal.Body>
    </Modal>
  );
}

export default AccountSettings;
