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
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { computeOperatingDays } from './data'
import { Amount } from './primitives'
import type { ShowcaseLifetime } from './types'

export function Masthead(props: {
  lifetime?: ShowcaseLifetime
  isLive: boolean
  clockText: string
  dateText: string
  touring: boolean
  fullscreen: boolean
  onToggleTour: () => void
  onToggleFullscreen: () => void
  onOpenSources: () => void
}) {
  const { t } = useTranslation()
  const lifetime = props.lifetime
  const operatingDays = computeOperatingDays(
    lifetime?.firstDay,
    lifetime?.lastDay
  )
  const dateSpan =
    lifetime?.firstDay && lifetime.lastDay
      ? `${lifetime.firstDay.replaceAll('-', '.')} — ${lifetime.lastDay.replaceAll('-', '.')}`
      : null

  return (
    <header className='sc-masthead'>
      <div className='sc-brand'>
        <h1>{t('Xiamen AI applications and compute hub')}</h1>
        <p className='sc-subtitle'>
          {t(
            'Driven by real business · Unified compute orchestration · Sustained value'
          )}
        </p>
      </div>

      <section
        className='sc-lifetime'
        aria-label={t('All-time platform impact')}
      >
        <div className='sc-lifetime-hero' data-testid='lifetime-tokens'>
          <span className='sc-lifetime-label'>
            {t('Cumulative Tokens processed')}
            {operatingDays != null && (
              <em className='sc-operating-days'>
                {t('Continuous operation for {{days}} days', {
                  days: operatingDays,
                })}
              </em>
            )}
          </span>
          <div className='sc-lifetime-figure'>
            <Amount value={lifetime?.tokens} animate />
            <span className='sc-lifetime-unit'>Tokens</span>
          </div>
        </div>

        <div className='sc-lifetime-pillars'>
          <div className='sc-pillar' data-testid='lifetime-requests'>
            <span>{t('Total service calls')}</span>
            <Amount value={lifetime?.requests} kind='requests' animate />
          </div>
          <div className='sc-pillar'>
            <span>{t('Applications reached')}</span>
            <Amount value={lifetime?.applications} />
          </div>
          <div className='sc-pillar'>
            <span>{t('Models served')}</span>
            <Amount value={lifetime?.models} />
          </div>
          {dateSpan && (
            <div className='sc-pillar sc-pillar-span'>
              <span>{t('Recorded span')}</span>
              <strong className='sc-span-dates'>{dateSpan}</strong>
            </div>
          )}
        </div>
      </section>

      <div className='sc-masthead-right'>
        <div className='sc-clock-block'>
          <div className='sc-clock-top'>
            <i
              className={props.isLive ? 'sc-dot sc-dot-live' : 'sc-dot'}
              aria-hidden='true'
            />
            <span
              className={props.isLive ? 'sc-status-live' : 'sc-status-idle'}
            >
              {t(
                props.isLive
                  ? 'Live service sampling'
                  : 'Reconnecting to live services'
              )}
            </span>
          </div>
          <strong className='sc-clock-time'>{props.clockText}</strong>
          <span className='sc-clock-date'>{props.dateText}</span>
        </div>

        <div
          className='sc-controls'
          role='toolbar'
          aria-label={t('Presentation controls')}
        >
          <button
            type='button'
            className={`sc-ctrl-btn ${props.touring ? 'is-active' : ''}`}
            aria-pressed={props.touring}
            onClick={props.onToggleTour}
          >
            {t(props.touring ? 'Pause tour' : 'Auto tour')}
          </button>
          <button
            type='button'
            className='sc-ctrl-btn'
            onClick={props.onToggleFullscreen}
          >
            {t(props.fullscreen ? 'Exit full screen' : 'Full screen')}
          </button>
          <button
            type='button'
            className='sc-ctrl-btn'
            onClick={props.onOpenSources}
          >
            {t('Data scope')}
          </button>
          <Link
            className='sc-ctrl-btn'
            to='/dashboard/$section'
            params={{ section: 'overview' }}
          >
            {t('Console')}
          </Link>
        </div>
      </div>
    </header>
  )
}
