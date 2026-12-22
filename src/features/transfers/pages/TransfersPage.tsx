import { useEffect, useState } from "react";
import { Alert, Button, Container, Form, Table } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import OptionsBig from "../../../shared/components/BigOptions";
import { formatPesos } from "../../../shared/utils/money";
import { shortDate } from "../../../shared/utils/statement";
import { getDateLocal } from "../../sales/utils/salesStorage";
import {
  deactivateAlias,
  getAliases,
  getTransferIncome,
  type TransferAlias,
  type TransferIncome,
} from "../api/transfers.api";
import NewAlias from "../components/NewAlias";

type Period = "dia" | "semana" | "mes";

const NO_ALIAS = "Sin alias indicado";

// Primer y último día del período al que pertenece la fecha. La semana va
// de lunes a domingo.
function rangeOf(period: Period, date: string): { from: string; to: string } {
  if (period === "dia") return { from: date, to: date };

  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  const iso = (d: number, m = month) =>
    new Date(Date.UTC(year, m - 1, d)).toISOString().slice(0, 10);

  if (period === "mes") return { from: iso(1), to: iso(0, month + 1) };

  const weekday = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;

  return { from: iso(day - weekday), to: iso(day - weekday + 6) };
}

const sum = (rows: TransferIncome[]) =>
  rows.reduce((total, row) => total + row.total, 0);

function Transfers() {
  const [period, setPeriod] = useState<Period>("dia");
  const [date, setDate] = useState(getDateLocal);
  const [aliases, setAliases] = useState<TransferAlias[]>([]);
  const [income, setIncome] = useState<TransferIncome[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<TransferAlias | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const { from, to } = rangeOf(period, date);

  useEffect(() => {
    let live = true;

    Promise.all([getAliases(), getTransferIncome(from, to)])
      .then(([list, rows]) => {
        if (!live) return;
        setAliases(list);
        setIncome(rows);
        setError("");
      })
      .catch((errorLoad: unknown) => {
        if (live) setError(messageOf(errorLoad));
      });

    return () => {
      live = false;
    };
  }, [from, to, version]);

  const reload = () => setVersion((current) => current + 1);

  async function remove(alias: TransferAlias) {
    setRemoving(null);

    try {
      await deactivateAlias(alias._id);
      reload();
    } catch (errorRemove) {
      setError(messageOf(errorRemove));
    }
  }

  const rows = income ?? [];
  // Los agendados aparecen aunque no les haya entrado nada, más los que
  // cobraron en el período y ya se dieron de baja.
  const names = [
    ...new Set([
      ...aliases.map((item) => item.alias),
      ...rows.map((row) => row.alias ?? NO_ALIAS),
    ]),
  ];
  const totals = names
    .map((name) => {
      const own = rows.filter((row) => (row.alias ?? NO_ALIAS) === name);

      return {
        name,
        known: aliases.find((item) => item.alias === name),
        total: sum(own),
        count: own.reduce((count, row) => count + row.count, 0),
      };
    })
    .sort((a, b) => b.total - a.total);
  const days = [...new Set(rows.map((row) => row.date))];

  return (
    <Container className="py-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="h3 mb-0">Transferencias por alias</h1>
        <Button variant="warning" onClick={() => setAdding(true)}>
          + Agendar alias
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      {adding && (
        <NewAlias
          onCreated={() => {
            setAdding(false);
            reload();
          }}
          onCancel={() => setAdding(false)}
        />
      )}

      <OptionsBig<Period>
        title="Ver por"
        value={period}
        onChange={setPeriod}
        options={[
          { value: "dia", text: "Día" },
          { value: "semana", text: "Semana" },
          { value: "mes", text: "Mes" },
        ]}
      />
      <Form.Group className="mb-3" controlId="transfers-date">
        <Form.Label>
          {period === "dia" ? "Fecha" : `Un día de ${period === "mes" ? "ese mes" : "esa semana"}`}
        </Form.Label>
        <Form.Control
          type="date"
          style={{ maxWidth: 220 }}
          value={date}
          onChange={(event) => event.target.value && setDate(event.target.value)}
        />
      </Form.Group>

      {!income && !error && <p className="text-muted">Cargando...</p>}

      {income && (
        <>
          <h2 className="h5">
            {from === to
              ? shortDate(from)
              : `Del ${shortDate(from)} al ${shortDate(to)}`}
          </h2>
          <Table responsive className="mb-4">
            <thead>
              <tr>
                <th>Alias</th>
                <th className="text-end">Transferencias</th>
                <th className="text-end">Entró</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {totals.map(({ name, known, total, count }) => (
                <tr key={name}>
                  <td className="text-break">
                    {name}
                    {known?.holder && (
                      <small className="d-block text-muted">{known.holder}</small>
                    )}
                  </td>
                  <td className="text-end">{count}</td>
                  <td className="text-end text-nowrap">{formatPesos(total)}</td>
                  <td className="text-end">
                    {known &&
                      (removing?._id === known._id ? (
                        <span className="d-inline-flex gap-1">
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => void remove(known)}
                          >
                            Sí, quitar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline-secondary"
                            onClick={() => setRemoving(null)}
                          >
                            No
                          </Button>
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline-danger"
                          aria-label={`Quitar ${name}`}
                          onClick={() => setRemoving(known)}
                        >
                          Quitar
                        </Button>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>Total</th>
                <th className="text-end">
                  {rows.reduce((count, row) => count + row.count, 0)}
                </th>
                <th className="text-end text-nowrap">{formatPesos(sum(rows))}</th>
                <th />
              </tr>
            </tfoot>
          </Table>

          {period !== "dia" && days.length > 0 && (
            <>
              <h2 className="h5">Día por día</h2>
              <Table responsive>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Alias</th>
                    <th className="text-end">Entró</th>
                  </tr>
                </thead>
                <tbody>
                  {days.flatMap((day) =>
                    rows
                      .filter((row) => row.date === day)
                      .map((row) => (
                        <tr key={`${day}-${row.alias ?? ""}`}>
                          <td>{shortDate(day)}</td>
                          <td className="text-break">{row.alias ?? NO_ALIAS}</td>
                          <td className="text-end text-nowrap">
                            {formatPesos(row.total)}
                          </td>
                        </tr>
                      )),
                  )}
                </tbody>
              </Table>
            </>
          )}
        </>
      )}
    </Container>
  );
}

export default Transfers;
