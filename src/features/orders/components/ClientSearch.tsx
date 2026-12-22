import { useState } from "react";
import { Button, Form, ListGroup } from "react-bootstrap";
import type { OrderClient } from "../api/orders.api";

type ClientSearchProps = {
  clients: OrderClient[];
  value: OrderClient | null;
  onChange: (client: OrderClient | null) => void;
  disabled?: boolean;
};

const MAX_RESULTS = 6;

// Sin mayúsculas ni acentos: "cordoba" encuentra a "Córdoba".
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// Buscador de clientes: a medida que se escribe van apareciendo.
function ClientSearch({ clients, value, onChange, disabled }: ClientSearchProps) {
  const [text, setText] = useState("");
  const words = plain(text).split(/\s+/).filter(Boolean);
  const found = words.length
    ? clients.filter((client) => {
        const data = plain(
          `${client.name} ${client.address ?? ""} ${client.phone ?? ""}`,
        );
        return words.every((word) => data.includes(word));
      })
    : [];

  if (value) {
    return (
      <div className="mb-3">
        <span className="form-label d-block">Cliente</span>
        <div className="d-flex align-items-center justify-content-between gap-2">
          <span>
            <strong>{value.name}</strong>
            {value.address && (
              <small className="d-block text-muted">{value.address}</small>
            )}
          </span>
          <Button
            size="sm"
            variant="outline-primary"
            disabled={disabled}
            onClick={() => onChange(null)}
          >
            Cambiar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Form.Group className="mb-3" controlId="order-client">
      <Form.Label>Cliente</Form.Label>
      <Form.Control
        type="search"
        autoComplete="off"
        placeholder="Buscar por nombre, dirección o teléfono"
        value={text}
        disabled={disabled}
        onChange={(event) => setText(event.target.value)}
      />
      {words.length === 0 && (
        <Form.Text>Si no elegís ninguno, el pedido queda como Mostrador.</Form.Text>
      )}
      {words.length > 0 && found.length === 0 && (
        <Form.Text>Ningún cliente coincide.</Form.Text>
      )}
      {found.length > 0 && (
        <ListGroup className="mt-2">
          {found.slice(0, MAX_RESULTS).map((client) => (
            <ListGroup.Item
              key={client._id}
              action
              type="button"
              onClick={() => {
                onChange(client);
                setText("");
              }}
            >
              <strong>{client.name}</strong>
              {client.address && (
                <small className="d-block text-muted">{client.address}</small>
              )}
            </ListGroup.Item>
          ))}
          {found.length > MAX_RESULTS && (
            <ListGroup.Item className="text-muted">
              Y {found.length - MAX_RESULTS} más: seguí escribiendo.
            </ListGroup.Item>
          )}
        </ListGroup>
      )}
    </Form.Group>
  );
}

export default ClientSearch;
