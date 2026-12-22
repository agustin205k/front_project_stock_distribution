import { useEffect, useState } from "react";
import { Alert, Button, Container, Table } from "react-bootstrap";
import { Link } from "react-router";
import { messageOf } from "../../../shared/api/request";
import { formatCents, formatDateTime } from "../../../shared/utils/money";
import {
  closeCash,
  differenceLabel,
  getClosedCash,
  getCurrentCash,
  openCash,
  type CashRegister,
  type CloseCashInput,
  type CurrentCashRegister,
} from "../api/cash.api";
import CloseCashForm from "../components/CloseCashForm";
import CurrentCash from "../components/CurrentCash";
import OpenCashForm from "../components/OpenCashForm";

type CashData = {
  current: CurrentCashRegister | null;
  closed: CashRegister[];
};

function difference(register: CashRegister): string {
  return differenceLabel(
    register.differenceCents,
    formatCents(Math.abs(register.differenceCents)),
  );
}

function Cash() {
  const [data, setData] = useState<CashData | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;

    Promise.all([getCurrentCash(), getClosedCash()])
      .then(([current, closed]) => {
        if (!live) return;
        setData({ current, closed });
        setError("");
      })
      .catch((errorLoad: unknown) => {
        if (live) setError(messageOf(errorLoad));
      });

    return () => {
      live = false;
    };
  }, [version]);

  const reload = () => setVersion((current) => current + 1);

  async function open(openingCashCents: number) {
    await openCash(openingCashCents);
    setMessage("");
    reload();
  }

  async function close(id: string, input: CloseCashInput) {
    const register = await closeCash(id, input);
    setMessage(`Caja cerrada. ${difference(register)}.`);
    reload();
  }

  return (
    <Container className="py-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="h3 mb-0">Caja</h1>
        <Button variant="outline-primary" onClick={reload}>
          Actualizar
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      {message && (
        <Alert variant="success" dismissible onClose={() => setMessage("")}>
          {message}
        </Alert>
      )}
      {!data && !error && <p className="text-muted">Cargando caja...</p>}

      {data?.current && (
        <>
          <CurrentCash current={data.current} />
          {data.current.deliveryInProgress ? (
            <Alert variant="info">
              Para cerrar la caja, primero finalizá el reparto en{" "}
              <Link to="/delivery">Reparto</Link>.
            </Alert>
          ) : (
            <CloseCashForm
              key={data.current.register._id}
              onClose={(input) => close(data.current!.register._id, input)}
            />
          )}
        </>
      )}
      {data && !data.current && <OpenCashForm onOpen={open} />}

      {data && (
        <>
          <h2 className="h5">Cajas cerradas</h2>
          {data.closed.length === 0 ? (
            <p className="text-muted">Todavía no hay cajas cerradas.</p>
          ) : (
            <Table responsive>
              <thead>
                <tr>
                  <th>Cierre</th>
                  <th>Vendido</th>
                  <th>Gastos en efectivo</th>
                  <th>Gastos por transferencia</th>
                  <th>Efectivo esperado</th>
                  <th>Contado</th>
                  <th>Diferencia</th>
                  <th>Nota</th>
                </tr>
              </thead>
              <tbody>
                {data.closed.map((register) => (
                  <tr key={register._id}>
                    <td>
                      {register.closedAt
                        ? formatDateTime(register.closedAt)
                        : "—"}
                    </td>
                    <td>{formatCents(register.totalCents)}</td>
                    <td>{formatCents(register.expensesCents)}</td>
                    <td>{formatCents(register.transferExpensesCents)}</td>
                    <td>{formatCents(register.expectedCashCents)}</td>
                    <td>{formatCents(register.countedCashCents)}</td>
                    <td>{difference(register)}</td>
                    <td>{register.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </>
      )}
    </Container>
  );
}

export default Cash;
