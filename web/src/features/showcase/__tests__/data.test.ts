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
import { describe, expect, test } from 'vitest'

import {
  aggregateUsage,
  computeOperatingDays,
  describeApplication,
  formatAmount,
  formatDuration,
  modelFamilyId,
  modelType,
  normalizeGentisLiveModels,
  normalizeGentisPlatformModels,
  normalizeGentisUsageModels,
} from '../data'
import type {
  ShowcaseApplicationModel,
  ShowcaseLiveModel,
  ShowcaseSnapshot,
} from '../types'

const snapshot: ShowcaseSnapshot = {
  asOf: '2026-11-01T16:10:00Z',
  latestBucket: '2026-11-01T16:00:00Z',
  source: 'gateway',
  granularity: 'hourly',
  firstDay: '2026-10-30',
  lastDay: '2026-11-02',
  rows: [
    {
      applicationId: 'app:AI 代码辅助',
      name: 'AI 代码辅助',
      model: 'qwen3-coder',
      bucket: 1793548800,
      day: '2026-11-02',
      tokens: 100,
      requests: 1,
    },
    {
      applicationId: 'app:AI 代码辅助',
      name: 'AI 代码辅助',
      model: 'qwen3-coder',
      bucket: 1793552400,
      day: '2026-11-02',
      tokens: 300,
      requests: 3,
    },
    {
      applicationId: 'app:AI 代码辅助',
      name: 'AI 代码辅助',
      model: 'general',
      bucket: 1793462400,
      day: '2026-11-01',
      tokens: 50,
      requests: 1,
    },
    {
      applicationId: 'app:网络安全智能监察平台',
      name: '网络安全智能监察平台',
      model: 'qwen3-coder',
      bucket: 1793548800,
      day: '2026-11-02',
      tokens: 25,
      requests: 1,
    },
    {
      applicationId: 'unassigned',
      name: 'Unassigned application',
      model: 'Unclassified model',
      bucket: 1793548800,
      day: '2026-11-02',
      tokens: 20,
      requests: 2,
    },
    {
      applicationId: 'app:智能会议纪要平台',
      name: '智能会议纪要平台',
      model: 'general',
      bucket: 1793289600,
      day: '2026-10-30',
      tokens: 10,
      requests: 1,
    },
  ],
}

describe('showcase history aggregation', () => {
  test('hourly rows sharing a canonical application sum without duplicating application, model or active-day coverage', () => {
    const usage = aggregateUsage(snapshot, 3)
    expect(usage.tokens).toBe(495)
    expect(usage.requests).toBe(8)
    expect(usage.applications).toHaveLength(2)
    expect(usage.applications[0]).toMatchObject({
      id: 'app:AI 代码辅助',
      tokens: 450,
      requests: 5,
      activeDays: 2,
    })
    expect(usage.applications[0].models).toEqual([
      { id: 'qwen3-coder', tokens: 400, requests: 4 },
      { id: 'general', tokens: 50, requests: 1 },
    ])
    expect(usage.applications[0].days).toEqual([
      { day: '2026-11-01', tokens: 50, requests: 1 },
      { day: '2026-11-02', tokens: 400, requests: 4 },
    ])
    expect(usage.scenes).toEqual([
      expect.objectContaining({
        id: 'development',
        applications: 1,
        tokens: 450,
        requests: 5,
      }),
      expect.objectContaining({
        id: 'security',
        applications: 1,
        tokens: 25,
        requests: 1,
      }),
    ])
    expect(
      usage.models.find((model) => model.id === 'qwen3-coder')?.applicationIds
    ).toEqual(['app:AI 代码辅助', 'app:网络安全智能监察平台'])
  })

  test('unassigned identity remains in global, model and daily totals without becoming an application or domain', () => {
    const usage = aggregateUsage(snapshot, 1)
    expect(usage).toMatchObject({
      tokens: 445,
      requests: 7,
      unassignedTokens: 20,
      unassignedRequests: 2,
      firstDay: '2026-11-02',
    })
    expect(
      usage.applications.some((app) => app.name === 'Unassigned application')
    ).toBe(false)
    expect(
      usage.models.find((model) => model.id === 'Unclassified model')
    ).toEqual({
      id: 'Unclassified model',
      type: 'Unclassified model',
      tokens: 20,
      requests: 2,
      applicationIds: [],
    })
    expect(usage.days).toEqual([
      { day: '2026-11-02', tokens: 445, requests: 7 },
    ])
  })

  test('the server Shanghai calendar day controls the window even when collection UTC date is the previous day', () => {
    expect(aggregateUsage(snapshot, 1).applications[0].tokens).toBe(400)
    expect(aggregateUsage(snapshot, 3).firstDay).toBe('2026-10-31')
    expect(
      aggregateUsage(snapshot, 4).applications.find(
        (app) => app.name === '智能会议纪要平台'
      )?.tokens
    ).toBe(10)
  })

  test('empty history returns no invented application, domain or daily records', () => {
    expect(aggregateUsage({ ...snapshot, rows: [] }, 7)).toEqual({
      tokens: 0,
      requests: 0,
      unassignedTokens: 0,
      unassignedRequests: 0,
      firstDay: '2026-10-27',
      lastDay: '2026-11-02',
      applications: [],
      scenes: [],
      models: [],
      days: [],
    })
  })

  test('invalid usage and totals beyond integer precision cannot render as exact usage', () => {
    expect(() =>
      aggregateUsage({
        ...snapshot,
        rows: [{ ...snapshot.rows[0], tokens: -1 }],
      })
    ).toThrow('Invalid showcase usage')
    expect(() =>
      aggregateUsage({
        ...snapshot,
        rows: [
          { ...snapshot.rows[0], tokens: Number.MAX_SAFE_INTEGER },
          snapshot.rows[1],
        ],
      })
    ).toThrow('numeric precision')
  })
})

