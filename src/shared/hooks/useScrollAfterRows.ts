import { useLayoutEffect, useRef, type DependencyList } from 'react'

/**
 * Limita la altura del contenedor de una tabla para que se vean solo las primeras `rows`
 * filas (más el encabezado); el resto se ve con scroll. La altura se mide sobre las filas
 * reales, porque en pantallas chicas una fila puede ocupar varias líneas, y se recalcula
 * cuando la tabla cambia de tamaño.
 *
 * El contenedor lleva la clase `table-scroll` y la tabla adentro, la clase `table`.
 */
export function useScrollAfterRows(rows: number, deps: DependencyList) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const tableRef = useRef<HTMLTableElement>(null)

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current
    const table = tableRef.current
    if (!wrapper || !table) return

    const fit = () => {
      const bodyRows = table.tBodies[0]?.rows
      if (!bodyRows || bodyRows.length <= rows) {
        wrapper.style.maxHeight = ''
        return
      }
      const header = table.tHead?.offsetHeight ?? 0
      const first = bodyRows[0]
      const last = bodyRows[rows - 1]
      wrapper.style.maxHeight = `${header + last.offsetTop + last.offsetHeight - first.offsetTop}px`
    }

    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(table)
    return () => observer.disconnect()
    // Las dependencias las define quien usa el hook (por ejemplo, la lista que se muestra).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, ...deps])

  return { wrapperRef, tableRef }
}
