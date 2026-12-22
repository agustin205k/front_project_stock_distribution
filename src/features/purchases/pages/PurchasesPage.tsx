import { useEffect, useState } from "react";
import { Alert, Button, Container, Modal, Table } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import { formatCents, formatDay } from "../../../shared/utils/money";
import { getSuppliers, type Supplier } from "../../suppliers/api/suppliers.api";
import {
  createPurchase,
  getPurchasableProducts,
  getPurchases,
  type PurchasableProduct,
  type Purchase,
  type PurchaseInput,
} from "../api/purchases.api";
import PurchaseForm from "../components/PurchaseForm";

function Purchases() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<PurchasableProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;

    Promise.all([getPurchases(), getSuppliers(), getPurchasableProducts()])
      .then(([purchaseList, supplierList, productList]) => {
        if (!live) return;
        setPurchases(purchaseList);
        setSuppliers(supplierList.filter((supplier) => supplier.isActive));
        setProducts(productList.filter((product) => product.active));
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

  async function save(input: PurchaseInput) {
    await createPurchase(input);
    setCreating(false);
    // El back carga la compra en la cuenta, pero no mueve el stock.
    setMessage(
      "Compra registrada en la cuenta del proveedor. El stock se carga aparte, en la sección Stock.",
    );
    setVersion((current) => current + 1);
  }

  return (
    <Container className="py-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="h3 mb-0">Compras</h1>
        <Button
          variant="warning"
          disabled={loading}
          onClick={() => {
            setMessage("");
            setCreating(true);
          }}
        >
          + Nueva compra
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      {message && (
        <Alert variant="success" dismissible onClose={() => setMessage("")}>
          {message}
        </Alert>
      )}

      {loading && <p className="text-muted">Cargando compras...</p>}

      {!loading && !error && purchases.length === 0 && (
        <p className="text-muted">Todavía no hay compras registradas.</p>
      )}

      {purchases.length > 0 && (
        <Table responsive>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Proveedor</th>
              <th>Productos</th>
              <th>Total</th>
              <th>Boleta</th>
              <th>Nota</th>
            </tr>
          </thead>
          <tbody>
            {purchases.map((purchase) => (
              <tr key={purchase._id}>
                <td>{formatDay(purchase.date)}</td>
                <td>{purchase.supplier?.name ?? "—"}</td>
                <td>
                  <ul className="list-unstyled mb-0">
                    {purchase.items.map((item) => (
                      <li key={item.article}>
                        {item.name} × {item.quantity} —{" "}
                        {formatCents(item.subtotalCents)}
                      </li>
                    ))}
                  </ul>
                </td>
                <td>{formatCents(purchase.totalCents)}</td>
                <td>{purchase.invoiceNumber || "—"}</td>
                <td>{purchase.notes || "—"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Modal
        show={creating}
        onHide={() => setCreating(false)}
        animation={false}
        centered
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">Nueva compra</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <PurchaseForm
            suppliers={suppliers}
            products={products}
            onSave={save}
          />
        </Modal.Body>
      </Modal>
    </Container>
  );
}

export default Purchases;
