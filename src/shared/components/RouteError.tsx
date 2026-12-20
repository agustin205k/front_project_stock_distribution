import { isRouteErrorResponse, useRouteError } from 'react-router-dom'

// Se muestra cuando una pantalla falla al dibujarse, en lugar de la página de error de React Router.
export function RouteError() {
  const error = useRouteError()
  console.error(error)

  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : null

  return (
    <section className="page">
      <header className="page-head">
        <h1>Algo salió mal</h1>
        <p>No se pudo mostrar esta pantalla.</p>
      </header>
      {detail && <p className="alert">{detail}</p>}
      <button type="button" onClick={() => window.location.reload()}>
        Recargar
      </button>
    </section>
  )
}
