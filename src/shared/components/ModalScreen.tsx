import type { ReactNode } from "react";
import { Modal } from "react-bootstrap";
import { useLocation, useNavigate } from "react-router";

type StatusWithBackground = {
  fondo?: { pathname: string; search: string; hash: string };
};

function ScreenModal({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const status = (location.state ?? {}) as StatusWithBackground;

  function close() {
    navigate(status.fondo?.pathname ?? "/sales", { state: location.state });
  }

  return (
    <Modal
      show
      onHide={close}
      animation={false}
      centered
      scrollable
      size="lg"
      dialogClassName="ventas-modal-accion"
    >
      <Modal.Header closeButton />
      <Modal.Body className="p-0">{children}</Modal.Body>
    </Modal>
  );
}

export default ScreenModal;