describe('showcase editorial classification and formatting', () => {
  test('confirmed spotlight products and generic fallback rules assign the six business domains', () => {
    expect(describeApplication('A1-Gentis 企业智能平台')).toMatchObject({
      scene: 'platform',
      featured: 1,
    })
    expect(describeApplication('YMSM-3S')).toMatchObject({
      scene: 'business',
      featured: 2,
    })
    expect(describeApplication('智能会议纪要平台')).toMatchObject({
      scene: 'knowledge',
      featured: 3,
    })
    expect(describeApplication('网络安全智能监察平台')).toMatchObject({
      scene: 'security',
      featured: 4,
    })
    expect(describeApplication('人事智能体')).toMatchObject({
      scene: 'business',
      featured: 5,
    })
    expect(describeApplication('AI 代码辅助')).toMatchObject({
      scene: 'development',
      featured: 11,
    })
    expect(describeApplication('AI 数字人交互').scene).toBe('content')
    expect(describeApplication('新安全巡检').scene).toBe('security')
    expect(modelType('general-thinking')).toBe('Reasoning mode')
    expect(modelType('bge-reranker-v2-m3')).toBe('Reranking service')
  })

  test('compact quantities, operating days and durations format deterministically', () => {
    expect(formatAmount(0)).toEqual({ value: '0', unit: '' })
    expect(formatAmount(1_250_000, 'requests')).toEqual({
      value: '1.25',
      unit: 'M requests',
    })
    expect(formatAmount(1_250_000_000)).toEqual({ value: '1.25', unit: 'B' })
    expect(formatAmount(Number.NaN)).toEqual({ value: '—', unit: '' })
    expect(computeOperatingDays('2025-09-18', '2026-11-27')).toBe(436)
    expect(computeOperatingDays(null, '2026-11-27')).toBeNull()
    expect(formatDuration(320)).toEqual({ value: '320', unit: 'ms' })
    expect(formatDuration(1450)).toEqual({ value: '1.45', unit: 's' })
    expect(formatDuration(null)).toEqual({ value: '—', unit: '' })
  })
})

