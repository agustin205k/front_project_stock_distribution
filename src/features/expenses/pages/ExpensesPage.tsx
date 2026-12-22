import { useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Container,
  Form,
  Modal,
  Table,
} from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import { formatCents, formatDay } from "../../../shared/utils/money";
import {
  cancelExpense,
  createExpense,
  currentMonth,
  EXPENSE_CATEGORIES,
  EXPENSE_PAYMENTS,
  getExpenses,
  getMonthlyResult,
  type Expense,
  type ExpenseInput,
  type MonthlyExpenses,
  type MonthlyResult,
} from "../api/expenses.api";
import ExpenseForm from "../components/ExpenseForm";

type MonthData = { expenses: MonthlyExpenses; result: MonthlyResult };

function Expenses() {
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState<MonthData | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [cancelling, setCancelling] = useState<Expense | null>(null);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    // El campo de mes se puede vaciar: ahí no hay nada que pedir.
    if (!month) return;
    // Al cambiar rápido de mes, sólo cuenta la última respuesta.
    let live = true;

    Promise.all([getExpenses(month), getMonthlyResult(month)])
      .then(([expenses, result]) => {
        if (!live) return;
        setData({ expenses, result });
        setError("");
      })
      .catch((errorLoad: unknown) => {
        if (!live) return;
        setData(null);
        setError(messageOf(errorLoad));
      });

    return () => {
      live = false;
    };
  }, [month, version]);

  const reload = () => setVersion((current) => current + 1);

  async function save(input: ExpenseInput) {
    await createExpense(input);
    setCreating(false);
    // El gasto se guarda con la fecha de hoy: se vuelve al mes actual.
    setMonth(currentMonth());
    reload();
  }

  async function confirmCancel() {
    if (!cancelling) return;
    setSaving(true);

    try {
      await cancelExpense(cancelling._id);
      reload();
    } catch (errorCancel) {
      setError(messageOf(errorCancel));
    } finally {
      setCancelling(null);
      setSaving(false);
    }
  }

  const result = data?.result;
  const loss = (result?.resultCents ?? 0) < 0;

  return (
    <Container className="py-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="h3 mb-0">Gastos y resultado</h1>
        <Button variant="warning" onClick={() => setCreating(true)}>
          + Nuevo gasto
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <Form.Group className="mb-3" controlId="expenses-month">
        <Form.Label>Mes</Form.Label>
        <Form.Control
          type="month"
          className="w-auto"
          max={currentMonth()}
          value={month}
          onChange={(event) => setMonth(event.target.value)}
        />
      </Form.Group>

      {!data && !error && <p className="text-muted">Cargando gastos...</p>}

      {result && (
        <article className="cliente-tarjeta mb-4">
          <h2 className="h5">Resultado del mes</h2>
          <Table responsive className="mb-0">
            <tbody>
              <tr>
                <td>Vendido</td>
                <td className="text-end">{formatCents(result.soldCents)}</td>
              </tr>
              <tr>
                <td>Compras</td>
                <td className="text-end">
                  {formatCents(-result.purchasesCents)}
                </td>
              </tr>
              <tr>
                <td>Gastos</td>
                <td className="text-end">
                  {formatCents(-result.expensesCents)}
                </td>
              </tr>
              <tr>
                <th scope="row">{loss ? "Pérdida" : "Ganancia"}</th>
                <th
                  className={`text-end ${loss ? "text-danger" : "text-success"}`}
                >
                  {formatCents(Math.abs(result.resultCents))}
                </th>
              </tr>
            </tbody>
          </Table>
        </article>
      )}

      {data && data.expenses.expenses.length === 0 && (
        <p className="text-muted">No hay gastos en este mes.</p>
      )}

      {data && data.expenses.expenses.length > 0 && (
        <Table responsive>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Categoría</th>
              <th>Descripción</th>
              <th>Pago</th>
              <th>Importe</th>
              <th>
                <span className="visually-hidden">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.expenses.expenses.map((expense) => (
              <tr key={expense._id}>
                <td>{formatDay(expense.date)}</td>
                <td>
                  {EXPENSE_CATEGORIES[expense.category] ?? expense.category}
                </td>
                <td>{expense.description}</td>
                <td>{EXPENSE_PAYMENTS[expense.paymentMethod]}</td>
                <td>
                  {expense.cancelledAt ? (
                    <s>{formatCents(expense.amountCents)}</s>
                  ) : (
                    formatCents(expense.amountCents)
                  )}
                </td>
                <td>
                  {expense.cancelledAt ? (
                    <Badge bg="secondary">Anulado</Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline-danger"
                      aria-label={`Anular ${expense.description}`}
                      onClick={() => setCancelling(expense)}
                    >
                      Anular
                    </Button>
                  )}
                </td>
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
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">Nuevo gasto</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <ExpenseForm onSave={save} />
        </Modal.Body>
      </Modal>

      <Modal
        show={cancelling !== null}
        onHide={() => setCancelling(null)}
        animation={false}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">Anular gasto</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {cancelling && (
            <p>
              {cancelling.description} por {formatCents(cancelling.amountCents)}{" "}
              deja de sumar en el mes. No se puede deshacer.
            </p>
          )}
          <Button
            variant="danger"
            disabled={saving}
            onClick={() => void confirmCancel()}
          >
            {saving ? "Anulando..." : "Sí, anular"}
          </Button>
        </Modal.Body>
      </Modal>
    </Container>
  );
}

export default Expenses;
