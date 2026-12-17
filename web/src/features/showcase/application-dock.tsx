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
import { useTranslation } from 'react-i18next'

import { sceneDefinitions } from './data'
import { Amount } from './primitives'
import type {
  ShowcaseApplication,
  ShowcaseLiveApplication,
  ShowcaseScene,
} from './types'

export function ApplicationDock(props: {
  applications: ShowcaseApplication[]
  scenes: ShowcaseScene[]
  totalCount: number
  selectedAppId?: string
  domain: string
  featuredOnly: boolean
  period: string
  activePage: number
  pages: number
  isLive: boolean
  loading: boolean
  liveApps: Map<string, ShowcaseLiveApplication>
  onSelectDomain: (id: string) => void
  onSetFeaturedOnly: (featuredOnly: boolean) => void
  onSelectApp: (app: ShowcaseApplication) => void
  onPageChange: (page: number) => void
}) {
  const { t } = useTranslation()
  const maxTokens = Math.max(
    1,
    ...props.applications.map((item) => item.tokens)
  )

  return (
    <section
      className='sc-dock'
      aria-label={t('Business applications in action')}
    >
      <div className='sc-panel-head'>
        <div>
          <h2>{t('Business applications')}</h2>
          <p className='sc-panel-sub'>
            {t('{{apps}} applications · {{domains}} domains', {
              apps: props.totalCount,
              domains: props.scenes.length,
            })}
          </p>
        </div>
        <div
          className='sc-segment'
          role='group'
          aria-label={t('Application scope')}
        >
          <button
            type='button'
            aria-pressed={props.featuredOnly}
            onClick={() => props.onSetFeaturedOnly(true)}
          >
            {t('Featured')}
          </button>
          <button
            type='button'
            aria-pressed={!props.featuredOnly}
            onClick={() => props.onSetFeaturedOnly(false)}
          >
            {t('All')}
          </button>
        </div>
      </div>

      <div
        className='sc-domain-strip'
        role='group'
        aria-label={t('Business domains')}
      >
        <button
          type='button'
          aria-pressed={props.domain === 'all'}
          onClick={() => props.onSelectDomain('all')}
        >
          {t('All')}
        </button>
        {sceneDefinitions.map((scene) => (
          <button
            type='button'
            key={scene.id}
            aria-pressed={props.domain === scene.id}
            onClick={() => props.onSelectDomain(scene.id)}
          >
            <i style={{ background: scene.color }} aria-hidden='true' />
            {t(scene.name)}
          </button>
        ))}
      </div>

      <div className='sc-app-list'>
        {props.applications.map((item) => {
          const live = props.liveApps.get(item.id)
          const scene = sceneDefinitions.find((s) => s.id === item.scene)
          const isSelected = props.selectedAppId === item.id
          const widthPct = Math.max(
            4,
            Math.round((item.tokens / maxTokens) * 100)
          )
          return (
            <button
              type='button'
              key={item.id}
              className={`sc-app-row ${isSelected ? 'is-selected' : ''}`}
              aria-pressed={isSelected}
              onClick={() => props.onSelectApp(item)}
              style={
                {
                  '--scene-accent': scene?.color || '#38f2c6',
                } as React.CSSProperties
              }
            >
              <div className='sc-app-row-top'>
                <strong className='sc-app-name'>
                  <i
                    className={
                      props.isLive && live && live.inFlight > 0
                        ? 'sc-dot sc-dot-live'
                        : 'sc-dot'
                    }
                    aria-hidden='true'
                  />
                  {item.name}
                </strong>
                <span className='sc-app-domain'>
                  {t(scene?.name || 'Business application')}
                </span>
              </div>

              <p className='sc-app-headline'>{t(item.headline)}</p>

              <div className='sc-app-meta'>
                <span className='sc-app-live-metric'>
                  {props.isLive && live && live.inFlight > 0 ? (
                    <>
                      <b>{live.inFlight}</b> {t('in service')}
                    </>
                  ) : (
                    <Amount value={item.requests} kind='requests' />
                  )}
                </span>
                <span className='sc-app-tokens'>
                  <Amount value={item.tokens} />
                  <em>Tokens</em>
                </span>
              </div>

              <div className='sc-app-bar' aria-hidden='true'>
                <span style={{ width: `${widthPct}%` }} />
              </div>
            </button>
          )
        })}

        {!props.applications.length && (
          <div className='sc-empty'>
            {t(
              props.loading
                ? 'Reading application usage'
                : 'No applications in this domain and period'
            )}
          </div>
        )}
      </div>

      <div className='sc-dock-foot'>
        <span>
          {props.period} · {t('Recorded usage')}
        </span>
        {props.pages > 1 && (
          <div className='sc-pager'>
            <button
              type='button'
              aria-label={t('Previous applications')}
              disabled={props.activePage === 0}
              onClick={() => props.onPageChange(props.activePage - 1)}
            >
              ←
            </button>
            <span>
              {props.activePage + 1} / {props.pages}
            </span>
            <button
              type='button'
              aria-label={t('Next applications')}
              disabled={props.activePage >= props.pages - 1}
              onClick={() => props.onPageChange(props.activePage + 1)}
            >
              →
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
