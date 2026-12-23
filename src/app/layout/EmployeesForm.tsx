import { useEffect, useState, type FormEvent } from "react";
import { Alert, Badge, Button, Form } from "react-bootstrap";
import {
  createEmployee,
  getEmployees,
  updateEmployee,
  type Employee,
} from "../../shared/api/employees.api";
import { messageOf } from "../../shared/api/request";

const PASSWORD_HELP =
  "De 8 a 20 caracteres, con una mayúscula, una minúscula y un número.";

function EmployeesForm({ onBack }: { onBack: () => void }) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [changing, setChanging] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    let live = true;

    getEmployees()
      .then((list) => {
        if (live) setEmployees(list);
      })
      .catch((errorLoad: unknown) => {
        if (live) setError(messageOf(errorLoad));
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, []);

  async function run(action: () => Promise<string>) {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      setMessage(await action());
    } catch (errorSave) {
      setError(messageOf(errorSave));
    } finally {
      setSaving(false);
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const created = await createEmployee({
        name: name.trim(),
        username: username.trim(),
        password,
      });

      setEmployees((current) => [...current, created]);
      setName("");
      setUsername("");
      setPassword("");

      return `${created.name} ya puede ingresar con el usuario ${created.username}.`;
    });
  }

  function update(
    employee: Employee,
    changes: { password?: string; active?: boolean },
    text: string,
  ) {
    void run(async () => {
      const saved = await updateEmployee(employee.id, changes);

      setEmployees((current) =>
        current.map((item) => (item.id === saved.id ? saved : item)),
      );
      setChanging(null);
      setNewPassword("");

      return text;
    });
  }

  return (
    <>
      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}

      {loading && <p className="text-muted">Cargando empleados...</p>}
      {!loading && employees.length === 0 && (
        <p className="text-muted">Todavía no hay empleados de reparto.</p>
      )}

      {employees.map((employee) => (
        <div key={employee.id} className="border-bottom pb-3 mb-3">
          <div className="mb-2">
            <strong>{employee.name}</strong> · {employee.username}{" "}
            {!employee.active && <Badge bg="secondary">Sin acceso</Badge>}
          </div>

          {changing === employee.id ? (
            <Form
              onSubmit={(event) => {
                event.preventDefault();
                update(
                  employee,
                  { password: newPassword },
                  `Contraseña de ${employee.name} cambiada.`,
                );
              }}
            >
              <Form.Group className="mb-2" controlId="employee-new-password">
                <Form.Label>Contraseña nueva</Form.Label>
                <Form.Control
                  type="password"
                  autoComplete="new-password"
                  autoFocus
                  maxLength={20}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  disabled={saving}
                />
                <Form.Text>{PASSWORD_HELP}</Form.Text>
              </Form.Group>
              <div className="d-flex gap-2">
                <Button
                  type="submit"
                  size="sm"
                  variant="warning"
                  disabled={saving || !newPassword}
                >
                  Guardar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline-secondary"
                  disabled={saving}
                  onClick={() => {
                    setChanging(null);
                    setNewPassword("");
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </Form>
          ) : (
            <div className="d-flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline-primary"
                disabled={saving}
                onClick={() => {
                  setNewPassword("");
                  setChanging(employee.id);
                }}
              >
                Cambiar contraseña
              </Button>
              <Button
                type="button"
                size="sm"
                variant={employee.active ? "outline-danger" : "outline-primary"}
                disabled={saving}
                onClick={() =>
                  update(
                    employee,
                    { active: !employee.active },
                    employee.active
                      ? `${employee.name} ya no puede entrar.`
                      : `${employee.name} puede entrar de nuevo.`,
                  )
                }
              >
                {employee.active ? "Quitar acceso" : "Devolver acceso"}
              </Button>
            </div>
          )}
        </div>
      ))}

      <h3 className="h6">Agregar empleado</h3>
      <Form noValidate onSubmit={add}>
        <Form.Group className="mb-2" controlId="employee-name">
          <Form.Label>Nombre</Form.Label>
          <Form.Control
            autoComplete="off"
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={saving}
          />
        </Form.Group>
        <Form.Group className="mb-2" controlId="employee-username">
          <Form.Label>Usuario</Form.Label>
          <Form.Control
            autoComplete="off"
            autoCapitalize="none"
            maxLength={30}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            disabled={saving}
          />
          <Form.Text>Sin espacios ni acentos. Por ejemplo: juan.perez</Form.Text>
        </Form.Group>
        <Form.Group className="mb-3" controlId="employee-password">
          <Form.Label>Contraseña</Form.Label>
          <Form.Control
            type="password"
            autoComplete="new-password"
            maxLength={20}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={saving}
          />
          <Form.Text>{PASSWORD_HELP}</Form.Text>
        </Form.Group>
        <Button
          type="submit"
          variant="warning"
          className="w-100 mb-2"
          disabled={saving || !name.trim() || !username.trim() || !password}
        >
          {saving ? "Guardando..." : "Agregar empleado"}
        </Button>
      </Form>
      <Button
        type="button"
        variant="outline-secondary"
        className="w-100"
        disabled={saving}
        onClick={onBack}
      >
        Volver
      </Button>
    </>
  );
}

export default EmployeesForm;
