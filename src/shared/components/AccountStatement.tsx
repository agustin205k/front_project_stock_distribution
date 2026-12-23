import { useEffect, useState } from "react";
import { Alert, Button, Table } from "react-bootstrap";
import { formatPesos } from "../utils/money";
import { preparePdf } from "../utils/sharePdf";
import {
  downloadStatement,
  sendStatement,
  type StatementDocument,
} from "../utils/statementPdf";

// Tabla de cuenta corriente con Debe, Haber y Saldo, y sus botones de PDF.
function AccountStatement(props: StatementDocument) {
  const { lines, debit, credit, balance } = props.statement;
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(preparePdf, []);

  async function run(action: () => Promise<string | void>) {
    setWorking(true);
    setNotice("");
    setError("");

    try {
      setNotice((await action()) || "");
    } catch {
      setError("No se pudo crear el PDF. Probá de nuevo.");
    } finally {
      setWorking(false);
    }
  }

  if (lines.length === 0) {
    return <p className="text-muted mb-0">Todavía no hay movimientos.</p>;
  }

  return (
    <>
      <div className="d-flex flex-wrap gap-2 mb-3">
        <Button
          variant="success"
          disabled={working}
          onClick={() => void run(() => sendStatement(props))}
        >
          {working ? "Preparando..." : "Enviar PDF por WhatsApp"}
        </Button>
        <Button
          variant="outline-primary"
          disabled={working}
          onClick={() => void run(() => downloadStatement(props))}
        >
          Descargar PDF
        </Button>
      </div>

      {notice && <Alert variant="info">{notice}</Alert>}
      {error && <Alert variant="danger">{error}</Alert>}

      <Table responsive size="sm" className="cuenta-corriente mb-0">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Boleta</th>
            <th>Detalle</th>
            <th className="text-end">Debe</th>
            <th className="text-end">Haber</th>
            <th className="text-end">Saldo</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id}>
              <td className="text-nowrap">{line.date}</td>
              <td>{line.receipt ?? "—"}</td>
              <td className="cuenta-detalle">{line.detail}</td>
              <td className="text-end text-nowrap">
                {line.debit ? formatPesos(line.debit) : ""}
              </td>
              <td className="text-end text-nowrap">
                {line.credit ? formatPesos(line.credit) : ""}
              </td>
              <td className="text-end text-nowrap">{formatPesos(line.balance)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th colSpan={3}>Totales</th>
            <th className="text-end text-nowrap">{formatPesos(debit)}</th>
            <th className="text-end text-nowrap">{formatPesos(credit)}</th>
            <th className="text-end text-nowrap">{formatPesos(balance)}</th>
          </tr>
        </tfoot>
      </Table>
    </>
  );
}

export default AccountStatement;
