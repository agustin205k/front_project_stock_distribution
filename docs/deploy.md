# Publicación del frontend en Vercel

La guía completa (backend, base de datos y copias de seguridad) está en el
repositorio del Backend: `docs/deploy-y-backups.md`.

## Pasos

1. En Vercel: *Add New → Project* e importá este repositorio. `vercel.json` ya
   configura Vite, el comando `pnpm build` y la carpeta `dist`.
2. *Environment Variables*: `VITE_API_URL=https://<backend>.vercel.app` (sin barra
   final). Se lee al compilar: si la cambiás, volvé a desplegar.
3. *Deploy*.
4. Copiá la URL del frontend en la variable `CORS_ORIGIN` del backend y volvé a
   desplegar el backend.

## Rutas

`vercel.json` redirige cualquier ruta a `index.html`, para que React Router
resuelva `/pedidos`, `/reparto/seguimiento`, etc. al recargar la página o al abrir
un enlace directo. Los archivos que existen (JS, CSS, imágenes) se sirven tal cual.
