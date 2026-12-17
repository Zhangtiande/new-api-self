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
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { toIntlLocale } from '@/i18n/languages'

import { formatAmount } from './data'
import type { ShowcaseSample } from './types'

const MODES = [
  {
    id: 'requests',
    label: 'Service rhythm',
    unit: 'requests',
    fields: [
      { key: 'inFlight', label: 'In-flight requests', color: '#38f2c6' },
      { key: 'generating', label: 'Response started', color: '#38bdf8' },
    ],
  },
  {
    id: 'throughput',
    label: 'Throughput',
    unit: 'Tokens/s',
    fields: [
      {
        key: 'inputTokensPerSecond',
        label: 'Input processing',
        color: '#38bdf8',
      },
      {
        key: 'outputTokensPerSecond',
        label: 'Model output',
        color: '#38f2c6',
      },
    ],
  },
  {
    id: 'context',
    label: 'Context',
    unit: 'Tokens',
    fields: [
      {
        key: 'promptTokens',
        label: 'In-flight input context',
        color: '#f4c97a',
      },
    ],
  },
] as const

const isValidMetric = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

export function LivePulse(props: { samples: ShowcaseSample[]; now: number }) {
  const { t, i18n } = useTranslation()
  const [modeId, setModeId] = useState<string>('requests')
  const gradId = useId()
  const mode = MODES.find((item) => item.id === modeId) || MODES[0]

  const clock = new Intl.DateTimeFormat(toIntlLocale(i18n.language), {
    timeZone: 'Asia/Shanghai',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

  const points = [
    ...new Map(
      props.samples.map((sample) => [Date.parse(sample.asOf), sample])
    ),
  ]
    .filter(
      ([at]) =>
        Number.isFinite(at) && at >= props.now - 900_000 && at <= props.now
    )
    .sort(([a], [b]) => a - b)
    .map(([at, sample]) => ({ ...sample, at }))

  const observed = points.filter((point) =>
    mode.fields.some((field) => isValidMetric(point[field.key]))
  )
  const latest = points.at(-1)
  const last = observed.at(-1)
  const stale = Boolean(last && props.now - last.at > 18_000)
  const start = points[0]?.at
  const end = points.at(-1)?.at
  const maximum = Math.max(
    1,
    ...points.flatMap((point) =>
      mode.fields.map((field) =>
        isValidMetric(point[field.key]) ? (point[field.key] ?? 0) : 0
      )
    )
  )

  const series = mode.fields.map((field, seriesIndex) => {
    let previous: number | undefined
    let linePath = ''
    let areaPath = ''
    let segmentStartX = 0
    let lastX = 0
    const dots: Array<{ x: number; y: number; at: number; value: number }> = []

    for (const point of points) {
      const value = point[field.key]
      if (!isValidMetric(value)) {
        if (previous !== undefined && seriesIndex === 0) {
          areaPath += ` L${lastX.toFixed(1)},86 L${segmentStartX.toFixed(1)},86 Z`
        }
        previous = undefined
        continue
      }
      const x =
        start === end
          ? 500
          : ((point.at - (start ?? 0)) / ((end ?? 0) - (start ?? 0))) * 1000
      const y = 82 - (value / maximum) * 70
      const connected = previous !== undefined && point.at - previous <= 20_000

      if (!connected) {
        if (previous !== undefined && seriesIndex === 0) {
          areaPath += ` L${lastX.toFixed(1)},86 L${segmentStartX.toFixed(1)},86 Z`
        }
        linePath += ` M${x.toFixed(1)},${y.toFixed(1)}`
        if (seriesIndex === 0) {
          segmentStartX = x
          areaPath += ` M${x.toFixed(1)},${y.toFixed(1)}`
        }
      } else {
        linePath += ` L${x.toFixed(1)},${y.toFixed(1)}`
        if (seriesIndex === 0) {
          areaPath += ` L${x.toFixed(1)},${y.toFixed(1)}`
        }
      }
      dots.push({ x, y, at: point.at, value })
      previous = point.at
      lastX = x
    }

    if (previous !== undefined && seriesIndex === 0) {
      areaPath += ` L${lastX.toFixed(1)},86 L${segmentStartX.toFixed(1)},86 Z`
    }

    return {
      ...field,
      linePath: linePath.trim(),
      areaPath: areaPath.trim(),
      dots,
    }
  })

  return (
    <section
      className={`sc-bottom-panel sc-pulse-panel ${stale ? 'is-stale' : ''}`}
      aria-label={t('Live service rhythm')}
    >
      <div className='sc-panel-head'>
        <div className='sc-pulse-title-group'>
          <h2>{t('Live service rhythm')}</h2>
          <div className='sc-pulse-readouts'>
            {mode.fields.map((field) => {
              const value = latest?.[field.key]
              const amount = isValidMetric(value)
                ? formatAmount(Math.round(value * 10) / 10)
                : null
              return (
                <span key={field.key} className='sc-pulse-stat'>
                  <i style={{ background: field.color }} aria-hidden='true' />
                  <em>{t(field.label)}</em>
                  <strong>
                    {isValidMetric(value) && value > 0 && value < 0.1
                      ? '<0.1'
                      : (amount?.value ?? '—')}
                    <small>
                      {amount?.unit ? t(amount.unit) : ''}
                      {t(mode.unit)}
                    </small>
                  </strong>
                </span>
              )
            })}
          </div>
        </div>

        <div
          className='sc-segment'
          role='group'
          aria-label={t('Live trend metric')}
        >
          {MODES.map((item) => (
            <button
              type='button'
              key={item.id}
              aria-pressed={mode.id === item.id}
              onClick={() => setModeId(item.id)}
            >
              {t(item.label)}
            </button>
          ))}
        </div>
      </div>

      {observed.length > 0 ? (
        <div className='sc-pulse-chart'>
          <svg
            viewBox='0 0 1000 92'
            preserveAspectRatio='none'
            role='img'
            aria-label={t(
              'Recorded live samples; gaps over 20 seconds remain disconnected'
            )}
          >
            <defs>
              <linearGradient id={gradId} x1='0' y1='0' x2='0' y2='1'>
                <stop
                  offset='0%'
                  stopColor={mode.fields[0].color}
                  stopOpacity='0.28'
                />
                <stop
                  offset='100%'
                  stopColor={mode.fields[0].color}
                  stopOpacity='0'
                />
              </linearGradient>
            </defs>
            <path
              className='sc-chart-grid'
              d='M0 12H1000 M0 47H1000 M0 82H1000'
            />
            {series[0]?.areaPath && (
              <path d={series[0].areaPath} fill={`url(#${gradId})`} />
            )}
            {series.map((item) => (
              <g key={item.key}>
                <path
                  d={item.linePath}
                  fill='none'
                  stroke={item.color}
                  strokeWidth='2.2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  vectorEffect='non-scaling-stroke'
                />
                {item.dots.at(-1) && (
                  <circle
                    cx={item.dots.at(-1)?.x}
                    cy={item.dots.at(-1)?.y}
                    r='4'
                    fill={item.color}
                  />
                )}
              </g>
            ))}
          </svg>
          <div className='sc-chart-axis'>
            <span>{clock.format(new Date(start ?? 0))}</span>
            <span>{t('Observed samples within the last 15 minutes')}</span>
            <span>
              {end !== start
                ? clock.format(new Date(end ?? 0))
                : t('Single sample')}
            </span>
          </div>
        </div>
      ) : (
        <div className='sc-empty'>
          {t('Waiting for recorded service samples')}
        </div>
      )}
    </section>
  )
}
