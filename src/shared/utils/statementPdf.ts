import { formatPesos } from "./money";
import { downloadPdf, loadPdfLibrary, pdfFileName, sendPdf } from "./sharePdf";
import type { Statement } from "./statement";

export type StatementDocument = {
  // De quién es la cuenta.
  name: string;
  phone?: string;
  balanceLabel: string;
  statement: Statement;
};

async function createPdf(data: StatementDocument): Promise<File> {
  const [{ jsPDF }, { autoTable }] = await loadPdfLibrary();
  const { name, statement, balanceLabel } = data;
  const pdf = new jsPDF();
  const today = new Date().toLocaleDateString("es-AR");
  const amount = (value: number) => (value ? formatPesos(value) : "");

  pdf.setFontSize(18).text("Azahares del Tafí", 14, 18);
  pdf.setFontSize(12).text(`Cuenta corriente de ${name}`, 14, 26);
  pdf.setFontSize(10).text(`Emitida el ${today}`, 14, 32);

  autoTable(pdf, {
    startY: 38,
    head: [["Fecha", "Boleta", "Detalle", "Debe", "Haber", "Saldo"]],
    body: statement.lines.map((line) => [
      line.date,
      line.receipt ?? "",
      line.detail,
      amount(line.debit),
      amount(line.credit),
      formatPesos(line.balance),
    ]),
    foot: [
      [
        { content: "Totales", colSpan: 3 },
        formatPesos(statement.debit),
        formatPesos(statement.credit),
        formatPesos(statement.balance),
      ],
    ],
    showFoot: "lastPage",
    styles: { fontSize: 9 },
    headStyles: { fillColor: [7, 48, 71] },
    footStyles: { fillColor: [221, 240, 249], textColor: [7, 48, 71] },
    columnStyles: { 3: { cellWidth: 26 }, 4: { cellWidth: 26 }, 5: { cellWidth: 26 } },
    // Los importes a la derecha, también en el encabezado y los totales.
    didParseCell: ({ cell, column }) => {
      if (column.index >= 3) cell.styles.halign = "right";
    },
  });

  // jspdf-autotable deja acá dónde terminó la tabla.
  const { lastAutoTable } = pdf as unknown as {
    lastAutoTable: { finalY: number };
  };
  let y = lastAutoTable.finalY + 10;

  if (y > 285) {
    pdf.addPage();
    y = 20;
  }

  pdf
    .setFontSize(13)
    .text(`${balanceLabel}: ${formatPesos(Math.abs(statement.balance))}`, 14, y);

  return new File(
    [pdf.output("blob")],
    pdfFileName(`cuenta-corriente-${name}`),
    { type: "application/pdf" },
  );
}

export async function downloadStatement(data: StatementDocument): Promise<void> {
  downloadPdf(await createPdf(data));
}

export function sendStatement(data: StatementDocument): Promise<string> {
  return sendPdf(
    () => createPdf(data),
    `Hola ${data.name}, te mandamos tu cuenta corriente. ${data.balanceLabel}: ${formatPesos(Math.abs(data.statement.balance))}.`,
    data.phone,
  );
}
