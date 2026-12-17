/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { describeGentisModel, formatDuration, sceneDefinitions } from './data'
import { Amount } from './primitives'
import type {
  ShowcaseApplication,
  ShowcaseCurrent,
  ShowcaseLiveApplication,
  ShowcaseLiveModel,
  ShowcaseModel,
  ShowcaseSelection,
} from './types'

type FiberLink = {
  appIndex: number
  modelIndex: number
  tokens: number
  focused: boolean
  liveIntensity: number
}

function cubicPoint(
  t: number,
  x0: number,
  y0: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x1: number,
  y1: number
): [number, number] {
  const mt = 1 - t
  const x =
    mt * mt * mt * x0 +
    3 * mt * mt * t * cx1 +
    3 * mt * t * t * cx2 +
    t * t * t * x1
  const y =
    mt * mt * mt * y0 +
    3 * mt * mt * t * cy1 +
    3 * mt * t * t * cy2 +
    t * t * t * y1
  return [x, y]
}

export function OpticalStage(props: {
  applications: ShowcaseApplication[]
  modelIds: string[]
  selected: ShowcaseSelection
  selectedApp?: ShowcaseApplication
  selectedModel?: ShowcaseModel
  stageLive?: ShowcaseLiveApplication | ShowcaseLiveModel
  current: ShowcaseCurrent | null
  period: string
  touring: boolean
  tourCycleKey: string
  onSelectApp: (app: ShowcaseApplication) => void
  onSelectModel: (id: string) => void
}) {
  const { t } = useTranslation()
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const apps = useMemo(
    () => props.applications.slice(0, 5),
    [props.applications]
  )
  const models = useMemo(() => props.modelIds.slice(0, 4), [props.modelIds])
  const currentLive = props.current
  const selectedItem = props.selected

  const appLiveMap = useMemo(
    () => new Map(currentLive?.applications.map((item) => [item.id, item])),
    [currentLive]
  )
  const modelLiveMap = useMemo(
    () => new Map(currentLive?.models.map((item) => [item.id, item])),
    [currentLive]
  )

  const links = useMemo<FiberLink[]>(() => {
    const result: FiberLink[] = []
    apps.forEach((app, appIndex) => {
      const appLive = appLiveMap.get(app.id)
      for (const model of app.models) {
        const modelIndex = models.indexOf(model.id)
        if (modelIndex < 0) continue
        const modelLive = modelLiveMap.get(model.id)
        const focused =
          selectedItem.type === 'app'
            ? selectedItem.id === app.id
            : selectedItem.id === model.id
        const activeCount =
          currentLive && appLive && modelLive
            ? Math.min(appLive.inFlight, modelLive.inFlight)
            : 0
        const modelFallback =
          currentLive && !appLive && modelLive && focused
            ? modelLive.inFlight
            : 0
        result.push({
          appIndex,
          modelIndex,
          tokens: model.tokens,
          focused,
          liveIntensity: Math.max(activeCount, modelFallback),
        })
      }
    })
    return result
  }, [apps, models, appLiveMap, modelLiveMap, selectedItem, currentLive])

  useEffect(() => {
    const container = stageRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    )
    const maxTokens = Math.max(1, ...links.map((item) => item.tokens))
    let width = 640
    let height = 260
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let rafId = 0

    const resize = () => {
      const rect = container.getBoundingClientRect()
      width = Math.max(320, Math.floor(rect.width))
      height = Math.max(180, Math.floor(rect.height))
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
    }

    const drawFrame = (nowMs: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      // Subtle architectural optical rings centered in the flow corridor
      const cx = width * 0.51
      const cy = height * 0.5
      const baseRadius = Math.min(width, height) * 0.36
      ctx.save()
      ctx.strokeStyle = 'rgba(56, 242, 198, 0.06)'
      ctx.lineWidth = 1
      for (const scale of [0.58, 0.92, 1.26]) {
        ctx.beginPath()
        ctx.arc(cx, cy, baseRadius * scale, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Soft core aura behind the optical hub
      const aura = ctx.createRadialGradient(
        cx,
        cy,
        4,
        cx,
        cy,
        baseRadius * 1.18
      )
      aura.addColorStop(0, 'rgba(56, 242, 198, 0.085)')
      aura.addColorStop(0.55, 'rgba(34, 211, 238, 0.025)')
      aura.addColorStop(1, 'rgba(4, 7, 11, 0)')
      ctx.fillStyle = aura
      ctx.fillRect(0, 0, width, height)
      ctx.restore()

      const leftAnchorX = width * 0.315
      const rightAnchorX = width * 0.685
      const span = rightAnchorX - leftAnchorX

      // Draw background fibers first, then focused luminous fibers on top
      const ordered = [...links].sort(
        (a, b) => Number(a.focused) - Number(b.focused)
      )

      for (const link of ordered) {
        const y0 = ((link.appIndex + 0.5) / Math.max(apps.length, 1)) * height
        const y1 =
          ((link.modelIndex + 0.5) / Math.max(models.length, 1)) * height
        const cx1 = leftAnchorX + span * 0.44
        const cx2 = rightAnchorX - span * 0.44
        const weight = 1 + Math.sqrt(link.tokens / maxTokens) * 2.2

        ctx.save()
        ctx.beginPath()
        ctx.moveTo(leftAnchorX, y0)
        ctx.bezierCurveTo(cx1, y0, cx2, y1, rightAnchorX, y1)

        if (link.focused) {
          const grad = ctx.createLinearGradient(
            leftAnchorX,
            y0,
            rightAnchorX,
            y1
          )
          grad.addColorStop(0, 'rgba(244, 201, 122, 0.85)')
          grad.addColorStop(0.45, 'rgba(56, 242, 198, 0.92)')
          grad.addColorStop(1, 'rgba(34, 211, 238, 0.9)')

          // Outer glow stroke
          ctx.strokeStyle = 'rgba(56, 242, 198, 0.22)'
          ctx.lineWidth = weight + 5
          ctx.stroke()

          // Core optical filament
          ctx.strokeStyle = grad
          ctx.lineWidth = Math.max(1.8, weight)
          ctx.stroke()
        } else {
          ctx.strokeStyle = 'rgba(120, 152, 174, 0.22)'
          ctx.lineWidth = Math.max(1, weight * 0.55)
          ctx.stroke()
        }
        ctx.restore()

        // Animate photonic pulses strictly when real live traffic is in-flight
        if (!reducedMotion && link.liveIntensity > 0) {
          const pulseCount = Math.min(
            4,
            Math.max(1, Math.ceil(link.liveIntensity / 2))
          )
          const speed = 0.00024 + Math.min(link.liveIntensity, 10) * 0.000018
          const phaseSeed = (link.appIndex * 0.27 + link.modelIndex * 0.41) % 1

          for (let p = 0; p < pulseCount; p++) {
            const tPos = (nowMs * speed + phaseSeed + p / pulseCount) % 1
            const [px, py] = cubicPoint(
              tPos,
              leftAnchorX,
              y0,
              cx1,
              y0,
              cx2,
              y1,
              rightAnchorX,
              y1
            )

            // Comet tail behind the photon
            const tailT = Math.max(0, tPos - 0.07)
            const [tx, ty] = cubicPoint(
              tailT,
              leftAnchorX,
              y0,
              cx1,
              y0,
              cx2,
              y1,
              rightAnchorX,
              y1
            )

            ctx.save()
            const tailGrad = ctx.createLinearGradient(tx, ty, px, py)
            tailGrad.addColorStop(0, 'rgba(56, 242, 198, 0)')
            tailGrad.addColorStop(
              1,
              link.focused
                ? 'rgba(220, 255, 246, 0.95)'
                : 'rgba(56, 242, 198, 0.65)'
            )
            ctx.strokeStyle = tailGrad
            ctx.lineWidth = link.focused ? 3 : 2
            ctx.lineCap = 'round'
            ctx.beginPath()
            ctx.moveTo(tx, ty)
            ctx.lineTo(px, py)
            ctx.stroke()

            const glow = ctx.createRadialGradient(
              px,
              py,
              0,
              px,
              py,
              link.focused ? 10 : 7
            )
            glow.addColorStop(0, 'rgba(240, 255, 251, 0.95)')
            glow.addColorStop(0.4, 'rgba(56, 242, 198, 0.55)')
            glow.addColorStop(1, 'rgba(56, 242, 198, 0)')
            ctx.fillStyle = glow
            ctx.beginPath()
            ctx.arc(px, py, link.focused ? 10 : 7, 0, Math.PI * 2)
            ctx.fill()
            ctx.restore()
          }
        }
      }
    }

    resize()
    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        resize()
        drawFrame(performance.now())
      })
      observer.observe(container)
    }

    const hasLivePulses =
      !reducedMotion && links.some((link) => link.liveIntensity > 0)

    if (!hasLivePulses) {
      drawFrame(performance.now())
      return () => observer?.disconnect()
    }

    const loop = (time: number) => {
      if (!document.hidden) {
        drawFrame(time)
      }
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(rafId)
      observer?.disconnect()
    }
  }, [apps, models, links])

  const selectedScene = props.selectedApp
    ? sceneDefinitions.find((s) => s.id === props.selectedApp?.scene)
    : undefined
  const selectedModelMeta = props.selectedModel
    ? describeGentisModel(props.selectedModel.id)
    : undefined

  const stageTitle =
    props.selectedModel?.id ||
    props.selectedApp?.name ||
    t('Business application services')
  const stageHeadline = props.selectedModel
    ? t(selectedModelMeta?.detailKey || 'Unified enterprise model capability')
    : t(
        props.selectedApp?.headline ||
          'Connects practical business workflows with unified enterprise model services'
      )
  const stageCategory = props.selectedModel
    ? t(selectedModelMeta?.roleKey || 'Gentis model family')
    : t(selectedScene?.name || 'Business application')
  const stageInFlight = props.current ? (props.stageLive?.inFlight ?? 0) : null
  const stageContext = props.current
    ? (props.stageLive?.promptTokens ?? 0)
    : null
  const stageRequests =
    props.selectedModel?.requests ?? props.selectedApp?.requests
  const stageTokens = props.selectedModel?.tokens ?? props.selectedApp?.tokens

  let stageStatusText: string
  if (stageInFlight && stageInFlight > 0) {
    stageStatusText = t('{{count}} requests in service', {
      count: stageInFlight,
    })
  } else if (props.selectedModel) {
    stageStatusText = t('{{count}} connected applications', {
      count: props.selectedModel.applicationIds.length,
    })
  } else {
    stageStatusText = t('{{days}} active days in period', {
      days: props.selectedApp?.activeDays ?? 0,
    })
  }

  return (
    <section
      className='sc-stage'
      aria-label={t('Intelligent compute routing stage')}
    >
      {/* Spotlight Narrative Header */}
      <div className='sc-spotlight'>
        <div className='sc-spotlight-main'>
          <div className='sc-spotlight-meta'>
            <span className='sc-spotlight-domain'>
              <i
                style={{
                  background: selectedScene?.color || '#38f2c6',
                }}
                aria-hidden='true'
              />
              {stageCategory}
            </span>
            <span className='sc-spotlight-live-pill'>
              <i
                className={
                  stageInFlight && stageInFlight > 0
                    ? 'sc-dot sc-dot-live'
                    : 'sc-dot'
                }
                aria-hidden='true'
              />
              {stageStatusText}
            </span>
          </div>

          <h2 className='sc-spotlight-title' data-testid='case-title'>
            {stageTitle}
          </h2>
          <p className='sc-spotlight-headline'>{stageHeadline}</p>
        </div>

        <div className='sc-spotlight-facts'>
          <div className='sc-fact sc-fact-cyan'>
            <span>{t('In-flight now')}</span>
            <Amount value={stageInFlight} animate />
          </div>
          <div className='sc-fact'>
            <span>{t('Active context')}</span>
            <Amount value={stageContext} animate />
          </div>
          <div className='sc-fact sc-fact-gold'>
            <span>
              {props.period} · {t('Service calls')}
            </span>
            <Amount value={stageRequests} kind='requests' />
          </div>
          <div className='sc-fact sc-fact-gold'>
            <span>{props.period} · Tokens</span>
            <Amount value={stageTokens} />
          </div>
        </div>

        {props.touring && (
          <div className='sc-tour-progress' aria-hidden='true'>
            <span key={props.tourCycleKey} />
          </div>
        )}
      </div>

      {/* Living Photonic Routing Network */}
      <div className='sc-topology'>
        <div className='sc-topology-headers'>
          <span>{t('Business scenarios')}</span>
          <span>{t('Gentis model families')}</span>
        </div>

        <div ref={stageRef} className='sc-topology-canvas'>
          <canvas ref={canvasRef} aria-hidden='true' />

          {apps.map((app, index) => {
            const live = appLiveMap.get(app.id)
            const scene = sceneDefinitions.find((s) => s.id === app.scene)
            const isSelected =
              props.selected.type === 'app' && props.selected.id === app.id
            return (
              <button
                type='button'
                key={app.id}
                className={`sc-node sc-node-app ${isSelected ? 'is-selected' : ''}`}
                style={
                  {
                    top: `${((index + 0.5) / Math.max(apps.length, 1)) * 100}%`,
                    '--node-accent': scene?.color || '#38f2c6',
                  } as React.CSSProperties
                }
                aria-pressed={isSelected}
                onClick={() => props.onSelectApp(app)}
              >
                <span className='sc-node-head'>
                  <i
                    className={
                      props.current && live && live.inFlight > 0
                        ? 'sc-dot sc-dot-live'
                        : 'sc-dot'
                    }
                    aria-hidden='true'
                  />
                  <strong>{app.name}</strong>
                </span>
                <small>
                  {props.current && live && live.inFlight > 0
                    ? t('{{count}} in flight', { count: live.inFlight })
                    : t(scene?.name || 'Business application')}
                </small>
              </button>
            )
          })}

          {models.map((id, index) => {
            const live = modelLiveMap.get(id)
            const meta = describeGentisModel(id)
            const ttft = formatDuration(live?.observedTTFTMs)
            const isSelected =
              props.selected.type === 'model' && props.selected.id === id
            return (
              <button
                type='button'
                key={id}
                className={`sc-node sc-node-model ${isSelected ? 'is-selected' : ''}`}
                style={{
                  top: `${((index + 0.5) / Math.max(models.length, 1)) * 100}%`,
                }}
                aria-pressed={isSelected}
                onClick={() => props.onSelectModel(id)}
              >
                <span className='sc-node-head'>
                  <strong>{id}</strong>
                  <i
                    className={
                      props.current && live && live.inFlight > 0
                        ? 'sc-dot sc-dot-live'
                        : 'sc-dot'
                    }
                    aria-hidden='true'
                  />
                </span>
                <small>
                  {props.current && live && live.inFlight > 0
                    ? `${t('{{count}} in flight', { count: live.inFlight })}${
                        live.observedTTFTMs != null
                          ? ` · ${ttft.value}${ttft.unit}`
                          : ''
                      }`
                    : t(meta.roleKey)}
                </small>
              </button>
            )
          })}

          {!apps.length && (
            <p className='sc-empty'>
              {t('No attributed application relationships in this period')}
            </p>
          )}
        </div>

        <div className='sc-topology-legend'>
          <span>
            <i className='sc-legend-fiber' aria-hidden='true' />
            {t('Optical fibers reflect real calls in {{period}}', {
              period: props.period,
            })}
          </span>
          <span>
            <i className='sc-legend-pulse' aria-hidden='true' />
            {t('Flowing pulses appear only during live requests')}
          </span>
        </div>
      </div>
    </section>
  )
}
