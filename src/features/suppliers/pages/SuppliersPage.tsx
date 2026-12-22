import { useEffect, useState } from "react";
import { Alert, Badge, Button, Container, Modal } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import {
  createSupplier,
  getSuppliers,
  updateSupplier,
  type Supplier,
  type SupplierInput,
} from "../api/suppliers.api";
import SupplierAccountPanel from "../components/SupplierAccountPanel";
import OptionsBig from "../../../shared/components/BigOptions";
import Products from "../../products/pages/ProductsPage";
import SupplierForm from "../components/SupplierForm";

function Suppliers() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState<"proveedores" | "productos">("proveedores");
  // "new" abre el alta; un proveedor abre su edición.
  const [form, setForm] = useState<Supplier | "new" | null>(null);
  const [accountOf, setAccountOf] = useState<Supplier | null>(null);
  const [toChange, setToChange] = useState<Supplier | null>(null);
  const [saving, setSaving] = useState(false);

  // Se suma 1 para volver a pedir los proveedores después de un cambio.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;

    getSuppliers()
      .then((list) => {
        if (!live) return;
        setSuppliers(list);
        setError("");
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
  }, [version]);

  async function save(input: SupplierInput) {
    if (form && form !== "new") {
      await updateSupplier(form._id, input);
    } else {
      await createSupplier(input);
    }

    setForm(null);
    setVersion((current) => current + 1);
  }

  // La baja no borra: conserva las compras y la cuenta del proveedor.
  async function changeStatus() {
    if (!toChange) return;

    setSaving(true);

    try {
      await updateSupplier(toChange._id, { isActive: !toChange.isActive });
      setVersion((current) => current + 1);
    } catch (errorStatus) {
      setError(messageOf(errorStatus));
    } finally {
      setToChange(null);
      setSaving(false);
    }
  }

  return (
    <Container className="py-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="h3 mb-0">Proveedores</h1>
        {view === "proveedores" && (
          <Button variant="warning" onClick={() => setForm("new")}>
            + Nuevo proveedor
          </Button>
        )}
      </div>

      <OptionsBig<"proveedores" | "productos">
        title="Ver"
        compact
        value={view}
        onChange={setView}
        options={[
          { value: "proveedores", text: "Proveedores" },
          { value: "productos", text: "Productos y precios" },
        ]}
      />
      {view === "productos" && <Products />}

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {view === "proveedores" && loading && <p className="text-muted">Cargando proveedores...</p>}

      {view === "proveedores" && !loading && !error && suppliers.length === 0 && (
        <p className="text-muted">Todavía no hay proveedores.</p>
      )}

      <div className="clientes-grilla">
        {view === "proveedores" && suppliers.map((supplier) => (
          <div key={supplier._id} className="cliente-tarjeta">
            <div className="d-flex align-items-start justify-content-between gap-2">
              <strong className="text-break">{supplier.name}</strong>
              {!supplier.isActive && <Badge bg="secondary">De baja</Badge>}
            </div>
            {supplier.contactName && <span>{supplier.contactName}</span>}
            {supplier.phone && (
              <span className="text-muted small">{supplier.phone}</span>
            )}
            {supplier.productsSupplied.length > 0 && (
              <span className="text-muted small">
                Vende: {supplier.productsSupplied.join(", ")}
              </span>
            )}
            <div className="d-flex flex-wrap gap-2 mt-auto pt-2">
              <Button
                size="sm"
                variant="primary"
                aria-label={`Cuenta de ${supplier.name}`}
                onClick={() => setAccountOf(supplier)}
              >
                Cuenta
              </Button>
              <Button
                size="sm"
                variant="outline-primary"
                aria-label={`Editar ${supplier.name}`}
                onClick={() => setForm(supplier)}
              >
                Editar
              </Button>
              <Button
                size="sm"
                variant={supplier.isActive ? "outline-danger" : "outline-success"}
                aria-label={`${supplier.isActive ? "Dar de baja" : "Reactivar"} ${supplier.name}`}
                onClick={() => setToChange(supplier)}
              >
                {supplier.isActive ? "Dar de baja" : "Reactivar"}
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        show={form !== null}
        onHide={() => setForm(null)}
        animation={false}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">
            {form && form !== "new" ? `Editar ${form.name}` : "Nuevo proveedor"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <SupplierForm
            supplier={form === "new" ? null : form}
            onSave={save}
          />
        </Modal.Body>
      </Modal>

      <Modal
        show={accountOf !== null}
        onHide={() => setAccountOf(null)}
        animation={false}
        centered
        scrollable
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">Cuenta de {accountOf?.name}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {accountOf && <SupplierAccountPanel supplier={accountOf} />}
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
            {toChange?.isActive
              ? "¿Dar de baja el proveedor?"
              : "¿Reactivar el proveedor?"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="mb-2">
            <strong>{toChange?.name}</strong>
          </p>
          <p className="mb-0 text-muted small">
            {toChange?.isActive
              ? "No se le van a poder cargar compras. Su cuenta y su historial se conservan."
              : "Se le van a poder cargar compras de nuevo."}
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
            {toChange?.isActive ? "Sí, dar de baja" : "Sí, reactivar"}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
}

export default Suppliers;
