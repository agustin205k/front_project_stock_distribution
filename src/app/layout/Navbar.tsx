import { useEffect, useState } from "react";
import { Container, Navbar as BootstrapNavbar, Button } from "react-bootstrap";
import { Link, useNavigate } from "react-router";
import AdminAccess from "./AdminAccess";
import { getUser, isAdmin, logout, type User } from "../../shared/api/api";
import { turnOffGps } from "../../features/delivery/utils/gpsEmitter";

type Theme = "claro" | "oscuro";

const THEME_TO_DEFAULT: Theme = "claro";

function getThemeInitial(): Theme {
  const user = getUser();

  if (!user?.email) return THEME_TO_DEFAULT;

  const themeSaved = localStorage.getItem(
    `agua-y-soda-tema-${user.email}`,
  );

  return themeSaved === "oscuro" ? "oscuro" : "claro";
}

function Navbar() {
  const navigate = useNavigate();

  const [user] = useState<User | null>(() => getUser());
  const [theme, setTheme] = useState<Theme>(() => getThemeInitial());

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);

    if (user?.email) {
      localStorage.setItem(`agua-y-soda-tema-${user.email}`, theme);
    }
  }, [theme, user]);

  function changeTheme() {
    setTheme((themeCurrent) =>
      themeCurrent === "claro" ? "oscuro" : "claro",
    );
  }

  function handleLogout() {
    turnOffGps();
    logout();
    navigate("/login");
  }

  return (
    <BootstrapNavbar expand="lg" className="navbar-azahares shadow-sm">
      <Container>
        <BootstrapNavbar.Brand
          as={Link}
          to="/dashboard"
          className="navbar-marca d-flex align-items-center gap-3"
        >
          <img
            src="/logo-azahares-CSBy2-4i.jpeg"
            alt="Logo de Azahares del Tafí"
            className="navbar-logo"
          />

          <span className="d-flex flex-column">
            <strong className="navbar-titulo">Azahares del Tafí</strong>
            <small className="navbar-subtitulo">Gestión y reparto</small>
          </span>
        </BootstrapNavbar.Brand>

        <div className="navbar-acciones">
          <AdminAccess />

          <Button
            type="button"
            variant="outline-light"
            className="navbar-boton-tema"
            onClick={changeTheme}
            aria-label={
              theme === "claro" ? "Activar modo oscuro" : "Activar modo claro"
            }
            title={
              theme === "claro"
                ? "Cambiar a modo oscuro"
                : "Cambiar a modo claro"
            }
          >
            {theme === "claro" ? "🌙" : "☀️"}
          </Button>

          {/* Sólo en administración: el repartidor no puede volver a
              habilitar el celular si cierra la sesión sin querer. */}
          {isAdmin(user) && (
            <Button
              variant="outline-primary"
              className="navbar-boton-salir"
              onClick={handleLogout}
            >
              Deshabilitar celular
            </Button>
          )}
        </div>
      </Container>
    </BootstrapNavbar>
  );
}

export default Navbar;
