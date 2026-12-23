import { Link, useLocation } from "react-router";
import Icon, { type NameIcon } from "./Icon";
import { getUser } from "../api/api";

type Access = {
  route: string;
  text: string;
  icono: NameIcon;
  // Si se indica, sólo lo ven esos roles (por defecto lo ven todos).
  onlyAdmin?: boolean;
};

const ACCESSES: Access[] = [
  { route: "/dashboard", text: "Inicio", icono: "inicio" },
  { route: "/sales", text: "Ventas", icono: "ventas" },
  { route: "/inventory", text: "Historial de ventas", icono: "historial", onlyAdmin: true },
  { route: "/clients", text: "Clientes", icono: "clientes" },
  { route: "/delivery", text: "Reparto", icono: "reparto" },
  { route: "/tracking", text: "Seguimiento GPS", icono: "gps", onlyAdmin: true },
  { route: "/inventory/receive", text: "Stock", icono: "stock" },
  { route: "/suppliers", text: "Proveedores", icono: "proveedores", onlyAdmin: true },
  { route: "/purchases", text: "Compras", icono: "compras", onlyAdmin: true },
  { route: "/cash", text: "Caja", icono: "caja", onlyAdmin: true },
  { route: "/expenses", text: "Gastos", icono: "gastos", onlyAdmin: true },
  { route: "/transfers", text: "Transferencias", icono: "dinero", onlyAdmin: true },
  { route: "/orders", text: "Pedidos", icono: "pedidos" },
  { route: "/tienda", text: "Tienda online", icono: "compras", onlyAdmin: true },
];

function GridAccesses() {
  const { pathname } = useLocation();
  const role = getUser()?.role;
  const canTodo = role === "admin";
  const accesses = ACCESSES.filter((access) => canTodo || !access.onlyAdmin);

  function isActive(route: string): boolean {
    return pathname === route || pathname.startsWith(`${route}/`);
  }

  return (
    <nav className="grilla-accesos" aria-label="Secciones">
      {accesses.map((access) => (
        <Link
          key={access.route}
          to={access.route}
          aria-current={isActive(access.route) ? "page" : undefined}
        >
          <Icon name={access.icono} />
          <span>{access.text}</span>
        </Link>
      ))}
    </nav>
  );
}

export default GridAccesses;
