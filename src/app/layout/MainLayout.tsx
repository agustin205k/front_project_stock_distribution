import { useEffect } from 'react'
import { Outlet } from 'react-router'
import Navbar from './Navbar'
import GridAccesses from '../../shared/components/AccessGrid'
import Footer from '../../shared/components/Footer'
import { syncDelivery } from '../../features/delivery/utils/deliverySync'
import { resumeGpsSiCorresponde } from '../../features/delivery/utils/gpsEmitter'

function MainLayout() {
  // Al entrar a la app se trae el reparto activo del servidor (y se envía
  // lo que haya quedado pendiente), para que Ventas y el resto de las
  // pantallas tengan el espejo local al día aunque el reparto se haya
  // iniciado desde otro dispositivo.
  useEffect(() => {
    void syncDelivery()
  }, [])

  // Si el GPS estaba encendido antes de recargar, sigue enviando la
  // posición del camión.
  useEffect(() => {
    resumeGpsSiCorresponde()
  }, [])

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      <GridAccesses />

      <main className="flex-grow-1">
        <Outlet />
      </main>

      <Footer />
    </div>
  )
}

export default MainLayout
