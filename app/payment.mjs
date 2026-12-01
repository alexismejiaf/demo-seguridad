export const paymentOrder = { id: 'PED-1042', paymentId: 'pi_demo_1042', amount: 7850, currency: 'USD' }

export function processPaymentNotice(payment, notice, stripePayment, confirmedAt) {
  if (!notice.signatureValid) return { ...payment, response: 'Firma rechazada', httpStatus: 400, level: 'WARN' }
  if (!notice.withinTolerance) return { ...payment, response: 'Aviso fuera de plazo', httpStatus: 400, level: 'WARN' }
  if (payment.processedEvent === notice.id) return { ...payment, response: 'Aviso duplicado', httpStatus: 200, level: 'INFO' }
  if (notice.paymentId !== paymentOrder.paymentId || stripePayment?.id !== paymentOrder.paymentId ||
    stripePayment.orderId !== paymentOrder.id || stripePayment.status !== 'succeeded' ||
    stripePayment.currency !== paymentOrder.currency) {
    return { ...payment, response: 'Pago por conciliar', httpStatus: 200, level: 'WARN' }
  }
  if (stripePayment.amount !== paymentOrder.amount) return { ...payment, response: 'Importe por conciliar', httpStatus: 200, level: 'WARN' }
  if (payment.shipmentId) return { ...payment, response: 'Despacho existente', httpStatus: 200, level: 'INFO' }

  const shipmentId = 'ENV-1042'
  const confirmation = {
    orderId: paymentOrder.id,
    checkoutSessionId: stripePayment.checkoutSessionId,
    paymentIntentId: stripePayment.id,
    amount: stripePayment.amount,
    currency: stripePayment.currency,
    status: 'pagado',
    confirmedAt,
    eventId: notice.id,
    shipmentId,
  }
  return { ...payment, confirmation, processedEvent: notice.id, shipmentId, response: 'Pago conciliado', httpStatus: 200, level: 'INFO' }
}
