import { normalizePhone } from "./phone";

// La librería pesa: se baja recién cuando se abre una pantalla con PDF.
export const loadPdfLibrary = () =>
  Promise.all([import("jspdf"), import("jspdf-autotable")]);

export function preparePdf(): void {
  loadPdfLibrary().catch(() => {
    // Sin conexión: se vuelve a intentar al tocar el botón.
  });
}

export function pdfFileName(text: string): string {
  return `${text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .toLowerCase()}.pdf`;
}

export function downloadPdf(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");

  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// En el celular abre el menú de compartir con el PDF adjunto (ahí se elige
// WhatsApp). En la computadora WhatsApp no deja adjuntar desde otra página:
// se descarga el PDF y se abre el chat (sin teléfono, WhatsApp pide elegir el
// contacto). Devuelve qué falta hacer, si algo falta.
export async function sendPdf(
  create: () => Promise<File>,
  text: string,
  phoneText = "",
): Promise<string> {
  const isPhone = window.matchMedia("(pointer: coarse)").matches;
  // La pestaña se abre antes de esperar nada: si no, el navegador la bloquea.
  const chat = isPhone ? null : window.open("", "_blank");

  try {
    const file = await create();

    if (isPhone && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return "";
    }

    const phone = normalizePhone(phoneText);
    const url = `https://wa.me/${phone ? `549${phone}` : ""}?text=${encodeURIComponent(text)}`;

    downloadPdf(file);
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
