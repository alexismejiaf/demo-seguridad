'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Activity, ArrowDown, ArrowLeft, ArrowRight, Check, ChevronRight, CircleDot, Clock3,
  CreditCard, Database, FileSearch, Fingerprint, Globe2, Headphones, ListChecks, Pause, Play,
  Lock, RotateCcw, Server, Shield, ShoppingCart, Terminal,
} from 'lucide-react'
import { cases, getSteps, paymentCheckoutSteps } from './cases.mjs'
import { paymentOrder, processPaymentNotice } from './payment.mjs'

const initialPayment = { processedEvent: null, shipmentId: null, confirmation: null, response: 'Sin entregas', deliveries: [] }
const usd = (amount) => `USD ${(amount / 100).toFixed(2)}`
const formatJson = (data) => JSON.stringify(data, null, 2)
const demoCheckoutSession = {
  id: 'cs_demo_1042', url: 'https://checkout.stripe.com/c/pay/cs_demo_1042',
  client_reference_id: paymentOrder.id, payment_status: 'unpaid',
}
const browserCheckoutStepIndex = paymentCheckoutSteps.length - 1
const firstOrderCheckStepIndex = paymentCheckoutSteps.length
const checkoutExchanges = [
  {
    title: 'Crear pedido', from: 'Navegador', to: 'Backend',
    request: 'POST /api/checkout', requestBody: { producto: 'audifonos', cantidad: 1 },
    status: 201, responseBody: { pedido: paymentOrder.id, estado: 'pendiente', total: usd(paymentOrder.amount), checkout_url: demoCheckoutSession.url },
  },
  {
    title: 'Sesión de Stripe', from: 'Backend', to: 'Stripe',
    request: 'POST /v1/checkout/sessions', contentType: 'application/x-www-form-urlencoded',
    requestBody: new URLSearchParams({
      mode: 'payment', client_reference_id: paymentOrder.id, 'line_items[0][price]': 'price_demo_audifonos',
      'line_items[0][quantity]': '1', success_url: `https://tienda.example/pedidos/${paymentOrder.id}`,
    }).toString(),
    status: 200, responseBody: demoCheckoutSession,
  },
  {
    title: 'Navegador en Stripe', from: 'Navegador', to: 'Stripe',
    request: `GET ${new URL(demoCheckoutSession.url).pathname}`,
    requestHeaders: 'Host: checkout.stripe.com\nAccept: text/html',
    status: 200, responseContentType: 'text/html',
    responseBody: '<title>Stripe Checkout · Pedido PED-1042 (simulado)</title>',
  },
]
const noticeTime = new Intl.DateTimeFormat('es-HN', {
  timeZone: 'America/Tegucigalpa', dateStyle: 'short', timeStyle: 'medium', hourCycle: 'h23',
})
const caseIcons = [Activity, CreditCard, Fingerprint, Database]
const storeStages = [
  { id: 'product', label: 'Producto', icon: Headphones },
  { id: 'cart', label: 'Carrito', icon: ShoppingCart },
  { id: 'checkout', label: 'Pago', icon: CreditCard },
  { id: 'order', label: 'Pedido', icon: Check },
]
const architecture = [
  { label: 'Navegador', note: 'Pedido y sesión', icon: Globe2 },
  { label: 'Backend', note: 'Decisiones y logs', icon: Server },
  { label: 'Stripe', note: 'Cobros y reembolsos', icon: CreditCard },
  { label: 'SIEM', note: 'Correlación de eventos', icon: Activity },
]

function ArchitectureDiagram({ actor, inline = false }) {
  const nodes = inline ? architecture.filter(({ label }) => label !== 'SIEM') : architecture
  return (
    <section className={inline ? 'architecture architecture-inline' : 'architecture'} aria-label="Arquitectura de la tienda">
      <div className="architecture-head flex items-center justify-between">
        <span className="flex items-center gap-2"><CircleDot size={14} aria-hidden="true" /> Arquitectura de la tienda</span>
        {inline ? <span className="architecture-actor" role="status">Activo · {actor}</span> : <span className="architecture-mode">SIMULACIÓN</span>}
      </div>
      <div className="architecture-map">
        {nodes.map(({ label, note, icon: Icon }) => (
          <div key={label} className={`arch-node ${label === 'SIEM' ? 'arch-siem' : ''}`} data-active={label === actor}>
            <span className="arch-icon"><Icon size={19} aria-hidden="true" /></span>
            <strong>{label}</strong>
            <span className="arch-note">{note}</span>
          </div>
        ))}
        <div className="arch-line from-browser" aria-hidden="true"><ChevronRight size={14} /></div>
        <div className="arch-line from-stripe" aria-hidden="true"><ChevronRight size={14} /></div>
        {!inline && <div className="arch-line from-backend" aria-hidden="true"><ChevronRight size={14} /></div>}
      </div>
    </section>
  )
}

