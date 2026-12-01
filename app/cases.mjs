const step = (time, actor, title, detail, state, tone = 'blue') =>
  ({ time, actor, title, detail, state, tone })

export const paymentCheckoutSteps = [
  step('01', 'Navegador', 'Selección en la tienda', 'El cliente agrega los audífonos al carrito y revisa el subtotal.', 'Carrito de compra'),
  step('02', 'Backend', 'Pedido creado', 'Al continuar al pago, el backend comprueba el precio y crea PED-1042 como pendiente. El navegador recibe el identificador y la URL de Checkout cuando la sesión está lista.', 'Pedido pendiente'),
  step('03', 'Stripe', 'Sesión de Checkout creada', 'El backend pide una sesión de pago a Stripe y la vincula con PED-1042. Stripe devuelve el ID y la URL de la sesión.', 'Sesión de pago lista'),
  step('04', 'Navegador', 'El cliente abre Stripe Checkout', 'El navegador abre la página de pago alojada por Stripe. El cliente revisa el total y confirma allí el pago de prueba. Stripe devuelve al navegador a la tienda por separado del webhook.', 'Checkout en el navegador'),
]

const firstOrderStatusStep = step('05', 'Navegador', 'Primera consulta al volver a la tienda',
  'Al regresar de Stripe Checkout, el navegador consulta PED-1042. En esta simulación, todavía se está esperando el webhook y el backend devuelve pendiente.', 'Pendiente de confirmación', 'amber')

const successfulPaymentSteps = [
  ...paymentCheckoutSteps,
  firstOrderStatusStep,
  step('06', 'Backend', 'Firma y antigüedad verificadas', 'El SDK valida el aviso con el cuerpo original, la cabecera y el secreto del endpoint.', 'Aviso autenticado'),
  step('07', 'Stripe', 'Pago exitoso y conciliado', 'El backend confirma el pago vinculado a PED-1042, su estado exitoso y la coincidencia del importe y la moneda.', 'USD 78.50 conciliados', 'green'),
  step('08', 'Backend', 'El pedido queda pagado', 'El backend autoriza el despacho ENV-1042 y lo vincula con el aviso, el pago en Stripe y el pedido PED-1042.', '1 despacho autorizado', 'green'),
]

const orderStatusStep = (time, paid) => step(time, 'Navegador', 'La tienda consulta el pedido',
  paid
    ? 'Después de procesar el webhook, el navegador vuelve a consultar PED-1042. El backend devuelve pagado y la tienda muestra la confirmación.'
    : 'El navegador vuelve a consultar PED-1042. Como el backend rechazó el aviso, devuelve pendiente y la tienda mantiene ese estado.',
  paid ? 'Pago confirmado en la tienda' : 'Pedido pendiente en la tienda', paid ? 'green' : 'amber')

