import { useEffect } from 'react'
import { Outlet } from 'react-router'
import Navbar from './Navbar'
import GridAccesses from '../../shared/components/AccessGrid'
import Footer from '../../shared/components/Footer'
import { syncDelivery } from '../../features/delivery/utils/deliverySync'
import { resumeGpsSiCorresponde } from '../../features/delivery/utils/gpsEmitter'

function MainLayout() {
  useEffect(() => {
    void syncDelivery()
  }, [])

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
