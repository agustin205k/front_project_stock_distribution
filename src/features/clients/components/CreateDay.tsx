import { useState } from "react";
import { Button, Dropdown, Modal } from "react-bootstrap";
import { DAYS_OF__WEEK, type DayWeek } from "../../../shared/utils/days";
import { useDays } from "../../../shared/hooks/useDays";

type CreateDayProps = {
  onCreated?: (day: DayWeek) => void;
  inUse?: readonly string[];
};

function CreateDay({ onCreated, inUse = [] }: CreateDayProps) {
  const { days, missing, create, remove } = useDays();
  const [toRemove, setToRemove] = useState<DayWeek | null>(null);

  const active = DAYS_OF__WEEK.filter(
    (day) => days.includes(day) || inUse.includes(day),
  );

  return (
    <>
      <Dropdown className="d-inline-block crear-dia">
        <Dropdown.Toggle type="button" size="sm" variant="outline-secondary">
          Crear o quitar día
        </Dropdown.Toggle>

        <Dropdown.Menu>
          {missing.map((day) => (
            <Dropdown.Item
              key={day}
              onClick={() => {
                create(day);
                onCreated?.(day);
              }}
            >
              Crear {day}
            </Dropdown.Item>
          ))}

          {missing.length > 0 && active.length > 0 && <Dropdown.Divider />}

          {active.map((day) => {
            const busy = inUse.includes(day);

            return (
              <Dropdown.Item
                key={day}
                disabled={busy}
                onClick={() => setToRemove(day)}
              >
                Quitar {day}
                {busy ? " (en uso)" : ""}
              </Dropdown.Item>
            );
          })}
        </Dropdown.Menu>
      </Dropdown>

      <Modal
        show={toRemove !== null}
        onHide={() => setToRemove(null)}
        animation={false}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">¿Quitar el día {toRemove}?</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <p className="mb-2">
            El día {toRemove} deja de aparecer en la lista de días de reparto.
          </p>
          <p className="mb-0 text-muted small">
            No se borra ningún cliente, venta ni reparto. Lo podés volver a
            crear cuando lo necesites.
          </p>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setToRemove(null)}>
            Cancelar
          </Button>
          <Button
            variant="warning"
            onClick={() => {
              if (toRemove) remove(toRemove);
              setToRemove(null);
            }}
          >
            Sí, quitar
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}

export default CreateDay;
