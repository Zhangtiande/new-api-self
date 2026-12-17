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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { formatDuration } from './data'
import { Amount, ArcGauge } from './primitives'
import type { ShowcaseCurrent } from './types'

export function ComputeTelemetry(props: {
  current: ShowcaseCurrent | null
  lastCurrent?: ShowcaseCurrent
  now: number
  lastSampleTime: string
}) {
  const { t } = useTranslation()
  const [selectedEngineId, setSelectedEngineId] = useState<string | null>(null)

  const engines = (props.current?.engines || []).filter(
    (engine) =>
      props.now >= Date.parse(engine.asOf) - 5000 &&
      props.now < Date.parse(engine.validUntil)
  )
  const selectedIndex = Math.max(
    0,
    engines.findIndex((engine) => engine.id === selectedEngineId)
  )
  const engine = engines[selectedIndex]

  const sumMetric = (
    key: 'inputTokensPerSecond' | 'outputTokensPerSecond'
  ): number | null => {
    const valid = engines
      .map((item) => item[key])
      .filter(
        (val): val is number =>
          typeof val === 'number' && Number.isFinite(val) && val >= 0
      )
    return valid.length ? valid.reduce((acc, val) => acc + val, 0) : null
  }

  const inputRate = sumMetric('inputTokensPerSecond')
  const outputRate = sumMetric('outputTokensPerSecond')

  // Weighted cache reuse across fresh engines with valid input throughput
  const reuseSources = engines.filter(
    (item) =>
      item.inputTokensPerSecond != null &&
      item.inputTokensPerSecond > 0 &&
      item.cacheReuseRatio != null
  )
  const reuseDenom = reuseSources.reduce(
    (sum, item) => sum + (item.inputTokensPerSecond ?? 0),
    0
  )
  const aggregateReuse =
    reuseDenom > 0
      ? reuseSources.reduce(
          (sum, item) =>
            sum +
            (item.cacheReuseRatio ?? 0) * (item.inputTokensPerSecond ?? 0),
          0
        ) / reuseDenom
      : (engine?.cacheReuseRatio ?? null)

  const ttftMs = engine?.ttftMs ?? null
  const ttftFormatted = formatDuration(ttftMs)
  // Visual fill: faster TTFT gives fuller precision arc (0ms -> 98%, 3000ms+ -> 25%)
  const ttftArcRatio =
    ttftMs != null ? Math.max(0.24, Math.min(0.98, 1 - ttftMs / 3500)) : null

  const poolValues = [
    engine?.activeTokens,
    engine?.cachedTokens,
    engine?.freeTokens,
    engine?.capacityTokens,
  ]
  const poolConsistent = Boolean(
    engine &&
    poolValues.every(
      (v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
    ) &&
    engine.capacityTokens &&
    (engine.activeTokens ?? 0) +
      (engine.cachedTokens ?? 0) +
      (engine.freeTokens ?? 0) ===
      engine.capacityTokens
  )

  const displayCurrent = props.current ?? props.lastCurrent
  const isFresh = Boolean(props.current)

  return (
    <section
      className={`sc-telemetry ${isFresh ? 'is-live' : ''}`}
      aria-label={t('Live service overview')}
    >
      <div className='sc-panel-head'>
        <div>
          <h2>{t('Live compute pulse')}</h2>
          <p className='sc-panel-sub'>
            {isFresh
              ? t('Sampled {{time}} · updates every 5 seconds', {
                  time: props.lastSampleTime,
                })
              : t('Last successful sample {{time}} · retrying', {
                  time: props.lastSampleTime,
                })}
          </p>
        </div>
      </div>

      {/* Hero Live Counters */}
      <div className='sc-live-hero-grid'>
        <div className='sc-live-tile sc-live-tile-cyan'>
          <span>{t('In-flight now')}</span>
          <div className='sc-live-value'>
            <Amount value={displayCurrent?.inFlight} animate />
          </div>
          <small>
            {t('{{count}} responses started', {
              count: displayCurrent?.generating ?? '—',
            })}
          </small>
        </div>

        <div className='sc-live-tile sc-live-tile-gold'>
          <span>{t('Active models')}</span>
          <div className='sc-live-value'>
            <Amount value={displayCurrent?.activeModels} />
          </div>
          <small>
            {t('{{count}} apps in service', {
              count: displayCurrent?.recognizedApps ?? '—',
            })}
          </small>
        </div>
      </div>

      {/* Live Throughput Strip */}
      <div className='sc-throughput-box'>
        <div className='sc-throughput-item'>
          <span>{t('Live reading speed')}</span>
          <Amount value={inputRate} suffix='/s' animate />
        </div>
        <div className='sc-throughput-divider' aria-hidden='true' />
        <div className='sc-throughput-item sc-throughput-cyan'>
          <span>{t('Live generation speed')}</span>
          <Amount value={outputRate} suffix='/s' animate />
        </div>
      </div>

      {/* Precision Arc Gauges: First-Token Latency & Cache Acceleration */}
      <div className='sc-gauge-stack'>
        <ArcGauge
          label={t('First-token response')}
          valueText={ttftFormatted.value}
          unitText={ttftFormatted.unit}
          note={t('Instantaneous model response latency')}
          ratio={ttftArcRatio}
          tone='gold'
        />
        <ArcGauge
          label={t('Smart memory acceleration')}
          valueText={
            aggregateReuse != null ? (aggregateReuse * 100).toFixed(1) : '—'
          }
          unitText={aggregateReuse != null ? '%' : undefined}
          note={t('Repeated computation saved via context reuse')}
          ratio={aggregateReuse}
          tone='cyan'
        />
      </div>

      {/* Compute Engine Capacity Headroom */}
      <div className='sc-pool-card'>
        <div className='sc-pool-head'>
          <div>
            <h3>{t('Compute engine headroom')}</h3>
            <small>
              {engine
                ? t('Inference service {{number}}', {
                    number: engine.name.match(/\d+$/)?.[0] || selectedIndex + 1,
                  })
                : t('Waiting for engine telemetry')}
            </small>
          </div>
          {engines.length > 1 && (
            <div className='sc-pager'>
              <button
                type='button'
                aria-label={t('Previous inference service')}
                disabled={selectedIndex === 0}
                onClick={() =>
                  setSelectedEngineId(engines[selectedIndex - 1].id)
                }
              >
                ←
              </button>
              <span>
                {selectedIndex + 1} / {engines.length}
              </span>
              <button
                type='button'
                aria-label={t('Next inference service')}
                disabled={selectedIndex >= engines.length - 1}
                onClick={() =>
                  setSelectedEngineId(engines[selectedIndex + 1].id)
                }
              >
                →
              </button>
            </div>
          )}
        </div>

        {poolConsistent && engine ? (
          <>
            <div
              className='sc-pool-bar'
              role='img'
              aria-label={t(
                'Active context, reusable cache and available capacity'
              )}
            >
              <span
                className='sc-pool-active'
                style={{
                  width: `${((engine.activeTokens ?? 0) / (engine.capacityTokens || 1)) * 100}%`,
                }}
              />
              <span
                className='sc-pool-cached'
                style={{
                  width: `${((engine.cachedTokens ?? 0) / (engine.capacityTokens || 1)) * 100}%`,
                }}
              />
              <span
                className='sc-pool-free'
                style={{
                  width: `${((engine.freeTokens ?? 0) / (engine.capacityTokens || 1)) * 100}%`,
                }}
              />
            </div>

            <div className='sc-pool-legend'>
              <div>
                <span>
                  <i className='sc-pool-active' aria-hidden='true' />
                  {t('Computing')}
                </span>
                <Amount value={engine.activeTokens} />
              </div>
              <div>
                <span>
                  <i className='sc-pool-cached' aria-hidden='true' />
                  {t('Cached')}
                </span>
                <Amount value={engine.cachedTokens} />
              </div>
              <div>
                <span>
                  <i className='sc-pool-free' aria-hidden='true' />
                  {t('Available')}
                </span>
                <Amount value={engine.freeTokens} />
              </div>
            </div>
          </>
        ) : (
          <p className='sc-pool-waiting'>
            {t('Context capacity refreshes automatically from active engines')}
          </p>
        )}
      </div>
    </section>
  )
}
