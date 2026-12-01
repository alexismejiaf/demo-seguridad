'use client'

import { useEffect, useState } from 'react'
import {
  Activity, ArrowDown, ArrowLeft, ArrowRight, Check, ChevronRight, CircleDot, Clock3,
  CreditCard, Database, FileSearch, Fingerprint, Globe2, ListChecks, Pause, Play,
  RotateCcw, Server, Shield, Terminal,
} from 'lucide-react'
import { cases, getSteps } from './cases.mjs'

const caseIcons = [Activity, CreditCard, Fingerprint, Database]
const architecture = [
  { label: 'Navegador', note: 'Pedido y sesión', icon: Globe2 },
  { label: 'Backend', note: 'Decisiones y logs', icon: Server },
  { label: 'Stripe', note: 'Cobros y reembolsos', icon: CreditCard },
  { label: 'SIEM', note: 'Correlación de eventos', icon: Activity },
]

export default function Home() {
  const [caseIndex, setCaseIndex] = useState(0)
  const [variantIndex, setVariantIndex] = useState(0)
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const scenario = cases[caseIndex]
  const steps = getSteps(scenario, variantIndex)
  const current = steps[index]
  const last = index === steps.length - 1
  const CaseIcon = caseIcons[caseIndex]

  useEffect(() => {
    if (!playing || last) return
    const timer = setTimeout(() => {
      setIndex(index + 1)
      if (index + 1 === steps.length - 1) setPlaying(false)
    }, 1800)
    return () => clearTimeout(timer)
  }, [playing, last, index, steps.length])

  function goTo(stepIndex) {
    setPlaying(false)
    setIndex(stepIndex)
  }

  function chooseCase(next) {
    setCaseIndex(next)
    setVariantIndex(0)
    goTo(0)
  }

  function play() {
    if (last) setIndex(0)
    setPlaying(!playing)
  }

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

            <div className="architecture" aria-label="Arquitectura de la tienda">
              <div className="architecture-head flex items-center justify-between">
                <span className="flex items-center gap-2"><CircleDot size={14} /> Arquitectura de la tienda</span>
                <span className="architecture-mode">SIMULACIÓN</span>
              </div>
              <div className="architecture-map">
                {architecture.map(({ label, note, icon: Icon }) => (
                  <div key={label} className={`arch-node ${label === 'SIEM' ? 'arch-siem' : ''}`} data-active={label === current.actor}>
                    <span className="arch-icon"><Icon size={19} /></span>
                    <strong>{label}</strong>
                    <span className="arch-note">{note}</span>
                  </div>
                ))}
                <div className="arch-line from-browser"><ChevronRight size={14} /></div>
                <div className="arch-line from-stripe"><ChevronRight size={14} /></div>
                <div className="arch-line from-backend"><ChevronRight size={14} /></div>
              </div>
            </div>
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
                <button type="button" className="secondary-button reset" onClick={() => goTo(0)}><RotateCcw size={15} /> Reiniciar</button>
              </div>

              {scenario.variants && (
                <div className="variants flex flex-wrap items-center gap-2" aria-label="Escenarios de pago">
                  <span className="variant-label">Aviso de pago</span>
                  {scenario.variants.map((variant, candidate) => (
                    <button className="secondary-button" key={variant.label} type="button" aria-pressed={variantIndex === candidate}
                      onClick={() => { setVariantIndex(candidate); goTo(0) }}>{variant.label}</button>
                  ))}
                </div>
              )}

              <div className="workspace-grid grid">
                <div className="inspector">
                  <div className="step-panel" aria-live="polite" aria-atomic="true">
                    <div className="step-top flex flex-wrap items-center justify-between gap-2">
                      <span className="step-counter">PASO {String(index + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}</span>
                      <span className={`status ${current.tone}`}><span />{current.state}</span>
                    </div>
                    <h4>{current.title}</h4>
                    <p>{current.detail}</p>
                  </div>
                  <div className="controls flex flex-wrap items-center gap-2">
                    <button className="secondary-button icon-button" aria-label="Paso anterior" title="Paso anterior" type="button" disabled={index === 0} onClick={() => goTo(index - 1)}><ArrowLeft size={17} /></button>
                    <button className="secondary-button" type="button" onClick={play}>{playing ? <Pause size={16} /> : <Play size={16} />} {playing ? 'Pausar' : last ? 'Repetir flujo' : 'Reproducir'}</button>
                    <button className="next-button" type="button" disabled={last} onClick={() => goTo(index + 1)}>Siguiente paso <ArrowRight size={17} /></button>
                  </div>

                </div>

                <div className="timeline">
                  <h4 className="panel-title"><Clock3 size={17} /> Línea de tiempo</h4>
                  <ol>
                    {steps.map((entry, stepIndex) => (
                      <li key={entry.time}>
                        <button className="timeline-step" type="button" aria-current={stepIndex === index ? 'step' : undefined}
                          data-complete={stepIndex < index} onClick={() => goTo(stepIndex)}>
                          <span className="timeline-dot">{stepIndex < index && <Check size={11} />}</span>
                          <span className="step-label"><strong>{entry.title}</strong><small>{entry.actor}</small></span>
                          <span className="step-time">{entry.time}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="telemetry">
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
                </div>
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
