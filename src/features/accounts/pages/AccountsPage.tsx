import { useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Container,
  Form,
  InputGroup,
  Modal,
} from "react-bootstrap";
import { API_URL, fetchAuth } from "../../../shared/api/api";

type Account = {
  id: string;
  name: string;
  email: string;
  active: boolean;
};

type Group = "employees";

const TEXTS: Record<
  Group,
  { title: string; singular: string; route: string; list: string }
> = {
  employees: {
    title: "Repartidores",
    singular: "repartidor",
    route: "employees",
    list: "empleados",
  },
};

// Mismas reglas que valida el back al crear la cuenta.
const EMAIL_REGEX =
  /^[A-Za-z0-9._%+-]{2,20}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const PASSWORD_REGEX = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{2,20}$/;

function emailError(email: string): string {
  if (email === "") return "";

  return EMAIL_REGEX.test(email)
    ? ""
    : "Correo inválido. Usá el formato nombre@dominio.com (el nombre de 2 a 20 caracteres).";
}

function passwordError(password: string): string {
  if (password === "") return "";

  return PASSWORD_REGEX.test(password)
    ? ""
    : "De 2 a 20 caracteres, con un número, una mayúscula y una minúscula.";
}

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
      {!open && <path d="M3 3l18 18" />}
    </svg>
  );
}

async function readMessage(response: Response, byDefault: string) {
  const data = (await response.json().catch(() => null)) as {
    message?: string;
  } | null;

  return data?.message ?? data?.message ?? byDefault;
}

// Cuentas de la app. Sólo hay administrador y repartidor: el administrador
// crea y da de baja repartidores.
const groups: Group[] = ["employees"];

