import { useState, type FormEvent } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import { normalizePhone } from "../../../shared/utils/phone";
import type { Supplier, SupplierInput } from "../api/suppliers.api";

type SupplierFormProps = {
  // Con proveedor lo edita; sin él, da de alta uno nuevo.
  supplier: Supplier | null;
  onSave: (input: SupplierInput) => Promise<void>;
};

function SupplierForm({ supplier, onSave }: SupplierFormProps) {
  const [name, setName] = useState(supplier?.name ?? "");
  const [contactName, setContactName] = useState(supplier?.contactName ?? "");
  const [phone, setPhone] = useState(supplier?.phone ?? "");
  const [email, setEmail] = useState(supplier?.email ?? "");
  const [address, setAddress] = useState(supplier?.address ?? "");
  const [products, setProducts] = useState(
    supplier?.productsSupplied.join(", ") ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();

    // El teléfono es opcional, pero si se escribe tiene que ser válido.
    if (phone.trim() && !normalizePhone(phone)) {
      setError(
        "El teléfono no es válido: escribí característica y número, como 381 412-3456",
      );
      return;
    }

    setSaving(true);
    setError("");

    try {
      await onSave({
        name: name.trim(),
        contactName: contactName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        productsSupplied: products
          .split(",")
          .map((product) => product.trim())
          .filter(Boolean),
      });
    } catch (errorSave) {
      setError(messageOf(errorSave));
      setSaving(false);
    }
  }

  return (
    <Form onSubmit={(event) => void save(event)}>
      {error && <Alert variant="danger">{error}</Alert>}

      <Form.Group className="mb-2" controlId="supplier-name">
        <Form.Label>Nombre</Form.Label>
        <Form.Control
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
          disabled={saving}
          required
        />
      </Form.Group>
      <Form.Group className="mb-2" controlId="supplier-contact">
        <Form.Label>Contacto</Form.Label>
        <Form.Control
          value={contactName}
          maxLength={80}
          onChange={(event) => setContactName(event.target.value)}
          disabled={saving}
        />
      </Form.Group>
      <Form.Group className="mb-2" controlId="supplier-phone">
        <Form.Label>Teléfono</Form.Label>
        <Form.Control
          type="tel"
          placeholder="381 412-3456"
          value={phone}
          maxLength={30}
          onChange={(event) => setPhone(event.target.value)}
          disabled={saving}
        />
      </Form.Group>
      <Form.Group className="mb-2" controlId="supplier-email">
        <Form.Label>Email</Form.Label>
        <Form.Control
          type="email"
          value={email}
          maxLength={120}
          onChange={(event) => setEmail(event.target.value)}
          disabled={saving}
        />
      </Form.Group>
      <Form.Group className="mb-2" controlId="supplier-address">
        <Form.Label>Dirección</Form.Label>
        <Form.Control
          value={address}
          maxLength={150}
          onChange={(event) => setAddress(event.target.value)}
          disabled={saving}
        />
      </Form.Group>
      <Form.Group className="mb-3" controlId="supplier-products">
        <Form.Label>Qué vende</Form.Label>
        <Form.Control
          placeholder="Separado por comas: gas, sifones"
          value={products}
          maxLength={200}
          onChange={(event) => setProducts(event.target.value)}
          disabled={saving}
        />
      </Form.Group>

      <Button type="submit" variant="warning" disabled={saving || !name.trim()}>
        {saving
          ? "Guardando..."
          : supplier
            ? "Guardar cambios"
            : "Agregar proveedor"}
      </Button>
    </Form>
  );
}

export default SupplierForm;