export const cases = [
  {
    id: 'monitoreo', title: 'Monitoreo', card: 'De cinco fallos a una alerta', reference: 'OWASP A09 · Registro y monitoreo',
    summary: 'Sigue cómo el SIEM relaciona los eventos de una sesión y cómo un analista decide si escalar.',
    evidence: [
      ['Identidad', 'Cuenta, sesión, resultado y origen'],
      ['Backend', 'Recurso protegido y respuesta 403'],
      ['SIEM', 'Eventos normalizados y correlación'],
    ],
    steps: [
      step('09:00', 'Navegador', 'Comienza la ventana de observación', 'El backend registra cada intento con hora, cuenta, origen y resultado. El SIEM centraliza los eventos.', 'Observando'),
      step('09:02', 'Backend', 'Cinco intentos fallidos', 'Cinco fallos en la misma cuenta durante una ventana corta activan una señal de autenticación.', 'Señal de autenticación', 'amber'),
      step('09:03', 'Identidad', 'Inicio válido desde un origen inusual', 'El registro de identidad vincula el acceso exitoso con la cuenta que acumuló los fallos.', 'Sesión bajo revisión', 'amber'),
      step('09:04', 'Backend', 'Acceso a recurso restringido denegado', 'El backend aplica los permisos y registra una respuesta 403 en la misma sesión.', 'Acceso denegado', 'amber'),
      step('09:05', 'SIEM', 'Alerta por eventos correlacionados', 'El SIEM relaciona hora, cuenta, sesión y recurso. La secuencia eleva la prioridad de revisión.', 'Alerta generada', 'amber'),
      step('09:07', 'SOC', 'El analista revisa y escala', 'El analista contrasta la secuencia con la actividad habitual y escala para investigar la sesión. La identidad de quien operó sigue por confirmar.', 'Escalado a investigación', 'green'),
    ],
  },
  {
    id: 'pagos', title: 'Webhooks de pago', card: 'Validación del pedido PED-1042', reference: 'OWASP A08 · Integridad de datos',
    summary: 'Simula un cobro en la pasarela y comprueba cómo su webhook actualiza el pedido de los audífonos.',
    evidence: [
      ['Pedido', 'PED-1042 · USD 78.50 esperados'],
      ['Firma', 'Cuerpo original, cabecera y antigüedad'],
      ['Conciliación', 'Pago vinculado, moneda, estado e importe'],
    ],
    variants: [
      {
        label: 'Pago válido', amount: 7850, signatureValid: true, steps: [...successfulPaymentSteps, orderStatusStep('09', true)],
      },
      {
        label: 'Firma inválida', amount: 7850, signatureValid: false, steps: [
          ...paymentCheckoutSteps,
          firstOrderStatusStep,
          step('06', 'Backend', 'Aviso recibido', 'El aviso declara USD 78.50. El backend conserva el cuerpo original y lee la cabecera Stripe-Signature.', 'Firma por verificar'),
          step('07', 'Backend', 'La verificación de firma falla', 'El SDK comprueba la firma HMAC-SHA256 y la antigüedad del aviso. El resultado de firma de este escenario es inválido.', 'Aviso rechazado', 'red'),
          step('08', 'Backend', 'El pedido sigue pendiente', 'El backend registra el rechazo para contrastarlo con las entregas registradas en Stripe. Quedan cero despachos.', '0 despachos', 'red'),
          orderStatusStep('09', false),
        ],
      },
      {
        label: 'Cuerpo alterado', amount: 7850, signatureValid: false, bodyAltered: true, originalAmount: 7050, steps: [
          ...paymentCheckoutSteps,
          firstOrderStatusStep,
          step('06', 'Backend', 'Aviso recibido', 'El cuerpo recibido muestra USD 78.50 donde el cuerpo original indicaba USD 70.50.', 'Firma por verificar'),
          step('07', 'Backend', 'La firma ya no coincide', 'El resultado simulado de la verificación indica que la firma no corresponde al cuerpo recibido.', 'Aviso rechazado', 'red'),
          step('08', 'Backend', 'El pedido sigue pendiente', 'El servidor detiene el procesamiento antes de consultar el cobro. Quedan cero despachos.', '0 despachos', 'red'),
          orderStatusStep('09', false),
        ],
      },
      {
        label: 'Pago válido con reintento', amount: 7850, signatureValid: true, retry: true, steps: [
          ...successfulPaymentSteps,
          step('09', 'Backend', 'El mismo aviso llega otra vez', 'El backend reconoce el evento y la orden existente. Registra la entrega repetida y conserva el único despacho.', '1 despacho tras el reintento', 'green'),
          orderStatusStep('10', true),
        ],
      },
    ],
  },
  {
    id: 'reembolsos', title: 'Análisis forense', card: 'Reembolsos sin ticket', reference: 'IR-2026-1127-004 · 27 de noviembre de 2026',
    summary: 'Reconstruye el incidente desde los movimientos registrados en Stripe hasta los criterios para reabrir los reembolsos.',
    evidence: [
      ['Navegador', 'Estado del pedido y notificaciones'],
      ['Backend', 'Cola, ticket, cuenta, sesión y aprobación'],
      ['Identidad', 'Inicio de sesión, revocación y permisos'],
      ['Stripe', 'ID de pago y reembolso, moneda y estado'],
    ],
    steps: [
      step('14:06', 'Stripe', 'Stripe procesa P-1048', 'El primer reembolso parcial se procesa por USD 34. El backend lo vincula con la cuenta de soporte.', 'USD 34 procesados'),
      step('14:10', 'Stripe', 'Stripe procesa P-1052', 'El segundo reembolso parcial, por USD 49, queda vinculado a la misma cuenta de soporte.', 'USD 83 procesados'),
      step('14:11', 'Backend', 'P-1059 entra en la cola', 'Una tercera solicitud queda en la cola interna del comercio, pendiente de enviarse a Stripe.', 'P-1059 en cola', 'amber'),
      step('14:12', 'SIEM', 'Alerta por dos reembolsos sin ticket', 'La regla detecta la cercanía temporal, la misma cuenta y la ausencia de tickets de devolución.', 'Alerta generada', 'amber'),
      step('14:16', 'SOC', 'Conciliación y preservación', 'El analista cruza pedidos y referencias. Preserva originales con acceso restringido, verifica copias con SHA-256 y documenta la cadena de custodia. Mantiene las horas originales y las normaliza a UTC al correlacionar.', '2 procesados · 1 en cola'),
      step('14:20', 'Identidad', 'Sesión revocada y P-1059 retenido', 'Operaciones revoca la sesión y suspende el permiso de reembolso. La identidad de quien operaba la sesión sigue en investigación.', 'P-1059 retenido', 'amber'),
      step('14:40', 'Backend', 'Se define la corrección de autorización', 'El flujo debe exigir un ticket válido, separar solicitud y aprobación y dar a cada rol solo los permisos necesarios.', 'Control por corregir', 'amber'),
      step('Criterios', 'SOC', 'Recuperación por etapas', 'Antes de reabrir, Finanzas concilia los USD 83 y el equipo prueba los rechazos y el registro único de operaciones legítimas. P-1059 sigue en revisión. El responsable autoriza la reapertura gradual con vigilancia de discrepancias.', 'Reapertura condicionada'),
    ],
  },
  {
    id: 'buscador', title: 'Incidente SQL', card: 'Respuesta de guardia a las 03:00', reference: 'IR-2026-1130-001 · 30 de noviembre de 2026',
    summary: 'Observa cómo el equipo de guardia detecta, contiene y documenta un intento de inyección SQL en el buscador.',
    evidence: [
      ['WAF y SIEM', 'Alertas y bloqueo del origen'],
      ['Backend', 'Errores HTTP 500 y disponibilidad'],
      ['Base de datos', 'Registros de acceso y cambios'],
      ['Stripe', 'Revisión de pagos y reembolsos'],
    ],
    steps: [
      step('02:41', 'WAF', 'Actividad anómala en el buscador', 'El cortafuegos de aplicaciones registra solicitudes sospechosas. La regla del buscador funciona en modo alerta.', 'Anomalía registrada', 'amber'),
      step('02:55', 'Backend', 'Aumentan los errores 500', 'Los registros del backend y de la base de datos muestran un aumento de errores y una degradación parcial del buscador.', 'Buscador degradado', 'amber'),
      step('03:00', 'SIEM', 'Alerta de severidad alta', 'El SIEM correlaciona las señales y notifica al analista de guardia.', 'Severidad alta', 'red'),
      step('03:05', 'SOC', 'El analista abre el expediente', 'El analista contrasta los registros y abre IR-2026-1130-001.', 'Expediente abierto'),
      step('03:10', 'SOC', 'Escalamiento al responsable de seguridad', 'El analista escala al nivel 2 y al CISO. El equipo declara el incidente.', 'Incidente declarado', 'amber'),
      step('03:15', 'WAF', 'Bloqueo del origen', 'Infraestructura bloquea el origen y activa una regla de bloqueo específica en el cortafuegos para el buscador.', 'Bloqueo activo'),
      step('03:22', 'SOC', 'Contención inicial completada', 'Los registros dejan de mostrar la actividad, 22 minutos después de la alerta. La degradación parcial duró unos 20 minutos.', 'Contenido en 22 min', 'green'),
      step('03:30', 'SOC', 'Evidencia preservada', 'El equipo conserva registros, datos de tráfico e instantánea de la base de datos, con hashes y cadena de custodia.', 'Evidencia preservada'),
      step('04:30', 'Base de datos', 'Revisión de acceso e integridad', 'En los registros examinados no apareció evidencia de acceso a datos de clientes ni de modificaciones en la base de datos.', 'Alcance delimitado'),
      step('05:30', 'Stripe', 'Conciliación de pagos y reembolsos', 'La revisión de Stripe no encuentra operaciones anómalas. El equipo aplica la rotación preventiva prevista en el informe.', 'Stripe sin anomalías', 'green'),
      step('08:00', 'SOC', 'Informe preliminar y parche programado', 'Desarrollo programa consultas parametrizadas. Antes de la reapertura, debe validar el parche con pruebas de regresión y activar monitoreo reforzado.', 'Parche programado'),
    ],
  },
]

export function getSteps(scenario, variant = 0) {
  return scenario.variants?.[variant]?.steps ?? scenario.steps
}
