import './globals.css'

export const metadata = {
  title: 'Seguridad en el comercio electrónico | Equipo 4',
  description: 'Laboratorio interactivo de monitoreo, validación de pagos y respuesta a incidentes en una tienda en línea.',
  openGraph: {
    title: 'Seguridad en el comercio electrónico',
    description: 'Cuatro casos interactivos de monitoreo y respuesta a incidentes.',
    type: 'website',
  },
}

export default function RootLayout({ children }) {
  return <html lang="es" data-type="software"><body>{children}</body></html>
}
