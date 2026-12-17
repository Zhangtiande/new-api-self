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
import { useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

let cachedSupportsDisplayTransition: boolean | undefined

function canTransitionDisplay(): boolean {
  if (cachedSupportsDisplayTransition !== undefined) {
    return cachedSupportsDisplayTransition
  }
  if (
    typeof window === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false
  }
  const probe = document.createElement('div')
  probe.style.cssText =
    'transition: display 1s allow-discrete !important; display: block;'
  document.body.appendChild(probe)
  void getComputedStyle(probe).display
  probe.style.display = 'none'
  cachedSupportsDisplayTransition = getComputedStyle(probe).display === 'block'
  probe.remove()
  return cachedSupportsDisplayTransition
}

function supportsTopLayerExit(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.CSS?.supports?.('overlay', 'auto')) &&
    canTransitionDisplay()
  )
}

export function SourceDialog(props: {
  open: boolean
  firstDay: string
  lastDay: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const dialogRef = useRef<HTMLDialogElement>(null)

  const closeAnimated = useCallback(async () => {
    const dialog = dialogRef.current
    if (!dialog || !dialog.open) {
      props.onClose()
      return
    }
    if (!supportsTopLayerExit()) {
      dialog.setAttribute('data-closing', '')
      const animations = dialog.getAnimations?.({ subtree: true }) ?? []
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((animation) => animation.finished)),
          new Promise((resolve) => setTimeout(resolve, 400)),
        ])
      }
      if (!dialog.hasAttribute('data-closing')) return
      dialog.removeAttribute('data-closing')
    }
    dialog.close()
    props.onClose()
  }, [props])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (props.open) {
      dialog.removeAttribute('data-closing')
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [props.open])

  // Mandatory Safari light-dismiss fallback for <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const supportsClosedBy =
      typeof HTMLDialogElement !== 'undefined' &&
      'closedBy' in HTMLDialogElement.prototype
    if (supportsClosedBy) return
    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog) return
      const rect = dialog.getBoundingClientRect()
      const insideContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width
      if (!insideContent) {
        void closeAnimated()
      }
    }
    dialog.addEventListener('click', handleBackdropClick)
    return () => dialog.removeEventListener('click', handleBackdropClick)
  }, [closeAnimated])

  return (
    <dialog
      ref={dialogRef}
      className='sc-source-dialog'
      aria-labelledby='showcase-source-dialog-title'
      {...({ closedby: 'any' } as Record<string, string>)}
      onCancel={(event) => {
        event.preventDefault()
        void closeAnimated()
      }}
      onClose={() => props.onClose()}
    >
      <div className='sc-dialog-head'>
        <h2 id='showcase-source-dialog-title'>
          {t('Real services. Visible business value.')}
        </h2>
        <button
          type='button'
          className='sc-dialog-x'
          aria-label={t('Close data scope')}
          onClick={() => {
            void closeAnimated()
          }}
        >
          {t('Close')} ×
        </button>
      </div>
      <dl className='sc-dialog-list'>
        <div>
          <dt>{t('Real-time services')}</dt>
          <dd>
            {t(
              'Current requests, input context, applications and models come from complete in-memory gateway aggregates. They update every 5 seconds. Application names are combined across departments; people, keys and addresses are excluded.'
            )}
          </dd>
        </div>
        <div>
          <dt>{t('Application relationships')}</dt>
          <dd>
            {t(
              'Lines show recorded application-model calls in the selected period. Glowing particles flow only when live in-flight requests are active. Mapped model aliases are grouped into their underlying Gentis engine families while platform totals retain every model.'
            )}
          </dd>
        </div>
        <div>
          <dt>{t('Professional inference')}</dt>
          <dd>
            {t(
              'Fresh engine samples are deduplicated by endpoint. Input and output sum valid sources; cache reuse is weighted by valid input. Unavailable measurements remain unknown. Endpoints do not represent physical machine counts.'
            )}
          </dd>
        </div>
        <div>
          <dt>{t('Historical usage')}</dt>
          <dd>
            {t(
              'All-time totals cover all recorded models and are independent of the period filters.'
            )}{' '}
            {t(
              'Usage is aggregated hourly and refreshed every 5 minutes, using Beijing calendar days. Platform totals include unattributed usage; application and domain coverage exclude it.'
            )}{' '}
            {props.firstDay} — {props.lastDay}
          </dd>
        </div>
        <div>
          <dt>{t('Continuous updates and access')}</dt>
          <dd>
            {t(
              'This page uses the project login and automatic access-token refresh. Temporary network failures retain the last successful data with its timestamp. Expired or revoked login sessions require signing in again; no permanent administrator credential is created.'
            )}
          </dd>
        </div>
      </dl>
      <div className='sc-dialog-foot'>
        <button
          type='button'
          className='sc-dialog-confirm'
          onClick={() => {
            void closeAnimated()
          }}
        >
          {t('Return to showcase')}
        </button>
      </div>
    </dialog>
  )
}
