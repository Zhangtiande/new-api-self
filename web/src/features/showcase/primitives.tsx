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
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { formatAmount } from './data'

function useAnimatedValue(target?: number | null): number | null | undefined {
  const [displayed, setDisplayed] = useState(target)
  const previousRef = useRef(target)

  useEffect(() => {
    const from = previousRef.current
    previousRef.current = target
    if (
      target == null ||
      from == null ||
      !Number.isFinite(target) ||
      !Number.isFinite(from) ||
      target === from ||
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplayed(target)
      return
    }
    let frameId = 0
    const duration = 520
    const startedAt = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayed(from + (target - from) * eased)
      if (progress < 1) {
        frameId = requestAnimationFrame(tick)
      }
    }
    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [target])

  return displayed
}

export function Amount(props: {
  value?: number | null
  kind?: string
  suffix?: string
  animate?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  const animated = useAnimatedValue(props.animate ? props.value : null)
  const resolved = props.animate ? animated : props.value
  const amount = resolved == null ? null : formatAmount(resolved, props.kind)

  let displayValue = amount?.value ?? '—'
  if (
    resolved != null &&
    Number.isFinite(resolved) &&
    resolved > 0 &&
    resolved < 0.1
  ) {
    displayValue = '<0.1'
  }

  return (
    <span className={`sc-amount ${props.className || ''}`}>
      <strong>{displayValue}</strong>
      {(amount?.unit || props.suffix) && (
        <small>
          {amount?.unit ? t(amount.unit) : ''}
          {props.suffix || ''}
        </small>
      )}
    </span>
  )
}

export function ArcGauge(props: {
  label: string
  valueText: string
  unitText?: string
  note: string
  ratio: number | null
  tone: 'cyan' | 'gold'
}) {
  const radius = 32
  const circumference = 2 * Math.PI * radius
  const clamped =
    props.ratio == null ? 0 : Math.max(0.04, Math.min(1, props.ratio))
  const dashOffset = circumference * (1 - clamped)

  return (
    <div className={`sc-gauge sc-gauge-${props.tone}`}>
      <div className='sc-gauge-ring' aria-hidden='true'>
        <svg viewBox='0 0 80 80'>
          <circle className='sc-gauge-track' cx='40' cy='40' r={radius} />
          {props.ratio != null && (
            <circle
              className='sc-gauge-arc'
              cx='40'
              cy='40'
              r={radius}
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          )}
        </svg>
        <div className='sc-gauge-readout'>
          <strong>{props.valueText}</strong>
          {props.unitText && <small>{props.unitText}</small>}
        </div>
      </div>
      <div className='sc-gauge-copy'>
        <span>{props.label}</span>
        <p>{props.note}</p>
      </div>
    </div>
  )
}
