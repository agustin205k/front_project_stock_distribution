import { formatPesos } from "./money";
import { normalizePhone } from "./phone";
import type { Statement } from "./statement";

export type StatementDocument = {
  // De quién es la cuenta.
  name: string;
  phone?: string;
  balanceLabel: string;
  statement: Statement;
};

// La librería pesa: se baja recién cuando se abre una cuenta corriente.
const loadLibrary = () =>
  Promise.all([import("jspdf"), import("jspdf-autotable")]);

export function preparePdf(): void {
  loadLibrary().catch(() => {
    // Sin conexión: se vuelve a intentar al tocar el botón.
  });
}

async function createPdf(data: StatementDocument): Promise<File> {
  const [{ jsPDF }, { autoTable }] = await loadLibrary();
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

  const fileName = `cuenta-corriente-${name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .toLowerCase()}.pdf`;

  return new File([pdf.output("blob")], fileName, { type: "application/pdf" });
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");

  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function downloadStatement(data: StatementDocument): Promise<void> {
  download(await createPdf(data));
}

// En el celular abre el menú de compartir con el PDF adjunto (ahí se elige
// WhatsApp). En la computadora WhatsApp no deja adjuntar desde otra página:
// se descarga el PDF y se abre el chat. Devuelve qué falta hacer, si algo falta.
export async function sendStatement(data: StatementDocument): Promise<string> {
  const isPhone = window.matchMedia("(pointer: coarse)").matches;
  // La pestaña se abre antes de esperar nada: si no, el navegador la bloquea.
  const chat = isPhone ? null : window.open("", "_blank");

  try {
    const file = await createPdf(data);
    const text = `Hola ${data.name}, te mandamos tu cuenta corriente. ${data.balanceLabel}: ${formatPesos(Math.abs(data.statement.balance))}.`;

    if (isPhone && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return "";
    }

    const phone = normalizePhone(data.phone ?? "");
    const url = `https://wa.me/${phone ? `549${phone}` : ""}?text=${encodeURIComponent(text)}`;

    download(file);
    if (chat) chat.location.href = url;
    else window.open(url, "_blank");

    return "El PDF quedó descargado: adjuntalo en el chat de WhatsApp que se abrió.";
  } catch (error) {
    chat?.close();
    // Cerró el menú de compartir sin mandar nada.
    if (error instanceof DOMException && error.name === "AbortError") return "";
    throw error;
  }
}
