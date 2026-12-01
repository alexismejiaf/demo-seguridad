import assert from 'node:assert/strict'
import test from 'node:test'
import { cases, getSteps, paymentCheckoutSteps } from './app/cases.mjs'
import { paymentOrder, processPaymentNotice } from './app/payment.mjs'

test('los cuatro casos tienen cronologías completas y estados de cierre', () => {
  assert.deepEqual(cases.map(({ id }) => id), ['monitoreo', 'pagos', 'reembolsos', 'buscador'])
  for (const scenario of cases) {
    for (const [index] of (scenario.variants ?? [scenario]).entries()) {
      const steps = getSteps(scenario, index)
      assert.ok(steps.length > 1)
      assert.equal(new Set(steps.map(({ time }) => time)).size, steps.length)
      assert.ok(steps.every(({ actor, title, detail, state }) => actor && title && detail && state))
    }
  }
  assert.equal(getSteps(cases[0]).at(-1).state, 'Escalado a investigación')
  assert.equal(getSteps(cases[2]).at(-1).state, 'Reapertura condicionada')
  assert.ok(getSteps(cases[3]).some(({ time, state }) => time === '03:22' && state === 'Contenido en 22 min'))
})

test('los escenarios de pago retienen los avisos incorrectos y conservan un único despacho tras repetir el correcto', () => {
  assert.deepEqual(cases[1].variants.map(({ label, steps }) => [label, steps.at(-2).state]), [
    ['Pago válido', '1 despacho autorizado'], ['Firma inválida', '0 despachos'],
    ['Cuerpo alterado', '0 despachos'], ['Pago válido con reintento', '1 despacho tras el reintento'],
  ])
  assert.deepEqual(cases[1].variants.map(({ steps }) => steps.at(-1).state), [
    'Pago confirmado en la tienda', 'Pedido pendiente en la tienda', 'Pedido pendiente en la tienda', 'Pago confirmado en la tienda',
  ])
  for (const { steps } of cases[1].variants) {
    assert.deepEqual(steps.slice(0, paymentCheckoutSteps.length), paymentCheckoutSteps)
    assert.equal(steps[paymentCheckoutSteps.length].state, 'Pendiente de confirmación')
    assert.deepEqual(steps.map(({ time }) => Number(time)), steps.map((_, index) => index + 1))
  }
})

test('la pasarela simulada conserva el aviso para reenviarlo y autoriza un solo despacho', () => {
  const confirmedAt = '2026-12-01T16:00:00.000Z'
  const outcomes = cases[1].variants.map(({ amount, signatureValid }) => {
    const notice = { id: 'evt_demo_1042', paymentId: paymentOrder.paymentId, signatureValid, withinTolerance: true }
    const charge = signatureValid ? {
      id: paymentOrder.paymentId, orderId: paymentOrder.id, checkoutSessionId: 'cs_demo_1042',
      currency: 'USD', status: 'succeeded', amount,
    } : null
    const delivered = processPaymentNotice({ notice, shipmentId: null, confirmation: null }, notice, charge, confirmedAt)
    assert.equal(delivered.notice, notice)
    const retried = processPaymentNotice(delivered, delivered.notice, charge, '2026-12-01T16:01:00.000Z')
    assert.deepEqual(delivered.confirmation, signatureValid ? {
      orderId: 'PED-1042', checkoutSessionId: 'cs_demo_1042', paymentIntentId: 'pi_demo_1042',
      amount: 7850, currency: 'USD', status: 'pagado', confirmedAt, eventId: notice.id, shipmentId: 'ENV-1042',
    } : null)
    assert.equal(retried.confirmation, delivered.confirmation)
    assert.equal(retried.httpStatus, delivered.httpStatus)
    assert.equal(retried.level, delivered.level)
    return [delivered.response, delivered.httpStatus, delivered.level, retried.response, retried.shipmentId]
  })
  assert.deepEqual(outcomes, [
    ['Pago conciliado', 200, 'INFO', 'Aviso duplicado', 'ENV-1042'],
    ['Firma rechazada', 400, 'WARN', 'Firma rechazada', null],
    ['Firma rechazada', 400, 'WARN', 'Firma rechazada', null],
    ['Pago conciliado', 200, 'INFO', 'Aviso duplicado', 'ENV-1042'],
  ])
})
