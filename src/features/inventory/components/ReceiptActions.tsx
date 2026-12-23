import { useEffect, useState } from "react";
import { Alert, Button } from "react-bootstrap";
import { preparePdf } from "../../../shared/utils/sharePdf";
import {
  downloadReceipts,
  sendReceipts,
  type Receipt,
} from "../utils/receiptsPdf";

type ReceiptActionsProps = {
  receipts: Receipt[];
  title?: string;
  // Las boletas son de un solo cliente y se mandan a su WhatsApp.
  toClient?: boolean;
  className?: string;
};

function ReceiptActions({
  receipts,
  title,
  toClient = false,
  className,
}: ReceiptActionsProps) {
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(preparePdf, []);

  if (receipts.length === 0) return null;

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

  return (
    <div className={className}>
      {title && (
        <h5 className="mb-2">
          {title} ({receipts.length})
        </h5>
      )}

      <div className="d-flex flex-wrap gap-2">
        <Button
          variant="success"
          disabled={working}
          onClick={() => void run(() => sendReceipts(receipts, toClient))}
        >
          {working
            ? "Preparando..."
            : toClient
              ? "Enviar boleta por WhatsApp"
              : "Enviar boletas por WhatsApp"}
        </Button>
        <Button
          variant="outline-primary"
          disabled={working}
          onClick={() => void run(() => downloadReceipts(receipts, toClient))}
        >
          Descargar PDF
        </Button>
      </div>

      {notice && <Alert variant="info" className="mt-2 mb-0">{notice}</Alert>}
      {error && <Alert variant="danger" className="mt-2 mb-0">{error}</Alert>}
    </div>
  );
}

export default ReceiptActions;
