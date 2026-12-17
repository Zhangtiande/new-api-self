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
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { isAxiosError } from 'axios'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { toIntlLocale } from '@/i18n/languages'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { AdoptionHorizon } from './adoption-horizon'
import { getShowcaseCurrent, getShowcaseSnapshot } from './api'
import { ApplicationDock } from './application-dock'
import { ComputeTelemetry } from './compute-telemetry'
import {
  aggregateUsage,
  modelFamilyId,
  normalizeGentisLiveModels,
  normalizeGentisPlatformModels,
  normalizeGentisUsageModels,
} from './data'
import { LivePulse } from './live-pulse'
import { Masthead } from './masthead'
import { OpticalStage } from './optical-stage'
import { SourceDialog } from './source-dialog'
import type {
  ShowcaseApplication,
  ShowcaseSample,
  ShowcaseSelection,
  ShowcaseSnapshot,
} from './types'

import './showcase.css'

const PAGE_SIZE = 5
const FEATURED_THRESHOLD = 9

export function ShowcaseDashboard() {
  const { t, i18n } = useTranslation()
  const role = useAuthStore((state) => state.auth.user?.role)
  const sid = useAuthStore((state) => state.auth.session?.sid)
  const isAdmin = Boolean(role && role >= ROLE.ADMIN)

  const [range, setRange] = useState(30)
  const [domain, setDomain] = useState('all')
  const [featuredOnly, setFeaturedOnly] = useState(true)
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<ShowcaseSelection>({
    type: 'app',
    id: 'app:A1-Gentis 企业智能平台',
  })
  const [touring, setTouring] = useState(true)
  const [tourStep, setTourStep] = useState(0)
  const [historyMetric, setHistoryMetric] = useState<'tokens' | 'requests'>(
    'tokens'
  )
  const [historyScope, setHistoryScope] = useState<'platform' | 'case'>(
    'platform'
  )
  const [samples, setSamples] = useState<ShowcaseSample[]>([])
  const [now, setNow] = useState(Date.now)
  const [showSources, setShowSources] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [notice, setNotice] = useState('')
  const screenRef = useRef<HTMLDivElement>(null)

  const snapshotQuery = useQuery({
    queryKey: ['showcase', 'history', 'lifetime', sid],
    queryFn: ({ signal }) => getShowcaseSnapshot(signal),
    enabled: isAdmin,
    refetchInterval: 300_000,
    refetchIntervalInBackground: true,
    staleTime: 300_000,
    retry: 1,
  })
  const liveQuery = useQuery({
    queryKey: ['showcase', 'live', sid],
    queryFn: ({ signal }) => getShowcaseCurrent(signal),
    enabled: isAdmin,
    refetchInterval: 5_000,
    refetchIntervalInBackground: true,
    retry: false,
  })

  const accessDenied = [snapshotQuery.error, liveQuery.error].some(
    (error) => isAxiosError(error) && error.response?.status === 403
  )

  const snapshot = snapshotQuery.data?.snapshot
  const lifetime = snapshotQuery.data?.lifetime
  const today = new Date(now + 28_800_000).toISOString().slice(0, 10)
  const emptySnapshot = useMemo<ShowcaseSnapshot>(
    () => ({
      asOf: `${today}T00:00:00+08:00`,
      latestBucket: null,
      source: 'gateway',
      granularity: 'hourly',
      firstDay: today,
      lastDay: today,
      rows: [],
    }),
    [today]
  )

  const data = useMemo(
    () => aggregateUsage(snapshot || emptySnapshot, range),
    [snapshot, range, emptySnapshot]
  )

  const lastCurrent = liveQuery.data
  const current = useMemo(() => {
    if (
      lastCurrent?.status !== 'available' ||
      now < Date.parse(lastCurrent.asOf) - 5_000 ||
      now >= Date.parse(lastCurrent.validUntil)
    ) {
      return null
    }
    return {
      ...lastCurrent,
      engines: lastCurrent.engines.filter(
        (engine) =>
          now >= Date.parse(engine.asOf) - 5_000 &&
          now < Date.parse(engine.validUntil)
      ),
    }
  }, [lastCurrent, now])

  const locale = toIntlLocale(i18n.language)
  const clock = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        timeZone: 'Asia/Shanghai',
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    [locale]
  )
  const dateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        timeZone: 'Asia/Shanghai',
        month: '2-digit',
        day: '2-digit',
        weekday: 'long',
      }),
    [locale]
  )

  const period =
    range === 1 ? t('Today') : t('Last {{count}} days', { count: range })

  const liveApps = useMemo(
    () => new Map(current?.applications.map((item) => [item.id, item])),
    [current]
  )
  const gentisLive = useMemo(
    () => normalizeGentisLiveModels(current?.models || []),
    [current]
  )
  const liveModels = useMemo(
    () => new Map(gentisLive.map((item) => [item.id, item])),
    [gentisLive]
  )
  const gentisModels = useMemo(
    () => normalizeGentisPlatformModels(data.models),
    [data.models]
  )

  const featured = useMemo(() => {
    const primary = data.applications
      .filter((app) => app.featured <= FEATURED_THRESHOLD)
      .sort((a, b) => a.featured - b.featured)
    if (primary.length > 0) return primary
    return data.applications.slice(0, PAGE_SIZE)
  }, [data.applications])

  const tourIds = featured.map((app) => app.id).join('|')

  const selectedModel =
    selected.type === 'model'
      ? gentisModels.find((model) => model.id === selected.id)
      : undefined

  const eligible = useMemo(
    () =>
      data.applications.filter(
        (app) =>
          (!selectedModel || selectedModel.applicationIds.includes(app.id)) &&
          (domain === 'all' || app.scene === domain)
      ),
    [data.applications, selectedModel, domain]
  )

  const candidates = useMemo(() => {
    if (featuredOnly) {
      const onlyFeatured = eligible
        .filter((app) => app.featured <= FEATURED_THRESHOLD)
        .sort((a, b) => a.featured - b.featured)
      if (onlyFeatured.length > 0) return onlyFeatured
    }
    return [...eligible].sort(
      (a, b) => a.featured - b.featured || b.tokens - a.tokens
    )
  }, [eligible, featuredOnly])

  const activeApp = selectedModel
    ? undefined
    : eligible.find((item) => item.id === selected.id) ||
      candidates[0] ||
      eligible[0]

  const pages = Math.max(1, Math.ceil(candidates.length / PAGE_SIZE))
  const activePage = touring
    ? Math.max(
        0,
        Math.floor(
          candidates.findIndex((item) => item.id === activeApp?.id) / PAGE_SIZE
        )
      )
    : Math.min(page, pages - 1)
  const visibleApps = candidates.slice(
    activePage * PAGE_SIZE,
    activePage * PAGE_SIZE + PAGE_SIZE
  )

  const stageLive = selectedModel
    ? liveModels.get(selectedModel.id)
    : liveApps.get(activeApp?.id || '')

  const relatedApps = useMemo(() => {
    if (selectedModel) {
      return data.applications
        .filter((item) => selectedModel.applicationIds.includes(item.id))
        .slice(0, PAGE_SIZE)
    }
    return [
      activeApp,
      ...featured.filter((item) => item.id !== activeApp?.id),
      ...data.applications.filter(
        (item) =>
          item.id !== activeApp?.id && !featured.some((f) => f.id === item.id)
      ),
    ]
      .filter((item): item is ShowcaseApplication => Boolean(item))
      .slice(0, PAGE_SIZE)
  }, [selectedModel, data.applications, activeApp, featured])

  const gentisApplications = useMemo(
    () =>
      relatedApps.map((item) => ({
        ...item,
        models: normalizeGentisUsageModels(item.models),
      })),
    [relatedApps]
  )

  const modelIds = useMemo(() => {
    const ids = new Set<string>()
    if (selectedModel) {
      ids.add(selectedModel.id)
    } else {
      for (const m of normalizeGentisUsageModels(activeApp?.models || []).slice(
        0,
        3
      )) {
        ids.add(m.id)
      }
    }
    for (const item of gentisApplications) {
      for (const m of item.models.slice(0, 2)) {
        ids.add(m.id)
      }
    }
    for (const m of gentisModels) {
      ids.add(m.id)
    }
    return [...ids].slice(0, 4)
  }, [selectedModel, activeApp, gentisApplications, gentisModels])

  const historyDays = useMemo(() => {
    if (historyScope === 'platform') return data.days
    const caseDays = new Map(activeApp?.days.map((day) => [day.day, day]))
    if (selectedModel && snapshot) {
      for (const row of snapshot.rows) {
        if (
          modelFamilyId(row.model) !== selectedModel.id ||
          row.day < data.firstDay ||
          row.day > data.lastDay
        ) {
          continue
        }
        const day = caseDays.get(row.day) || {
          day: row.day,
          tokens: 0,
          requests: 0,
        }
        day.tokens += row.tokens
        day.requests += row.requests
        caseDays.set(row.day, day)
      }
    }
    return data.days.map(
      (day) => caseDays.get(day.day) || { day: day.day, tokens: 0, requests: 0 }
    )
  }, [
    historyScope,
    data.days,
    data.firstDay,
    data.lastDay,
    activeApp,
    selectedModel,
    snapshot,
  ])

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await screenRef.current?.requestFullscreen()
    } catch {
      setNotice(t('Open this page in a browser window to use full screen'))
    }
  }, [t])

  const toggleTour = useCallback(() => {
    setTouring((prev) => {
      const next = !prev
      if (next) {
        setDomain('all')
        setFeaturedOnly(true)
        setSelected({ type: 'app', id: featured[0]?.id || '' })
        setTourStep((s) => s + 1)
      }
      return next
    })
  }, [featured])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (
      !lastCurrent ||
      lastCurrent.status !== 'available' ||
      Date.now() >= Date.parse(lastCurrent.validUntil)
    ) {
      return
    }
    const sumEngines = (
      key: 'inputTokensPerSecond' | 'outputTokensPerSecond'
    ) => {
      const values = lastCurrent.engines
        .filter(
          (engine) =>
            Date.now() >= Date.parse(engine.asOf) - 5_000 &&
            Date.now() < Date.parse(engine.validUntil)
        )
        .map((engine) => engine[key])
        .filter((value): value is number => value != null)
      return values.length
        ? values.reduce((total, value) => total + value, 0)
        : null
    }
    setSamples((previous) => [
      ...previous.filter(
        (point) =>
          Date.parse(point.asOf) > Date.now() - 900_000 &&
          point.asOf !== lastCurrent.asOf
      ),
      {
        asOf: lastCurrent.asOf,
        inFlight: lastCurrent.inFlight,
        generating: lastCurrent.generating,
        promptTokens: lastCurrent.promptTokens,
        inputTokensPerSecond: sumEngines('inputTokensPerSecond'),
        outputTokensPerSecond: sumEngines('outputTokensPerSecond'),
      },
    ])
  }, [lastCurrent])

  useEffect(() => {
    if (!touring || !tourIds) return
    const ids = tourIds.split('|')
    const timer = setInterval(() => {
      setSelected((previous) => ({
        type: 'app',
        id: ids[(ids.indexOf(previous.id) + 1) % ids.length],
      }))
      setTourStep((step) => step + 1)
    }, 12_000)
    return () => clearInterval(timer)
  }, [touring, tourIds])

  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (showSources) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName)
      ) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        toggleTour()
      } else if (event.key === 'f' || event.key === 'F') {
        event.preventDefault()
        void toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showSources, toggleTour, toggleFullscreen])

  function chooseApp(item: ShowcaseApplication) {
    setSelected({ type: 'app', id: item.id })
    setTouring(false)
    const targetDomain =
      domain !== 'all' && item.scene === domain ? domain : 'all'
    const targetRows = data.applications.filter(
      (candidate) => targetDomain === 'all' || candidate.scene === targetDomain
    )
    setDomain(targetDomain)
    setFeaturedOnly(false)
    setPage(
      Math.max(
        0,
        Math.floor(
          targetRows.findIndex((candidate) => candidate.id === item.id) /
            PAGE_SIZE
        )
      )
    )
    setHistoryScope('case')
  }

  function chooseModel(id: string) {
    setSelected({ type: 'model', id })
    setTouring(false)
    setDomain('all')
    setFeaturedOnly(false)
    setPage(0)
    setHistoryScope('case')
  }

  function chooseDomain(id: string) {
    setDomain(id)
    setFeaturedOnly(false)
    setTouring(false)
    setPage(0)
    const first = data.applications.find(
      (item) => id === 'all' || item.scene === id
    )
    setSelected({ type: 'app', id: first?.id || '' })
  }

  if (!isAdmin || accessDenied) {
    return (
      <div className='showcase-screen'>
        <div className='sc-denied'>
          <h1>{t('Administrator access required')}</h1>
          <Link to='/dashboard/$section' params={{ section: 'overview' }}>
            {t('Return to dashboard')}
          </Link>
        </div>
      </div>
    )
  }

  let lastSampleTime = '—'
  if (current) {
    lastSampleTime = clock.format(new Date(current.asOf))
  } else if (lastCurrent) {
    lastSampleTime = clock.format(new Date(lastCurrent.asOf))
  }

  return (
    <div ref={screenRef} className='showcase-screen'>
      <main className='sc-shell'>
        <Masthead
          lifetime={lifetime}
          isLive={Boolean(current)}
          clockText={clock.format(new Date(now))}
          dateText={dateFmt.format(new Date(now))}
          touring={touring}
          fullscreen={fullscreen}
          onToggleTour={toggleTour}
          onToggleFullscreen={() => {
            void toggleFullscreen()
          }}
          onOpenSources={() => setShowSources(true)}
        />

        <div className='sc-main-grid'>
          <ApplicationDock
            applications={visibleApps}
            scenes={data.scenes}
            totalCount={data.applications.length}
            selectedAppId={activeApp?.id}
            domain={domain}
            featuredOnly={featuredOnly}
            period={period}
            activePage={activePage}
            pages={pages}
            isLive={Boolean(current)}
            loading={snapshotQuery.isFetching}
            liveApps={liveApps}
            onSelectDomain={chooseDomain}
            onSetFeaturedOnly={(next) => {
              setFeaturedOnly(next)
              setTouring(false)
              setPage(0)
            }}
            onSelectApp={chooseApp}
            onPageChange={(nextPage) => {
              setTouring(false)
              setPage(nextPage)
            }}
          />

          <OpticalStage
            applications={gentisApplications}
            modelIds={modelIds}
            selected={
              selectedModel
                ? { type: 'model', id: selectedModel.id }
                : { type: 'app', id: activeApp?.id || '' }
            }
            selectedApp={activeApp}
            selectedModel={selectedModel}
            stageLive={stageLive}
            current={current ? { ...current, models: gentisLive } : null}
            period={period}
            touring={touring}
            tourCycleKey={`${activeApp?.id || selectedModel?.id || ''}-${tourStep}`}
            onSelectApp={chooseApp}
            onSelectModel={chooseModel}
          />

          <ComputeTelemetry
            current={current}
            lastCurrent={lastCurrent}
            now={now}
            lastSampleTime={lastSampleTime}
          />
        </div>

        <div className='sc-bottom-grid'>
          <LivePulse samples={samples} now={now} />

          <AdoptionHorizon
            scenes={data.scenes}
            days={historyDays}
            totalTokens={snapshot ? data.tokens : null}
            totalRequests={snapshot ? data.requests : null}
            range={range}
            historyScope={historyScope}
            historyMetric={historyMetric}
            hasSelectedModel={Boolean(selectedModel)}
            activeDomain={domain}
            onRangeChange={(nextRange) => {
              setRange(nextRange)
              setPage(0)
            }}
            onScopeChange={setHistoryScope}
            onMetricChange={setHistoryMetric}
            onSelectDomain={chooseDomain}
          />
        </div>

        <footer className='sc-footer'>
          <span>
            new-api · QuantumNous ·{' '}
            {t('Applications × model delivery × professional inference')}
          </span>
          <div className='sc-footer-right'>
            <span>
              {snapshot
                ? t('Usage snapshot {{time}} · updates every 5 minutes', {
                    time: clock.format(new Date(snapshot.asOf)),
                  })
                : t('Waiting for the usage snapshot')}
              {snapshotQuery.isError &&
                ` · ${t('Keeping the last successful snapshot')}`}
            </span>
            <button
              type='button'
              disabled={snapshotQuery.isFetching || liveQuery.isFetching}
              onClick={() => {
                void snapshotQuery.refetch()
                void liveQuery.refetch()
              }}
            >
              {t('Refresh data')}
            </button>
          </div>
        </footer>

        {notice && (
          <div className='sc-notice' role='status'>
            <span>{notice}</span>
            <button type='button' onClick={() => setNotice('')}>
              {t('Close')}
            </button>
          </div>
        )}

        <SourceDialog
          open={showSources}
          firstDay={data.firstDay}
          lastDay={data.lastDay}
          onClose={() => setShowSources(false)}
        />
      </main>
    </div>
  )
}
