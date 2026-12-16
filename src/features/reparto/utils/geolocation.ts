// Códigos de GeolocationPositionError.code.
const PERMISSION_DENIED = 1
const POSITION_UNAVAILABLE = 2

export function geolocationErrorMessage(code: number): string {
  if (code === PERMISSION_DENIED) {
    return 'Permiso de ubicación denegado. Habilitalo en el navegador para usar el GPS.'
  }
  if (code === POSITION_UNAVAILABLE) {
    return 'No se pudo obtener la ubicación. Revisá que el GPS del dispositivo esté activado.'
  }
  return 'Se agotó el tiempo esperando la ubicación. Intentá de nuevo.'
}

// La geolocalización del navegador solo funciona en HTTPS o en localhost.
export function getCurrentPoint(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Este dispositivo no permite obtener la ubicación.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      (error) => reject(new Error(geolocationErrorMessage(error.code))),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    )
  })
}
