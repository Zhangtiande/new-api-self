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

import { Amount } from './primitives'
import type { ShowcaseDay, ShowcaseScene } from './types'

export function AdoptionHorizon(props: {
  scenes: ShowcaseScene[]
  days: ShowcaseDay[]
  totalTokens: number | null
  totalRequests: number | null
  range: number
  historyScope: 'platform' | 'case'
  historyMetric: 'tokens' | 'requests'
  hasSelectedModel: boolean
  activeDomain: string
  onRangeChange: (days: number) => void
  onScopeChange: (scope: 'platform' | 'case') => void
  onMetricChange: (metric: 'tokens' | 'requests') => void
  onSelectDomain: (id: string) => void
}) {
  const { t } = useTranslation()
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const areaGradId = useId()

  const sortedScenes = [...props.scenes].sort((a, b) => b.tokens - a.tokens)
  const sceneTotalTokens = Math.max(
    1,
    sortedScenes.reduce((sum, item) => sum + item.tokens, 0)
  )

  const maximum = Math.max(
    1,
    ...props.days.map((day) => day[props.historyMetric])
  )
  const coords = props.days.map((day, index) => [
    props.days.length > 1 ? (index / (props.days.length - 1)) * 600 : 300,
    80 - (day[props.historyMetric] / maximum) * 68,
  ])
  const linePath = coords
    .map(
      ([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`
    )
    .join(' ')
  const areaPath =
    coords.length > 1
      ? `${linePath} L${coords.at(-1)?.[0].toFixed(1)},86 L${coords[0][0].toFixed(1)},86 Z`
      : ''
  const activeDay =
    (hoverIndex != null ? props.days[hoverIndex] : undefined) ||
    props.days.at(-1)
  const activeCoord = hoverIndex != null ? coords[hoverIndex] : coords.at(-1)

  return (
    <section
      className='sc-bottom-panel sc-horizon-panel history-panel'
      aria-label={t('Sustained application adoption')}
    >
      <div className='sc-panel-head'>
        <div className='sc-horizon-title-row'>
          <h2>{t('Sustained application adoption')}</h2>
          <div className='sc-horizon-kpis'>
            <span>
              <Amount value={props.totalTokens} />
              <em>Tokens</em>
            </span>
            <span>
              <Amount value={props.totalRequests} kind='requests' />
            </span>
          </div>
        </div>

        <div className='sc-horizon-controls'>
          <div className='sc-segment' role='group' aria-label={t('Time range')}>
            {[1, 7, 30].map((value) => (
              <button
                type='button'
                key={value}
                aria-pressed={props.range === value}
                onClick={() => props.onRangeChange(value)}
              >
                {value === 1
                  ? t('Today')
                  : t('{{count}} days', { count: value })}
              </button>
            ))}
          </div>

          <div
            className='sc-segment'
            role='group'
            aria-label={t('Trend scope')}
          >
            <button
              type='button'
              aria-pressed={props.historyScope === 'platform'}
              onClick={() => props.onScopeChange('platform')}
            >
              {t('Platform')}
            </button>
            <button
              type='button'
              aria-pressed={props.historyScope === 'case'}
              onClick={() => props.onScopeChange('case')}
            >
              {t(
                props.hasSelectedModel
                  ? 'Selected model'
                  : 'Selected application'
              )}
            </button>
          </div>

          <div
            className='sc-segment'
            role='group'
            aria-label={t('Trend metric')}
          >
            <button
              type='button'
              aria-pressed={props.historyMetric === 'tokens'}
              onClick={() => props.onMetricChange('tokens')}
            >
              Tokens
            </button>
            <button
              type='button'
              aria-pressed={props.historyMetric === 'requests'}
              onClick={() => props.onMetricChange('requests')}
            >
              {t('Calls')}
            </button>
          </div>
        </div>
      </div>

      <div className='sc-horizon-body'>
        {/* Domain Penetration Bars */}
        <div
          className='sc-reach-list'
          aria-label={t('Business domain coverage')}
        >
          {sortedScenes.slice(0, 6).map((scene) => {
            const sharePct = (scene.tokens / sceneTotalTokens) * 100
            const barWidth = Math.max(
              4,
              (scene.tokens / Math.max(sortedScenes[0]?.tokens || 1, 1)) * 100
            )
            const isDomainSelected = props.activeDomain === scene.id
            return (
              <button
                type='button'
                key={scene.id}
                className={`sc-reach-row ${isDomainSelected ? 'is-active' : ''}`}
                onClick={() =>
                  props.onSelectDomain(isDomainSelected ? 'all' : scene.id)
                }
              >
                <span className='sc-reach-name'>
                  <i style={{ background: scene.color }} aria-hidden='true' />
                  {t(scene.name)}
                </span>
                <span className='sc-reach-track' aria-hidden='true'>
                  <i
                    style={{
                      width: `${barWidth.toFixed(1)}%`,
                      background: scene.color,
                    }}
                  />
                </span>
                <strong className='sc-reach-val'>
                  {sharePct >= 1 ? `${sharePct.toFixed(1)}%` : '<1%'}
                </strong>
              </button>
            )
          })}
        </div>

        {/* Daily Growth Trajectory Chart */}
        <div className='sc-trend-wrap'>
          <div className='sc-trend-readout'>
            <span>{activeDay?.day.slice(5) || t('No records')}</span>
            <Amount
              value={activeDay?.[props.historyMetric]}
              kind={props.historyMetric}
            />
          </div>

          <div className='sc-trend-chart'>
            {props.days.length > 0 ? (
              <>
                <svg
                  viewBox='0 0 600 90'
                  preserveAspectRatio='none'
                  role='img'
                  aria-label={t('Daily recorded usage')}
                >
                  <defs>
                    <linearGradient id={areaGradId} x1='0' y1='0' x2='0' y2='1'>
                      <stop offset='0%' stopColor='#f4c97a' stopOpacity='0.3' />
                      <stop offset='100%' stopColor='#f4c97a' stopOpacity='0' />
                    </linearGradient>
                  </defs>
                  <path
                    className='sc-chart-grid'
                    d='M0 12H600 M0 46H600 M0 80H600'
                  />
                  {areaPath && (
                    <path d={areaPath} fill={`url(#${areaGradId})`} />
                  )}
                  <path
                    d={linePath}
                    fill='none'
                    stroke='#f4c97a'
                    strokeWidth='2.2'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    vectorEffect='non-scaling-stroke'
                  />
                  {activeCoord && (
                    <circle
                      cx={activeCoord[0]}
                      cy={activeCoord[1]}
                      r='4'
                      fill='#f4c97a'
                    />
                  )}
                </svg>
                <div className='sc-trend-targets'>
                  {props.days.map((day, index) => (
                    <button
                      type='button'
                      key={day.day}
                      onMouseEnter={() => setHoverIndex(index)}
                      onMouseLeave={() => setHoverIndex(null)}
                      onFocus={() => setHoverIndex(index)}
                      onBlur={() => setHoverIndex(null)}
                      aria-label={`${day.day}: ${day[props.historyMetric]} ${t(props.historyMetric === 'tokens' ? 'Tokens' : 'Requests')}`}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className='sc-empty'>
                {t('No usage recorded for this period')}
              </div>
            )}
          </div>

          <div className='sc-chart-axis'>
            <span>{props.days[0]?.day.slice(5)}</span>
            <span>{t('Daily totals')}</span>
            <span>{props.days.at(-1)?.day.slice(5)}</span>
          </div>
        </div>
      </div>
    </section>
  )
}
