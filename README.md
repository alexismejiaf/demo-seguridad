# Seguridad en el comercio electrónico

Demo interactiva del Equipo 4. En una sola página puedes recorrer cuatro casos: monitoreo de accesos, validación de pagos con Stripe, análisis forense de reembolsos y respuesta a un incidente de inyección SQL. Cada caso incluye una línea de tiempo y una bitácora. Los datos son simulados.

![Caso de pago en la demo, con un único despacho tras repetir el aviso](docs/demo.png)

## Requisitos

- Node.js 22 o superior, con npm.
- Git para clonar el repositorio.

## Ejecutar en local

1. Clona el repositorio y entra en la carpeta.

   ```bash
   git clone https://github.com/alexismejiaf/demo-seguridad.git
   cd demo-seguridad
   ```

2. Instala las dependencias.

   ```bash
   npm ci
   ```

3. Inicia el servidor.

   ```bash
   npm run dev
   ```

4. Abre [http://localhost:3000](http://localhost:3000). Para detener el servidor, presiona `Ctrl+C` en la terminal.