function PaymentConfirmation({ confirmation }) {
  return (
    <section className="payment-confirmation" aria-labelledby="payment-confirmation-title">
      <h4 id="payment-confirmation-title">Registro del pago confirmado</h4>
      <dl>
        <div><dt>Pedido</dt><dd><code>{confirmation.orderId}</code></dd></div>
        <div><dt>Sesión de Checkout</dt><dd><code>{confirmation.checkoutSessionId}</code></dd></div>
        <div><dt>PaymentIntent</dt><dd><code>{confirmation.paymentIntentId}</code></dd></div>
        <div><dt>Importe recibido</dt><dd>{usd(confirmation.amount)} · {confirmation.amount} centavos</dd></div>
        <div><dt>Moneda</dt><dd>{confirmation.currency}</dd></div>
        <div><dt>Estado</dt><dd className="payment-confirmation-status">{confirmation.status}</dd></div>
        <div><dt>Fecha de confirmación</dt><dd><time dateTime={confirmation.confirmedAt}>{noticeTime.format(new Date(confirmation.confirmedAt))}</time></dd></div>
        <div><dt>Evento procesado</dt><dd><code>{confirmation.eventId}</code></dd></div>
        <div><dt>Despacho</dt><dd><code>{confirmation.shipmentId}</code></dd></div>
      </dl>
    </section>
  )
}

function StoreLineItem() {
  return (
    <div className="store-line-item">
      <span className="store-line-icon"><Headphones size={19} aria-hidden="true" /></span>
      <div><strong>Audífonos inalámbricos</strong><p>1 unidad</p></div>
      <strong className="store-line-price">{usd(paymentOrder.amount)}</strong>
    </div>
  )
}

