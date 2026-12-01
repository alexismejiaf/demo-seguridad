import assert from 'node:assert/strict'
import test from 'node:test'
import { cases, getSteps } from './app/cases.mjs'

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
  assert.deepEqual([0, 1, 2].map((index) => getSteps(cases[1], index).at(-1).state), [
    '0 despachos', '0 despachos', '1 despacho tras el reintento',
  ])
})
