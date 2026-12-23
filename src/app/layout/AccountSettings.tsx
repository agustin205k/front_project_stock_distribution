import { useState } from "react";
import { Alert, Button, Modal } from "react-bootstrap";
import AccountForm from "./AccountForm";
import { getUser } from "../../shared/api/api";
import AdminCodeForm from "./AdminCodeForm";
import EmployeesForm from "./EmployeesForm";

type Section = "menu" | "code" | "account" | "employees";

const TITLES: Record<Section, string> = {
  menu: "Cuenta",
  code: "Código de seguridad",
  account: "Email y contraseña",
  employees: "Empleados de reparto",
};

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
    <Modal show onHide={onClose} animation={false} centered scrollable>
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
              onClick={() => open("employees")}
            >
              Empleados de reparto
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
        {section === "employees" && (
          <EmployeesForm onBack={() => open("menu")} />
        )}
        {section === "code" && (
          <AdminCodeForm
            email={getUser()?.email ?? ""}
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