function PaymentExchanges({ actor, stepIndex, lastStep, checkoutReady, checkoutOpened, deliveries, orderChecks, confirmation, variant }) {
  const [selection, setSelection] = useState(null)
  const [selectedDelivery, setSelectedDelivery] = useState(null)
  const [selectedOrderCheck, setSelectedOrderCheck] = useState(null)
  const webhookIndex = checkoutExchanges.length
  const reviewingFirstCheck = stepIndex === firstOrderCheckStepIndex
  const reviewingOrder = reviewingFirstCheck || stepIndex === lastStep
  const automaticView = reviewingOrder ? webhookIndex + 1 : stepIndex > firstOrderCheckStepIndex ? webhookIndex : Math.max(0, stepIndex - 1)
  const view = selection?.stepIndex === stepIndex ? selection.view : automaticView
  const webhookView = view === webhookIndex
  const orderStatusView = view === webhookIndex + 1
  const browserView = view === webhookIndex - 1
  const automaticDelivery = automaticView === webhookIndex && stepIndex < lastStep - 1 ? deliveries[0] : deliveries.at(-1)
  const delivery = selectedDelivery?.stepIndex === stepIndex
    ? deliveries.find(({ id }) => id === selectedDelivery.id) ?? automaticDelivery
    : automaticDelivery
  const orderCheckIndex = selectedOrderCheck?.stepIndex === stepIndex ? selectedOrderCheck.index : reviewingFirstCheck ? 0 : orderChecks.length - 1
  const available = webhookView ? Boolean(delivery) : orderStatusView ? orderChecks.length > 0 : browserView ? checkoutOpened : checkoutReady
  const exchanges = [...checkoutExchanges, {
    title: 'Último webhook recibido', from: variant.signatureValid ? 'Stripe' : 'Origen sin verificar', to: 'Backend',
    request: 'POST /webhooks/pagos',
    requestBody: { evento: delivery?.eventId, pedido: paymentOrder.id, importe: usd(variant.amount) },
    status: delivery?.httpStatus,
    responseBody: { resultado: delivery?.response, despacho: delivery?.shipmentId },
  }, {
    title: 'Estado del pedido', from: 'Navegador', to: 'Backend',
    request: `GET /api/pedidos/${paymentOrder.id}`,
    requestHeaders: 'Accept: application/json',
    status: 200, responseBody: { pedido: paymentOrder.id, estado: orderChecks[orderCheckIndex] },
  }]
  const exchange = exchanges[view]
  const requestHeaders = exchange.requestHeaders ?? `Content-Type: ${exchange.contentType ?? 'application/json'}${webhookView ? '\nStripe-Signature: t=[marca de tiempo], v1=[firma simulada]' : ''}`
  const requestBody = typeof exchange.requestBody === 'string' ? exchange.requestBody : formatJson(exchange.requestBody)
  const responseBody = typeof exchange.responseBody === 'string' ? exchange.responseBody : formatJson(exchange.responseBody)
  const waitingMessage = orderStatusView ? 'La tienda consulta el pedido al volver de Stripe Checkout.' : webhookView ? 'Completa el pago simulado para ver el webhook.' : browserView ? 'Abre Stripe Checkout desde la tienda para ver este intercambio.' : 'Pulsa Continuar al pago para ver este intercambio.'

  return (
    <section className="payment-card payment-exchange" aria-labelledby="payment-technical-title">
      <ArchitectureDiagram actor={actor} inline />
      <div>
        <h4 id="payment-technical-title">Intercambios HTTP simulados</h4>
        <div className="payment-exchange-nav flex flex-wrap gap-2" role="group" aria-label="Intercambio HTTP">
          {exchanges.map(({ title }, target) => (
            <button key={title} type="button" className="secondary-button" aria-pressed={view === target} onClick={() => setSelection({ stepIndex, view: target })}>{title}</button>
          ))}
        </div>
        {webhookView && deliveries.length > 1 && (
          <label className="payment-delivery-select">
            Entrega del webhook
            <select value={delivery.id} onChange={(event) => setSelectedDelivery({ stepIndex, id: event.target.value })}>
              {deliveries.map((attempt, index) => <option value={attempt.id} key={attempt.id}>{index === 0 ? 'Inicial' : 'Reintento'} · {attempt.id}</option>)}
            </select>
          </label>
        )}
        {orderStatusView && orderChecks.length > 1 && (
          <label className="payment-delivery-select">
            Consulta del navegador
            <select value={orderCheckIndex} onChange={(event) => setSelectedOrderCheck({ stepIndex, index: Number(event.target.value) })}>
              <option value={0}>Al volver de Stripe</option>
              <option value={1}>Después del webhook</option>
            </select>
          </label>
        )}
        {available ? (
          <div className="payment-exchange-flow">
            <div className="payment-message">
              <h5>Request <span>· {exchange.from} → {exchange.to}</span></h5>
              <pre>{`${exchange.request}\n${requestHeaders}${requestBody ? `\n\n${requestBody}` : ''}`}</pre>
              {webhookView && variant.bodyAltered && (
                <p>Importe original <del>{usd(variant.originalAmount)}</del> · Recibido <strong>{usd(variant.amount)}</strong></p>
              )}
            </div>
            <div className="payment-message">
              <h5>Response <span>· {exchange.to} → {exchange.from}</span></h5>
              <pre>{`HTTP ${exchange.status}\nContent-Type: ${exchange.responseContentType ?? 'application/json'}\n\n${responseBody}`}</pre>
              {webhookView && (
                <p><strong>Verificación de firma</strong> · {variant.signatureValid ? 'Válida' : 'Inválida'}{variant.bodyAltered && ' porque el cuerpo recibido cambió'}</p>
              )}
            </div>
          </div>
        ) : <p>{waitingMessage}</p>}
        {webhookView && available && (
          <div className="payment-message payment-signature-check">
            <h5>Validación HMAC-SHA256 en el Backend</h5>
            <ol>
              <li>Extrae la marca de tiempo <code>t</code> y la firma <code>v1</code> de <code>Stripe-Signature</code>.</li>
              <li>Conserva el cuerpo exacto de la solicitud y combina <code>t</code>, un punto y el cuerpo original. El JSON anterior está formateado para la lectura.</li>
              <li>Calcula el HMAC-SHA256 de ese mensaje con el secreto <code>whsec_…</code> guardado en el servidor.</li>
              <li>Compara el resultado con <code>v1</code> en tiempo constante y verifica que la marca de tiempo esté dentro de la tolerancia.</li>
            </ol>
            <p><strong>Resultado simulado</strong> · {variant.signatureValid ? 'La firma coincide y el Backend puede verificar el pago.' : 'La firma no coincide. El Backend rechaza el aviso y conserva el pedido pendiente.'}</p>
          </div>
        )}
      </div>
      {confirmation && <PaymentConfirmation confirmation={confirmation} />}
    </section>
  )
}

