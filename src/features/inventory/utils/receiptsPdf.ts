import { formatPesos } from "../../../shared/utils/money";
import {
  downloadPdf,
  loadPdfLibrary,
  pdfFileName,
  sendPdf,
} from "../../../shared/utils/sharePdf";

export type Receipt = {
  // Las ventas viejas no tienen número.
  number?: string;
  // Fecha ya escrita para mostrar (22/12/2026).
  date: string;
  client: string;
  phone?: string;
  address?: string;
  items: {
    name: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
  // Importes en pesos.
  total: number;
  paymentMethod: string;
  paid: number;
};

const PAGE_END = 285;
const MARGIN = 14;

const sum = (receipts: Receipt[], value: (receipt: Receipt) => number) =>
  receipts.reduce((total, receipt) => total + value(receipt), 0);

const owed = (receipt: Receipt) => receipt.total - receipt.paid;

// Todas las boletas seguidas, sin cortar ninguna entre dos hojas. Con más de
// una, al final va el resumen.
async function createPdf(receipts: Receipt[], name: string): Promise<File> {
  const [{ jsPDF }, { autoTable }] = await loadPdfLibrary();
  const pdf = new jsPDF();
  let y = 18;

  const tableEnd = () =>
    (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY;

  for (const receipt of receipts) {
    // Encabezado (22), tabla (8 por renglón, con título y total) y pago (18).
    const height = 40 + (receipt.items.length + 2) * 8;

    if (y > 18 && y + height > PAGE_END) {
      pdf.addPage();
      y = 18;
    }

    pdf.setFontSize(14).text("Azahares del Tafí", MARGIN, y);
    pdf
      .setFontSize(11)
      .text(
        receipt.number ? `Boleta N.º ${receipt.number}` : "Boleta",
        196,
        y,
        { align: "right" },
      );
    pdf.setFontSize(10).text(`Cliente: ${receipt.client}`, MARGIN, y + 7);
    pdf.text(receipt.date, 196, y + 7, { align: "right" });
    if (receipt.address) {
      pdf.text(`Dirección: ${receipt.address}`, MARGIN, y + 13, {
        maxWidth: 180,
      });
    }

    autoTable(pdf, {
      startY: y + 17,
      head: [["Producto", "Cantidad", "Precio", "Subtotal"]],
      body: receipt.items.map((item) => [
        item.name,
        String(item.quantity),
        formatPesos(item.unitPrice),
        formatPesos(item.subtotal),
      ]),
      foot: [[{ content: "Total", colSpan: 3 }, formatPesos(receipt.total)]],
      showFoot: "lastPage",
      styles: { fontSize: 9 },
      headStyles: { fillColor: [7, 48, 71] },
      footStyles: { fillColor: [221, 240, 249], textColor: [7, 48, 71] },
      didParseCell: ({ cell, column }) => {
        if (column.index >= 1) cell.styles.halign = "right";
      },
    });

    y = tableEnd() + 6;
    pdf
      .setFontSize(10)
      .text(
        owed(receipt) > 0
          ? `Pago: ${receipt.paymentMethod} · Pagó ${formatPesos(receipt.paid)} · Queda debiendo ${formatPesos(owed(receipt))}`
          : `Pago: ${receipt.paymentMethod}`,
        MARGIN,
        y,
      );
    pdf.setDrawColor(200).line(MARGIN, y + 5, 196, y + 5);
    y += 15;
  }

  if (receipts.length > 1) {
    if (y + 24 > PAGE_END) {
      pdf.addPage();
      y = 18;
    }

    pdf
      .setFontSize(12)
      .text(
        `Total de ${receipts.length} boletas: ${formatPesos(sum(receipts, (receipt) => receipt.total))}`,
        MARGIN,
        y,
      );
    pdf
      .setFontSize(10)
      .text(
        `Pagado: ${formatPesos(sum(receipts, (receipt) => receipt.paid))} · Queda por cobrar: ${formatPesos(sum(receipts, owed))}`,
        MARGIN,
        y + 7,
      );
  }

  return new File([pdf.output("blob")], pdfFileName(name), {
    type: "application/pdf",
  });
}

const fileNameOf = (receipts: Receipt[], toClient: boolean) =>
  toClient
    ? `boleta-${receipts[0].client}-${receipts[0].date}`
    : `boletas-${receipts[0].date}`;

export async function downloadReceipts(
  receipts: Receipt[],
  toClient: boolean,
): Promise<void> {
  downloadPdf(await createPdf(receipts, fileNameOf(receipts, toClient)));
}

// Las de un cliente van a su WhatsApp. Las del día tienen datos de todos: el
// contacto lo elige quien las manda.
export function sendReceipts(
  receipts: Receipt[],
  toClient: boolean,
): Promise<string> {
  const total = formatPesos(sum(receipts, (receipt) => receipt.total));
  const { client, date, phone } = receipts[0];

  return sendPdf(
    () => createPdf(receipts, fileNameOf(receipts, toClient)),
    toClient
      ? `Hola ${client}, te mandamos la boleta de tu compra del ${date}. Total: ${total}.`
      : `Boletas del ${date}: ${receipts.length}. Total vendido: ${total}.`,
    toClient ? phone : "",
  );
}