function Accounts() {

  const [lists, setLists] = useState<Record<Group, Account[]>>({
    employees: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState<Group | null>(null);
  const [toChange, setToChange] = useState<{
    group: Group;
    account: Account;
  } | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  // Se suma 1 para volver a pedir las cuentas después de crear o dar de baja.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;

    async function load() {
      try {
        const result: Record<Group, Account[]> = {
          employees: [],
        };

        for (const group of groups) {
          const { route, list } = TEXTS[group];
          const response = await fetchAuth(`${API_URL}/users/${route}`);

          if (!response.ok) {
            throw new Error(
              await readMessage(response, "No se pudieron cargar las cuentas"),
            );
          }

          const data = (await response.json()) as Record<string, Account[]>;

          result[group] = data[list] ?? [];
        }

        if (!live) return;

        setLists(result);
        setError("");
      } catch (errorLoad) {
        if (!live) return;

        setError(
          errorLoad instanceof Error
            ? errorLoad.message
            : "No se pudieron cargar las cuentas",
        );
      } finally {
        if (live) setLoading(false);
      }
    }

    void load();

    return () => {
      live = false;
    };
  }, [version]);

  function openCreate(group: Group) {
    setName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setError("");
    setCreating(group);
  }

  async function create() {
    if (!creating) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetchAuth(`${API_URL}/users/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password: password }),
      });

      if (!response.ok) {
        throw new Error(
          await readMessage(response, "No se pudo crear la cuenta"),
        );
      }

      setCreating(null);
      setVersion((current) => current + 1);
    } catch (errorCreate) {
      setError(
        errorCreate instanceof Error
          ? errorCreate.message
          : "No se pudo crear la cuenta",
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus() {
    if (!toChange) return;

    const { group, account } = toChange;

    setSaving(true);
    setError("");

    try {
      const response = await fetchAuth(
        `${API_URL}/users/${TEXTS[group].route}/${account.id}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: !account.active }),
        },
      );

      if (!response.ok) {
        throw new Error(
          await readMessage(response, "No se pudo cambiar el estado"),
        );
      }

      setToChange(null);
      setVersion((current) => current + 1);
    } catch (errorStatus) {
      setError(
        errorStatus instanceof Error
          ? errorStatus.message
          : "No se pudo cambiar el estado",
      );
      setToChange(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Container className="py-4">
      <h1 className="h3 mb-3">Cuentas</h1>

      {error && !creating && (
        <Alert variant="danger" dismissible onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {loading && <p className="text-muted">Cargando cuentas...</p>}

      {groups.map((group) => (
        <section key={group} className="mb-4">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
            <h2 className="h5 mb-0">{TEXTS[group].title}</h2>
            <Button variant="warning" size="sm" onClick={() => openCreate(group)}>
              + Crear {TEXTS[group].singular}
            </Button>
          </div>

          {lists[group].length === 0 && !loading ? (
            <p className="text-muted mb-0">
              Todavía no hay {TEXTS[group].list}.
            </p>
          ) : (
            <div className="clientes-grilla">
              {lists[group].map((account) => (
                <div key={account.id} className="cliente-tarjeta">
                  <strong>{account.name}</strong>
                  <span className="text-muted small">{account.email}</span>
                  <div className="d-flex align-items-center justify-content-between gap-2 mt-2">
                    <Badge bg={account.active ? "success" : "secondary"}>
                      {account.active ? "Activa" : "De baja"}
                    </Badge>
                    <Button
                      size="sm"
                      variant={account.active ? "outline-danger" : "outline-success"}
                      onClick={() => setToChange({ group, account })}
                    >
                      {account.active ? "Dar de baja" : "Reactivar"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}

      <Modal
        show={creating !== null}
        onHide={() => setCreating(null)}
        animation={false}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">
            Crear {creating ? TEXTS[creating].singular : ""}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}

          <Form
            onSubmit={(event) => {
              event.preventDefault();
              void create();
            }}
          >
            <Form.Group className="mb-2">
              <Form.Label>Nombre</Form.Label>
              <Form.Control
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={saving}
              />
            </Form.Group>
            <Form.Group className="mb-2">
              <Form.Label>Email (es el usuario para entrar)</Form.Label>
              <Form.Control
                type="email"
                value={email}
                isInvalid={emailError(email) !== ""}
                onChange={(event) => setEmail(event.target.value)}
                disabled={saving}
              />
              <Form.Control.Feedback type="invalid">
                {emailError(email)}
              </Form.Control.Feedback>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Contraseña</Form.Label>
              <InputGroup hasValidation>
                <Form.Control
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  isInvalid={passwordError(password) !== ""}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={saving}
                />
                <Button
                  type="button"
                  variant="outline-secondary"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  title={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                >
                  <EyeIcon open={showPassword} />
                </Button>
                <Form.Control.Feedback type="invalid">
                  {passwordError(password)}
                </Form.Control.Feedback>
              </InputGroup>
              <Form.Text className="text-muted">
                De 2 a 20 caracteres, con un número, una mayúscula y una
                minúscula.
              </Form.Text>
            </Form.Group>
            <Button
              type="submit"
              variant="warning"
              disabled={
                saving ||
                !name.trim() ||
                !EMAIL_REGEX.test(email) ||
                !PASSWORD_REGEX.test(password)
              }
            >
              {saving ? "Creando..." : "Crear cuenta"}
            </Button>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal
        show={toChange !== null}
        onHide={() => setToChange(null)}
        animation={false}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">
            {toChange?.account.active
              ? "¿Dar de baja la cuenta?"
              : "¿Reactivar la cuenta?"}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <p className="mb-2">
            <strong>{toChange?.account.name}</strong> ·{" "}
            {toChange?.account.email}
          </p>
          <p className="mb-0 text-muted small">
            {toChange?.account.active
              ? "No va a poder iniciar sesión. Podés reactivarla cuando quieras."
              : "Va a poder volver a iniciar sesión."}
          </p>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setToChange(null)}>
            Cancelar
          </Button>
          <Button
            variant="warning"
            disabled={saving}
            onClick={() => void changeStatus()}
          >
            {toChange?.account.active ? "Sí, dar de baja" : "Sí, reactivar"}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
}

export default Accounts;