export default function Home() {
  const [caseIndex, setCaseIndex] = useState(0)
  const [variantIndex, setVariantIndex] = useState(0)
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [payment, setPayment] = useState(initialPayment)
  const [purchaseStep, setPurchaseStep] = useState('product')
  const [checkoutProgress, setCheckoutProgress] = useState('idle')
  const [orderChecks, setOrderChecks] = useState([])
  const [noticeLog, setNoticeLog] = useState([])
  const deliverySequence = useRef(0)
  const paymentTimer = useRef(null)
  const acceptedNotices = noticeLog.filter(({ httpStatus }) => httpStatus >= 200 && httpStatus < 300).length
  const rejectedNotices = noticeLog.filter(({ httpStatus }) => httpStatus >= 400).length
  const duplicateNotices = noticeLog.filter(({ response }) => response === 'Aviso duplicado').length
  const scenario = cases[caseIndex]
  const paymentCase = scenario.id === 'pagos'
  const paymentVariant = scenario.variants?.[variantIndex]
  const checkoutReady = checkoutProgress !== 'idle'
  const checkoutOpened = checkoutProgress === 'opened'
  const noticeDelivered = payment.response !== initialPayment.response
  const buyerStatus = orderChecks.at(-1)
  const showingStripe = purchaseStep === 'stripe' && !buyerStatus
  const storeStage = buyerStatus ? 'order' : showingStripe ? 'checkout' : purchaseStep
  const storeStageIndex = storeStages.findIndex(({ id }) => id === storeStage)
  const steps = getSteps(scenario, variantIndex)
  const current = steps[index]
  const lastStep = steps.length - 1
  const last = index === lastStep
  const checkoutReachedStep = checkoutOpened ? browserCheckoutStepIndex : checkoutReady ? browserCheckoutStepIndex - 1 : 0
  const reachedStep = !paymentCase || orderChecks.length > 1 ? lastStep : noticeDelivered ? lastStep - 1 : buyerStatus ? firstOrderCheckStepIndex : checkoutReachedStep
  const CaseIcon = caseIcons[caseIndex]

  useEffect(() => {
    if (!playing || index >= reachedStep) return
    const timer = setTimeout(() => {
      setIndex(index + 1)
      if (index + 1 === reachedStep) setPlaying(false)
    }, paymentCase ? 3000 : 1800)
    return () => clearTimeout(timer)
  }, [playing, index, reachedStep, paymentCase])

  useEffect(() => () => clearTimeout(paymentTimer.current), [])

  function goTo(stepIndex) {
    setPlaying(false)
    setIndex(stepIndex)
  }

  function chooseCase(next) {
    setCaseIndex(next)
    setVariantIndex(0)
    reset()
  }

  function reset() {
    setNoticeLog([])
    resetPaymentFlow()
  }

  function resetPaymentFlow() {
    clearTimeout(paymentTimer.current)
    setPayment(initialPayment)
    setOrderChecks([])
    setPurchaseStep('product')
    setCheckoutProgress('idle')
    goTo(0)
  }

  function startCheckout() {
    if (!checkoutReady) setCheckoutProgress('session')
    setPurchaseStep('checkout')
  }

  function openStripeCheckout() {
    setCheckoutProgress('opened')
    setPurchaseStep('stripe')
  }

  function processCheckoutWebhook() {
    const notice = {
      id: `evt_demo_${String(deliverySequence.current + 1).padStart(4, '0')}`, paymentId: paymentOrder.paymentId,
      signatureValid: paymentVariant.signatureValid, withinTolerance: true,
    }
    const stripePayment = paymentVariant.signatureValid ? {
      id: paymentOrder.paymentId, orderId: paymentOrder.id, checkoutSessionId: demoCheckoutSession.id,
      amount: paymentVariant.amount, currency: paymentOrder.currency, status: 'succeeded',
    } : null
    let result = payment
    const deliveries = []
    const attemptCount = paymentVariant.retry ? 2 : 1
    for (let attempt = 0; attempt < attemptCount; attempt += 1) {
      const attemptNumber = String(++deliverySequence.current).padStart(4, '0')
      const receivedAt = new Date().toISOString()
      result = processPaymentNotice(result, notice, stripePayment, new Date().toISOString())
      deliveries.push({
        id: `ENT-${attemptNumber}`,
        time: receivedAt,
        eventId: notice.id,
        scenario: paymentVariant.label,
        response: result.response,
        httpStatus: result.httpStatus,
        level: result.level,
        shipmentId: result.shipmentId,
      })
    }
    setPayment({ ...result, deliveries })
    setNoticeLog((previous) => [...deliveries.toReversed(), ...previous].slice(0, 10))
    return result
  }

  function payForOrder() {
    setOrderChecks(['pendiente'])
    paymentTimer.current = setTimeout(() => {
      const result = processCheckoutWebhook()
      paymentTimer.current = setTimeout(() => {
        setOrderChecks((checks) => [...checks, result.shipmentId ? 'pagado' : 'pendiente'])
      }, 1500)
    }, 1500)
  }

  function play() {
    if (last) setIndex(0)
    setPlaying(!playing)
  }

  const stepPanel = (
    <div className="step-panel" aria-live="polite" aria-atomic="true">
      <div className="step-top flex flex-wrap items-center justify-between gap-2">
        <span className="step-counter">PASO {String(index + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}</span>
        <span className={`status ${current.tone}`}><span />{current.state}</span>
      </div>
      <h4>{current.title}</h4>
      <p>{current.detail}</p>
    </div>
  )

  const stepControls = (
    <div className="controls flex flex-wrap items-center gap-2">
      <button className="secondary-button icon-button" aria-label="Paso anterior" title="Paso anterior" type="button" disabled={index === 0} onClick={() => goTo(index - 1)}><ArrowLeft size={17} /></button>
      <button className="secondary-button" type="button" disabled={paymentCase && index === reachedStep && !last} onClick={play}>{playing ? <Pause size={16} /> : <Play size={16} />} {playing ? 'Pausar' : last ? 'Repetir flujo' : 'Reproducir'}</button>
      <button className="next-button" type="button" disabled={index === reachedStep} onClick={() => goTo(index + 1)}>Siguiente paso <ArrowRight size={17} /></button>
    </div>
  )

  const TimelineStep = paymentCase ? 'div' : 'button'
  const timeline = (
    <section className="timeline" aria-labelledby="timeline-title">
      <h4 id="timeline-title" className="panel-title"><Clock3 size={17} /> Línea de tiempo</h4>
      <ol>
        {steps.map((entry, stepIndex) => {
          const selected = stepIndex === index
          const complete = stepIndex < index
          return (
            <li key={entry.time}>
              <TimelineStep className="timeline-step" aria-current={selected ? 'step' : undefined}
                data-complete={complete} data-pending={stepIndex > reachedStep}
                {...(!paymentCase && { type: 'button', onClick: () => goTo(stepIndex) })}>
                <span className="timeline-dot">{complete && <Check size={11} />}</span>
                <span className="step-label"><strong>{entry.title}</strong><small>{entry.actor}</small></span>
                <span className="step-time">{entry.time}</span>
              </TimelineStep>
            </li>
          )
        })}
      </ol>
      {paymentCase && stepPanel}
      {paymentCase && stepControls}
    </section>
  )

  return (
    <>
      <a className="skip" href="#laboratorio">Saltar al laboratorio</a>
      <header className="site-header">
        <div className="wrap flex items-center justify-between gap-4">
          <a className="brand flex items-center gap-3" href="#inicio">
            <span className="brand-mark"><Shield size={18} /></span>
            <span>Seguridad <span className="brand-light">eCommerce</span></span>
          </a>
          <nav aria-label="Navegación principal" className="header-nav flex items-center gap-7">
            <a href="#laboratorio">Casos</a>
          </nav>
          <span className="team">Equipo 4</span>
        </div>
      </header>

      <main id="inicio">
        <section className="hero overflow-hidden" aria-labelledby="titulo" data-enter>
          <div className="wrap hero-grid grid items-center">
            <div className="hero-copy">
              <p className="eyebrow flex items-center gap-2"><span className="signal" /> DEMO INTERACTIVA</p>
              <h1 id="titulo">Seguridad en el<br className="wide-break" /> comercio electrónico</h1>
              <p className="hero-intro">Cuatro casos para seguir cómo una tienda con Stripe detecta anomalías, verifica pagos y responde a incidentes.</p>
              <a href="#laboratorio" className="hero-button inline-flex items-center gap-3">Explorar los casos <ArrowDown size={17} aria-hidden="true" /></a>
            </div>

            <ArchitectureDiagram actor={current.actor} />
          </div>
        </section>

        <section id="laboratorio" className="lab" aria-labelledby="casos">
          <div className="wrap">
            <div className="lab-heading">
              <h2 id="casos">Laboratorio de casos</h2>
              <p>Elige un caso y recorre su secuencia completa.</p>
            </div>
            <div className="case-grid grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Seleccionar caso">
              {cases.map((item, candidate) => {
                const Icon = caseIcons[candidate]
                return (
                  <button key={item.id} type="button" className="case-button" aria-pressed={caseIndex === candidate} onClick={() => chooseCase(candidate)}>
                    <span className="case-icon"><Icon size={19} aria-hidden="true" /></span>
                    <span className="case-label"><strong>{item.title}</strong><span>{item.card}</span></span>
                    <ChevronRight size={15} className="case-chevron" aria-hidden="true" />
                  </button>
                )
              })}
            </div>

            <article className="workspace" aria-labelledby="caso-activo">
              <div className="workspace-head">
                <div className="flex items-start gap-3">
                  <span className="workspace-icon"><CaseIcon size={22} aria-hidden="true" /></span>
                  <div>
                    <p className="reference">{scenario.reference}</p>
                    <h3 id="caso-activo">{scenario.card}</h3>
                    <p className="workspace-summary">{scenario.summary}</p>
                  </div>
                </div>
                <button type="button" className="secondary-button reset" onClick={reset}><RotateCcw size={15} /> Reiniciar</button>
              </div>

              {scenario.variants && (
                <div className="variants flex flex-wrap items-center gap-2" aria-label="Escenarios de pago">
                  <span className="variant-label">Escenario del servidor</span>
                  {scenario.variants.map((variant, candidate) => (
                    <button className="secondary-button" key={variant.label} type="button" aria-pressed={variantIndex === candidate}
                      onClick={() => { setVariantIndex(candidate); resetPaymentFlow() }}>{variant.label}</button>
                  ))}
                </div>
              )}

              <div className="workspace-grid grid" data-payment={paymentCase || undefined}>
                {paymentCase && (
                  <section className="payment-order" aria-labelledby="payment-order-title">
                    <div className="payment-card payment-store" data-hosted={showingStripe || undefined}>
                      <div className="payment-store-header">
                        <h4 id="payment-order-title">Tienda de demostración</h4>
                        <ol className="payment-store-stages" aria-label="Progreso de la compra">
                          {storeStages.map(({ id, label, icon: Icon }, stageIndex) => (
                            <li key={id} aria-current={storeStage === id ? 'step' : undefined} data-complete={stageIndex < storeStageIndex}>
                              <span className="payment-stage-icon">{stageIndex < storeStageIndex ? <Check size={15} aria-hidden="true" /> : <Icon size={15} aria-hidden="true" />}</span> {label}
                            </li>
                          ))}
                        </ol>
                      </div>
                      {!showingStripe && (
                        <div className="payment-product">
                          <div className="payment-product-art"><span><Headphones size={76} strokeWidth={1.35} aria-hidden="true" /></span></div>
                          <div className="payment-product-info">
                            <div>
                              <h5>Audífonos inalámbricos</h5>
                              <p>Conexión Bluetooth · Diadema acolchada</p>
                            </div>
                            <strong className="payment-price">{usd(paymentOrder.amount)}</strong>
                          </div>
                        </div>
                      )}
                      <div className="payment-checkout">
                        {buyerStatus ? (
                          <div className="payment-order-status" role="status">
                            <div className="payment-checkout-head" data-paid={buyerStatus === 'pagado'}>
                              <span className="store-order-icon">{buyerStatus === 'pagado' ? <Check size={20} aria-hidden="true" /> : <Clock3 size={20} aria-hidden="true" />}</span>
                              <div>
                                <h5>{buyerStatus === 'pagado' ? 'Pago confirmado' : 'Pendiente de confirmación'}</h5>
                                <p>Pedido {paymentOrder.id}</p>
                              </div>
                            </div>
                            <p>{buyerStatus === 'pagado' ? 'Tu pago se confirmó y el pedido se está preparando.' : orderChecks.length === 1 ? 'Estamos consultando el estado de tu pago.' : 'El pago aún no está confirmado. Tu pedido sigue pendiente.'}</p>
                            <StoreLineItem />
                          </div>
                        ) : purchaseStep === 'product' ? (
                          <>
                            <h5>Tu carrito</h5>
                            <div className="store-cart-empty"><ShoppingCart size={23} aria-hidden="true" /><p>El carrito está vacío.</p></div>
                            <div className="payment-actions store-cart-actions">
                              <button className="next-button rounded-lg" type="button" onClick={() => setPurchaseStep('cart')}>
                                <ShoppingCart size={16} aria-hidden="true" /> Agregar al carrito
                              </button>
                            </div>
                          </>
                        ) : purchaseStep === 'cart' ? (
                          <>
                            <h5>Tu carrito</h5>
                            <StoreLineItem />
                            <div className="payment-cart-total"><span>Total del carrito</span><strong>{usd(paymentOrder.amount)}</strong></div>
                            <div className="payment-actions store-cart-actions">
                              <button className="next-button rounded-lg" type="button" onClick={startCheckout}>Continuar al pago <ArrowRight size={16} aria-hidden="true" /></button>
                              <button className="secondary-button" type="button" onClick={() => setPurchaseStep('product')}>Quitar del carrito</button>
                            </div>
                          </>
                        ) : purchaseStep === 'checkout' ? (
                          <>
                            <h5>Resumen del pedido</h5>
                            <p>Pedido {paymentOrder.id}</p>
                            <StoreLineItem />
                            <div className="payment-cart-total"><span>Total a pagar</span><strong>{usd(paymentOrder.amount)}</strong></div>
                            <div className="payment-actions store-cart-actions">
                              <button className="next-button rounded-lg" type="button" onClick={openStripeCheckout}><Lock size={15} aria-hidden="true" /> Ir a Stripe Checkout <ArrowRight size={16} aria-hidden="true" /></button>
                              <button className="secondary-button" type="button" onClick={() => setPurchaseStep('cart')}>Volver al carrito</button>
                            </div>
                          </>
                        ) : (
                          <section className="stripe-checkout-demo" aria-labelledby="stripe-demo-title">
                            <div className="stripe-demo-address">
                              <span><Lock size={14} aria-hidden="true" /> checkout.stripe.com</span>
                              <span className="stripe-demo-mode">Simulación</span>
                            </div>
                            <div className="stripe-demo-content">
                              <div className="stripe-demo-summary">
                                <h5 id="stripe-demo-title">Stripe Checkout</h5>
                                <p>Pedido {paymentOrder.id}</p>
                                <div className="stripe-demo-product">
                                  <span className="stripe-demo-product-icon"><Headphones size={22} aria-hidden="true" /></span>
                                  <div><strong>Audífonos inalámbricos</strong><p>1 unidad</p></div>
                                </div>
                                <div className="stripe-demo-total"><span>Total a pagar</span><strong>{usd(paymentOrder.amount)}</strong></div>
                              </div>
                              <div className="stripe-demo-payment">
                                <h5>Método de pago</h5>
                                <div className="stripe-demo-method">
                                  <CreditCard size={20} aria-hidden="true" />
                                  <strong>Tarjeta de prueba</strong>
                                  <span aria-label="Terminada en 4242">•••• 4242</span>
                                </div>
                                <div className="stripe-demo-actions">
                                  <button className="next-button rounded-lg" type="button" onClick={payForOrder}><Lock size={15} aria-hidden="true" /> Pagar {usd(paymentOrder.amount)} (simulado)</button>
                                  <button className="secondary-button" type="button" onClick={() => setPurchaseStep('checkout')}><ArrowLeft size={15} aria-hidden="true" /> Volver a la tienda</button>
                                </div>
                              </div>
                            </div>
                          </section>
                        )}
                      </div>
                    </div>
                  </section>
                )}
                {paymentCase && timeline}
                <div className="inspector">
                  {paymentCase ? (
                    <PaymentExchanges key={`${variantIndex}:${checkoutProgress}`} actor={current.actor} stepIndex={index} lastStep={lastStep} checkoutReady={checkoutReady} checkoutOpened={checkoutOpened} deliveries={payment.deliveries} orderChecks={orderChecks} confirmation={payment.confirmation} variant={paymentVariant} />
                  ) : (
                    <>
                      {stepPanel}
                      {stepControls}
                    </>
                  )}
                </div>
                {paymentCase ? (
                  <section className="payment-card payment-log" aria-labelledby="payment-log-title">
                    <h4 id="payment-log-title">Registro de eventos y monitoreo</h4>
                    <dl className="payment-monitoring-summary">
                      <div><dt>Entregas registradas</dt><dd>{noticeLog.length}</dd></div>
                      <div><dt>Aceptadas · HTTP 2xx</dt><dd>{acceptedNotices}</dd></div>
                      <div data-attention={rejectedNotices > 0}><dt>Rechazadas</dt><dd>{rejectedNotices}</dd></div>
                      <div><dt>Duplicadas · dentro de las aceptadas</dt><dd>{duplicateNotices}</dd></div>
                    </dl>
                    {rejectedNotices > 0 && (
                      <p className="payment-monitoring-alert" role="status"><strong>Hay entregas rechazadas.</strong> Consulta el código HTTP y el motivo en el registro.</p>
                    )}
                    <div className="payment-console">
                      <div className="payment-console-output" role="region" aria-labelledby="payment-log-title" tabIndex={noticeLog.length ? 0 : undefined}>
                        {noticeLog.length ? (
                          <ol className="payment-notice-log">
                            {noticeLog.map((entry) => (
                              <li key={entry.id}>
                                <div className="payment-console-line">
                                  <time dateTime={entry.time}>{noticeTime.format(new Date(entry.time))}</time>
                                  <span className="payment-console-level" data-level={entry.level}>[{entry.level}]</span>
                                  <span>HTTP {entry.httpStatus}</span>
                                  <strong>{entry.response}</strong>
                                </div>
                                <div className="payment-console-line payment-console-fields">
                                  <span><b>entrega=</b>{entry.id}</span>
                                  <span><b>evento=</b>{entry.eventId}</span>
                                  <span><b>escenario=</b>"{entry.scenario}"</span>
                                  <span><b>despacho=</b>{entry.shipmentId ?? 'ninguno'}</span>
                                </div>
                              </li>
                            ))}
                          </ol>
                        ) : <div className="payment-console-empty">Sin intentos registrados.</div>}
                      </div>
                    </div>
                  </section>
                ) : timeline}

                {!paymentCase && <div className="telemetry">
                  <div className="activity-log">
                    <h4 className="panel-title"><Terminal size={16} /> Bitácora de actividad</h4>
                    <ol>
                      {steps.slice(0, index + 1).reverse().map((entry) => (
                        <li key={entry.time}><span>{entry.time}</span><span>{entry.actor}</span><span>{entry.state}</span></li>
                      ))}
                    </ol>
                  </div>
                  <details className="evidence">
                    <summary><FileSearch size={17} /> Fuentes de evidencia <ChevronRight size={15} className="evidence-chevron" /></summary>
                    <dl>
                      {scenario.evidence.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                    </dl>
                  </details>
                </div>}
              </div>
            </article>

            <aside className="source-note flex items-start gap-3">
              <ListChecks size={20} aria-hidden="true" />
              <p>Los casos usan datos ficticios. Los incidentes muestran la hora local de Tegucigalpa.</p>
            </aside>
          </div>
        </section>
      </main>

      <footer className="footer"><div className="wrap flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2"><Shield size={16} /> Equipo 4</span>
        <a href="#inicio">Volver al inicio ↑</a>
      </div></footer>
    </>
  )
}
