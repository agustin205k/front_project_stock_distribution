import { useEffect, useState } from "react";
import { Alert, Button } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import OptionsBig from "../../../shared/components/BigOptions";
import { getAliases, type TransferAlias } from "../api/transfers.api";
import NewAlias from "./NewAlias";

type AliasPickerProps = {
  value: string;
  onChange: (alias: string) => void;
  disabled?: boolean;
};

// "¿A qué alias?": los agendados como botones y uno para agendar otro.
function AliasPicker({ value, onChange, disabled }: AliasPickerProps) {
  const [aliases, setAliases] = useState<TransferAlias[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;

    getAliases()
      .then((list) => {
        if (live) setAliases(list);
      })
      .catch((errorLoad: unknown) => {
        if (live) setError(messageOf(errorLoad));
      });

    return () => {
      live = false;
    };
  }, []);

  function add(created: TransferAlias) {
    setAliases((current) => [
      ...(current ?? []).filter((item) => item._id !== created._id),
      created,
    ]);
    setAdding(false);
    setError("");
    onChange(created.alias);
  }

  return (
    <div className="mb-3">
      {error && <Alert variant="warning">{error}</Alert>}
      {!aliases && !error && <p className="text-muted">Cargando alias...</p>}

      {aliases && aliases.length > 0 && (
        <OptionsBig
          title="¿A qué alias?"
          value={value}
          onChange={onChange}
          disabled={disabled}
          options={aliases.map(({ alias, holder }) => ({
            value: alias,
            text: holder ? `${alias} · ${holder}` : alias,
          }))}
        />
      )}
      {aliases?.length === 0 && !adding && (
        <p className="text-muted">Todavía no hay ningún alias agendado.</p>
      )}

      {adding ? (
        <NewAlias onCreated={add} onCancel={() => setAdding(false)} />
      ) : (
        <Button
          size="sm"
          variant="outline-primary"
          disabled={disabled}
          onClick={() => setAdding(true)}
        >
          + Agendar otro alias
        </Button>
      )}
    </div>
  );
}

export default AliasPicker;