describe('Gentis engine family mapping', () => {
  test('channel-mapped Gentis aliases resolve into their true Gentis engine families while excluding scratch models', () => {
    expect(modelFamilyId('Gentis-Thinking')).toBe('gentis')
    expect(modelFamilyId('qwen3-coder')).toBe('gentis')
    expect(modelFamilyId(' GENTIS-LITE-thinking ')).toBe('gentis-lite')
    expect(modelFamilyId('Qwen-3.8-27B')).toBe('gentis-lite')
    expect(modelFamilyId('Qwen-3.8-27B-thinking')).toBe('gentis-lite')
    expect(modelFamilyId('qwen3.5-35b-a3b')).toBe('gentis-turbo')
    expect(modelFamilyId('qwen3.5-35b-a3b-thinking')).toBe('gentis-turbo')
    expect(modelFamilyId('Qwen')).toBe('gentis-turbo')
    expect(modelFamilyId('gentis-sub')).toBe('gentis-sub')
    expect(modelFamilyId('gentis-temp')).toBeNull()
    expect(modelFamilyId('gentisPlus')).toBeNull()
    expect(modelFamilyId('claude-opus-5-5')).toBeNull()
  })

  test('normalizing the application model view combines mapped aliases without altering all-model totals', () => {
    const models: ShowcaseApplicationModel[] = [
      { id: 'gentis', tokens: 100, requests: 1 },
      { id: 'gentis-thinking', tokens: 200, requests: 2 },
      { id: 'qwen3-coder', tokens: 300, requests: 3 },
      { id: 'gentis-lite', tokens: 400, requests: 4 },
      { id: 'gentis-lite-thinking', tokens: 500, requests: 5 },
      { id: 'other-model', tokens: 1000, requests: 10 },
    ]
    const source = {
      ...snapshot,
      rows: models.map((model) => ({
        ...snapshot.rows[0],
        model: model.id,
        tokens: model.tokens,
        requests: model.requests,
      })),
    }
    const usage = aggregateUsage(source, 1)
    const app = usage.applications[0]
    expect(normalizeGentisUsageModels(app.models)).toEqual([
      { id: 'gentis-lite', tokens: 900, requests: 9 },
      { id: 'gentis', tokens: 600, requests: 6 },
    ])
    expect(app).toMatchObject({ tokens: 2500, requests: 25 })
    expect(usage).toMatchObject({ tokens: 2500, requests: 25 })
    expect(app.models).toHaveLength(6)
    expect(usage.models).toHaveLength(6)
  })

  test('platform families union applications across Gentis variants and mapped aliases', () => {
    const families = normalizeGentisPlatformModels([
      {
        id: 'gentis',
        type: 'General model service',
        tokens: 100,
        requests: 1,
        applicationIds: ['app:a'],
      },
      {
        id: 'qwen3-coder',
        type: 'Coding service',
        tokens: 500,
        requests: 5,
        applicationIds: ['app:b', 'app:a'],
      },
      {
        id: 'gentis-lite-thinking',
        type: 'Reasoning mode',
        tokens: 20,
        requests: 2,
        applicationIds: [],
      },
      {
        id: 'other-model',
        type: 'General model service',
        tokens: 1000,
        requests: 10,
        applicationIds: ['app:c'],
      },
    ])
    expect(families).toEqual([
      {
        id: 'gentis',
        type: 'Gentis model family',
        tokens: 600,
        requests: 6,
        applicationIds: ['app:a', 'app:b'],
      },
      {
        id: 'gentis-lite',
        type: 'Gentis model family',
        tokens: 20,
        requests: 2,
        applicationIds: [],
      },
    ])
  })

  test('live families sum stages and context and weight first-token time by responses already started', () => {
    const models: ShowcaseLiveModel[] = [
      {
        id: 'gentis',
        inFlight: 2,
        generating: 1,
        prefilling: 1,
        promptTokens: 10,
        maxAgeMs: 50,
        observedTTFTMs: 100,
      },
      {
        id: 'qwen3-coder',
        inFlight: 3,
        generating: 3,
        prefilling: 0,
        promptTokens: 20,
        maxAgeMs: 200,
        observedTTFTMs: 500,
      },
      {
        id: 'gentis-lite',
        inFlight: 2,
        generating: 0,
        prefilling: 2,
        promptTokens: 7,
        maxAgeMs: 10,
        observedTTFTMs: null,
      },
      {
        id: 'other-model',
        inFlight: 40,
        generating: 40,
        prefilling: 0,
        promptTokens: 1000,
        maxAgeMs: 1000,
        observedTTFTMs: 2000,
      },
    ]
    expect(normalizeGentisLiveModels(models)).toEqual([
      {
        id: 'gentis',
        inFlight: 5,
        generating: 4,
        prefilling: 1,
        promptTokens: 30,
        maxAgeMs: 200,
        observedTTFTMs: 400,
      },
      {
        id: 'gentis-lite',
        inFlight: 2,
        generating: 0,
        prefilling: 2,
        promptTokens: 7,
        maxAgeMs: 10,
        observedTTFTMs: null,
      },
    ])
  })

  test('empty model sources create no invented Gentis family', () => {
    expect(normalizeGentisUsageModels([])).toEqual([])
    expect(normalizeGentisPlatformModels([])).toEqual([])
    expect(normalizeGentisLiveModels([])).toEqual([])
  })
})
