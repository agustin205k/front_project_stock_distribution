/**
 * Registra el service worker de la PWA (public/sw.js).
 * Solo en producción: en desarrollo interferiría con la recarga de Vite.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.error('No se pudo registrar el service worker', error)
    })
  })
}
