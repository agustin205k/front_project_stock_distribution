import { Table } from "react-bootstrap";
import { formatCents, formatDateTime } from "../../../shared/utils/money";
import type { CurrentCashRegister } from "../api/cash.api";

function CurrentCash({ current }: { current: CurrentCashRegister }) {
  const { register, totals } = current;
  const rows = [
    { label: "Efectivo inicial", cents: register.openingCashCents },
    { label: "Ventas en efectivo", cents: totals.cashTotalCents },
    {
      label: "Deudas cobradas en efectivo",
      cents: totals.clientPaymentsCents,
    },
    {
      label: "Pagos a proveedores en efectivo",
      cents: -totals.supplierPaymentsCents,
    },
    { label: "Gastos en efectivo", cents: -totals.expensesCents },
  ];

  return (
    <article className="cliente-tarjeta mb-4">
      <h2 className="h5">Caja abierta</h2>
      <p className="text-muted">Desde {formatDateTime(register.openedAt)}</p>
      <Table responsive>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <td>{row.label}</td>
              <td className="text-end">{formatCents(row.cents)}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">Efectivo que tiene que haber</th>
            <th className="text-end">
              {formatCents(totals.expectedCashCents)}
            </th>
          </tr>
        </tbody>
      </Table>
      <div>
        Además, por transferencia: {formatCents(totals.transferTotalCents)} ·
        Fiado: {formatCents(totals.fiadoTotalCents)}
      </div>
    </article>
  );
}

export default CurrentCash;
