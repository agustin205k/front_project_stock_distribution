import type { ReactNode } from "react";

export type NameIcon =
  | "inicio"
  | "ventas"
  | "productos"
  | "historial"
  | "clientes"
  | "reparto"
  | "stock"
  | "nosotros"
  | "dinero"
  | "envase"
  | "reloj"
  | "gps"
  | "mapa"
  | "zonas"
  | "pedidos"
  | "caja"
  | "gastos"
  | "proveedores"
  | "compras";

// Los trazos son los del set de íconos de la demo (admin.js), para que se
// vean igual. "nosotros" y "reloj" no existen en la demo y son propios.
const SHAPES: Record<NameIcon, ReactNode> = {
  inicio: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4M7 11l3-3 3 3 4-4" />
    </>
  ),
  ventas: <path d="M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0" />,
  pedidos: <path d="M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0" />,
  productos: <path d="M4 8l8-5 8 5v8l-8 5-8-5zM4 8l8 5 8-5M12 13v8" />,
  historial: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />,
  clientes: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14c2 1 3 3 3 6" />
    </>
  ),
  reparto: (
    <>
      <path d="M2 7h12v10H2zM14 11h4l4 3v3h-8zM8 2v3M6.5 3.5h3" />
      <circle cx="6" cy="19" r="2" />
      <circle cx="17" cy="19" r="2" />
    </>
  ),
  stock: (
    <path d="M10 3h4v4c2 1 3 3 3 5v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-8c0-2 1-4 3-5zM7 14h10" />
  ),
  envase: (
    <path d="M10 3h4v4c2 1 3 3 3 5v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-8c0-2 1-4 3-5zM7 14h10" />
  ),
  nosotros: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.5v.5" />
    </>
  ),
  dinero: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <circle cx="12" cy="12.5" r="3" />
    </>
  ),
  caja: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <circle cx="12" cy="12.5" r="3" />
    </>
  ),
  reloj: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  gps: (
    <>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </>
  ),
  mapa: (
    <>
      <path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
  proveedores: <path d="M3 21V9l9-6 9 6v12zM8 21v-8h8v8M8 17h8" />,
  compras: (
    <>
      <path d="M3 4h2l2.5 11h10L20 7H6" />
      <circle cx="9" cy="19" r="1.5" />
      <circle cx="16" cy="19" r="1.5" />
    </>
  ),
  zonas: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  gastos: (
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM12 7v8M9.5 13a2.5 2 0 1 0 2.5-2 2.5 2 0 1 1 2.5-2" />
  ),
};

type IconProps = {
  name: NameIcon;
};

function Icon({ name }: IconProps) {
  return (
    <svg
      className="icono"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {SHAPES[name]}
    </svg>
  );
}

export default Icon;
