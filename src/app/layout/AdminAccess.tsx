import { useState } from "react";
import { Button } from "react-bootstrap";
import { useNavigate } from "react-router";
import { getUser, isAdmin, leaveAdmin } from "../../shared/api/api";
import AccountSettings from "./AccountSettings";

function AdminAccess() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  if (!isAdmin(getUser())) {
    return (
      <Button
        type="button"
        variant="outline-light"
        className="navbar-boton-salir"
        onClick={() => navigate("/login")}
      >
        Administración
      </Button>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="outline-light"
        className="navbar-boton-salir"
        onClick={() => {
          leaveAdmin();
          window.location.assign("/");
        }}
      >
        Salir de administración
      </Button>
      <Button
        type="button"
        variant="outline-light"
        className="navbar-boton-salir"
        onClick={() => setOpen(true)}
      >
        Cuenta
      </Button>

      {open && <AccountSettings onClose={() => setOpen(false)} />}
    </>
  );
}

export default AdminAccess;
