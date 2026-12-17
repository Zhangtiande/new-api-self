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
import type {
  ShowcaseApplication,
  ShowcaseApplicationModel,
  ShowcaseApplicationStory,
  ShowcaseDay,
  ShowcaseLiveModel,
  ShowcaseModel,
  ShowcaseSceneDefinition,
  ShowcaseSceneId,
  ShowcaseSnapshot,
  ShowcaseUsage,
} from './types'

// Translation keys for the six confirmed business domains.
export const sceneDefinitions: ShowcaseSceneDefinition[] = [
  {
    id: 'platform',
    name: 'Agents and platforms',
    color: '#38f2c6',
    note: 'Enterprise AI portals, agent orchestration and unified compute foundation',
  },
  {
    id: 'development',
    name: 'Research and engineering',
    color: '#38bdf8',
    note: 'Coding assistance, engineering support and development efficiency workflows',
  },
  {
    id: 'business',
    name: 'Production and business',
    color: '#f4c97a',
    note: 'Core business systems, HR operations, equipment and manufacturing automation',
  },
  {
    id: 'knowledge',
    name: 'Knowledge and collaboration',
    color: '#818cf8',
    note: 'Intelligent meeting minutes, enterprise Q&A and knowledge accumulation',
  },
  {
    id: 'security',
    name: 'Security and operations',
    color: '#2dd4bf',
    note: 'Cybersecurity inspection, EHS compliance and intelligent monitoring',
  },
  {
    id: 'content',
    name: 'Content and interaction',
    color: '#f59e0b',
    note: 'Digital humans, 2D/3D visual agents and content generation',
  },
]

// Confirmed visitor-facing stories: 1-5 are featured spotlight tour cases; 10+ are visible portfolio apps.
const stories: Record<string, ShowcaseApplicationStory> = {
  'A1-Gentis 企业智能平台': {
    scene: 'platform',
    headline:
      'Enterprise multi-model intelligence hub providing unified AI access and agent services across business scenarios',
    featured: 1,
  },
  'YMSM-3S': {
    scene: 'business',
    headline:
      'Natively integrates large models into core professional business systems to empower front-line operations',
    featured: 2,
  },
  智能会议纪要平台: {
    scene: 'knowledge',
    headline:
      'Automatically organizes meeting discussions into structured minutes, turning daily collaboration into enterprise knowledge',
    featured: 3,
  },
  网络安全智能监察平台: {
    scene: 'security',
    headline:
      'Applies AI to cybersecurity inspection, log analysis and threat assessment to reinforce digital defenses',
    featured: 4,
  },
  人事智能体: {
    scene: 'business',
    headline:
      'Answers HR policy questions and process guidance around the clock for a warmer employee service experience',
    featured: 5,
  },
  'A1-Gentis 企业智能平台（中国区）': {
    scene: 'platform',
    headline:
      'Enterprise multi-model intelligence hub providing unified AI access and agent services across business scenarios',
    featured: 10,
  },
  'AI 代码辅助': {
    scene: 'development',
    headline:
      'Intelligent coding assistance embedded in IDEs and CLIs, invoking specialized coding and deep reasoning models on demand',
    featured: 11,
  },
  'AI 创新场景孵化（POC）': {
    scene: 'platform',
    headline:
      'Rapidly validates emerging business ideas and new AI paradigms to accelerate concepts into production',
    featured: 12,
  },
  'AI 问数': {
    scene: 'platform',
    headline:
      'Unified cloud intelligence entry point connecting cloud compute orchestration with business intelligence needs',
    featured: 13,
  },
  设备管理智能体: {
    scene: 'business',
    headline:
      'Smart inspection and maintenance assistant for production lines and plant equipment across the full lifecycle',
    featured: 14,
  },
  GIMAC: {
    scene: 'business',
    headline:
      'Brings standardized AI model capabilities into professional business systems to support intelligent upgrades',
    featured: 15,
  },
  'AI 数字人交互': {
    scene: 'content',
    headline:
      'Powers intelligent digital human dialogue and interactive presentations for exhibition halls and business briefings',
    featured: 16,
  },
}

export function describeApplication(name: string): ShowcaseApplicationStory {
  if (Object.hasOwn(stories, name)) return stories[name]
  let scene: ShowcaseSceneId = 'platform'
  if (/代码|开发|Copilot|coding/i.test(name)) scene = 'development'
  else if (/安全|监察|EHS/i.test(name)) scene = 'security'
  else if (/人事|设备|业务|制造|工厂/i.test(name)) scene = 'business'
  else if (/纪要|知识|搜索|文档|翻译|GPT/i.test(name)) scene = 'knowledge'
  else if (/数字人|图片|PPT|3D|视觉/i.test(name)) scene = 'content'
  return {
    scene,
    headline:
      'Connects practical business workflows with unified enterprise model services',
    featured: 99,
  }
}

export function modelType(name: string): string {
  if (name === 'Unclassified model') return 'Unclassified model'
  if (/rerank/i.test(name)) return 'Reranking service'
  if (/embedding|bge/i.test(name)) return 'Embedding service'
  if (/whisper/i.test(name)) return 'Speech service'
  if (/coder/i.test(name)) return 'Coding service'
  if (/thinking/i.test(name)) return 'Reasoning mode'
  return 'General model service'
}

// Verified against production channel model_mapping:
// - qwen3-coder, gentis, gentis-thinking share the flagship Gentis engine
// - qwen-3.8-27b(-thinking), gentis-lite(-thinking) share the Gentis Lite engine
// - qwen3.5-35b-a3b(-thinking), qwen, gentis-turbo(-thinking) share the Gentis Turbo engine
const GENTIS_MODEL_ALIASES: Record<string, string> = {
  'qwen3-coder': 'gentis',
  'qwen-3.8-27b': 'gentis-lite',
  'qwen-3.8-27b-thinking': 'gentis-lite',
  'qwen3.5-35b-a3b': 'gentis-turbo',
  'qwen3.5-35b-a3b-thinking': 'gentis-turbo',
  qwen: 'gentis-turbo',
}

export function modelFamilyId(name: string): string | null {
  const candidate = name.trim().toLowerCase()
  if (!candidate || candidate === 'gentis-temp') return null
  if (Object.hasOwn(GENTIS_MODEL_ALIASES, candidate)) {
    return GENTIS_MODEL_ALIASES[candidate]
  }
  if (!/^gentis(?:-|$)/.test(candidate)) return null
  return candidate.replace(/-thinking$/, '')
}

export function describeGentisModel(id: string): {
  roleKey: string
  detailKey: string
} {
  switch (id) {
    case 'gentis':
      return {
        roleKey: 'Flagship reasoning engine',
        detailKey: 'Deep reasoning, coding and complex enterprise workflows',
      }
    case 'gentis-lite':
      return {
        roleKey: 'Balanced lightweight engine',
        detailKey: 'High-concurrency daily business and agent tasks',
      }
    case 'gentis-turbo':
      return {
        roleKey: 'High-speed response engine',
        detailKey: 'Low-latency summaries, extraction and instant replies',
      }
    case 'gentis-sub':
      return {
        roleKey: 'Extended synergy engine',
        detailKey: 'Supplementary multi-model capacity for enterprise portals',
      }
    case 'gentis-image':
      return {
        roleKey: 'Visual generation engine',
        detailKey: 'Multimodal image synthesis for creative scenarios',
      }
    default:
      return {
        roleKey: 'Gentis model family',
        detailKey: 'Unified enterprise model capability',
      }
  }
}

export function normalizeGentisUsageModels(
  models: ShowcaseApplicationModel[]
): ShowcaseApplicationModel[] {
  const families = new Map<string, ShowcaseApplicationModel>()
  for (const model of models) {
    const id = modelFamilyId(model.id)
    if (!id) continue
    const family = families.get(id) ?? { id, tokens: 0, requests: 0 }
    family.tokens += model.tokens
    family.requests += model.requests
    families.set(id, family)
  }
  return [...families.values()].sort(
    (a, b) => b.tokens - a.tokens || a.id.localeCompare(b.id)
  )
}

export function normalizeGentisPlatformModels(
  models: ShowcaseModel[]
): ShowcaseModel[] {
  const applications = new Map<string, Set<string>>()
  for (const model of models) {
    const id = modelFamilyId(model.id)
    if (!id) continue
    const ids = applications.get(id) ?? new Set<string>()
    for (const applicationId of model.applicationIds) ids.add(applicationId)
    applications.set(id, ids)
  }
  return normalizeGentisUsageModels(models).map((model) => ({
    ...model,
    type: 'Gentis model family',
    applicationIds: [...(applications.get(model.id) ?? [])].sort(),
  }))
}

function sumKnownMetrics(values: Array<number | null>): number | null {
  let total = 0
  for (const value of values) {
    if (value === null || !Number.isFinite(value) || value < 0) return null
    total += value
  }
  return Number.isFinite(total) ? total : null
}

export function normalizeGentisLiveModels(
  models: ShowcaseLiveModel[]
): ShowcaseLiveModel[] {
  const families = new Map<string, ShowcaseLiveModel[]>()
  for (const model of models) {
    const id = modelFamilyId(model.id)
    if (!id) continue
    const members = families.get(id) ?? []
    members.push(model)
    families.set(id, members)
  }
  return [...families]
    .map(([id, members]) => {
      const inFlight = sumKnownMetrics(members.map((model) => model.inFlight))
      const generating = sumKnownMetrics(
        members.map((model) => model.generating)
      )
      if (inFlight === null || generating === null) {
        throw new Error('Invalid Gentis model counts')
      }
      const observations = members.filter((model) => model.generating > 0)
      const weightedTTFT = sumKnownMetrics(
        observations.map((model) =>
          model.observedTTFTMs === null
            ? null
            : model.observedTTFTMs * model.generating
        )
      )
      const observedTTFTMs =
        generating > 0 && weightedTTFT !== null
          ? weightedTTFT / generating
          : null
      const ages = members.map((model) => model.maxAgeMs)
      return {
        id,
        inFlight,
        generating,
        prefilling: sumKnownMetrics(members.map((model) => model.prefilling)),
        promptTokens: sumKnownMetrics(
          members.map((model) => model.promptTokens)
        ),
        maxAgeMs:
          sumKnownMetrics(ages) === null
            ? null
            : Math.max(...ages.filter((age): age is number => age !== null)),
        observedTTFTMs,
      }
    })
    .sort((a, b) => b.inFlight - a.inFlight || a.id.localeCompare(b.id))
}

type ApplicationAccumulator = Omit<
  ShowcaseApplication,
  'models' | 'days' | 'activeDays'
> & {
  models: Map<string, ShowcaseApplicationModel>
  days: Map<string, ShowcaseDay>
}

type ModelAccumulator = Omit<ShowcaseModel, 'applicationIds'> & {
  applicationIds: Set<string>
}

export function aggregateUsage(
  snapshot: ShowcaseSnapshot,
  range = 30
): ShowcaseUsage {
  if (!Number.isSafeInteger(range) || range < 1) {
    throw new Error('Invalid showcase date range')
  }
  const cutoff = new Date(`${snapshot.lastDay}T00:00:00Z`)
  if (!Number.isFinite(cutoff.getTime())) {
    throw new Error('Invalid showcase date')
  }
  cutoff.setUTCDate(cutoff.getUTCDate() - range + 1)
  const firstDay = cutoff.toISOString().slice(0, 10)
  const apps = new Map<string, ApplicationAccumulator>()
  const models = new Map<string, ModelAccumulator>()
  const days = new Map<string, ShowcaseDay>()
  let tokens = 0
  let requests = 0
  let unassignedTokens = 0
  let unassignedRequests = 0

  for (const row of snapshot.rows) {
    if (row.day < firstDay || row.day > snapshot.lastDay) continue
    if (
      !Number.isSafeInteger(row.tokens) ||
      row.tokens < 0 ||
      !Number.isSafeInteger(row.requests) ||
      row.requests < 0
    ) {
      throw new Error('Invalid showcase usage')
    }
    tokens += row.tokens
    requests += row.requests
    if (!Number.isSafeInteger(tokens) || !Number.isSafeInteger(requests)) {
      throw new Error('Showcase usage exceeds numeric precision')
    }
    if (row.applicationId === 'unassigned') {
      unassignedTokens += row.tokens
      unassignedRequests += row.requests
    } else {
      const app = apps.get(row.applicationId) ?? {
        id: row.applicationId,
        name: row.name,
        ...describeApplication(row.name),
        tokens: 0,
        requests: 0,
        models: new Map<string, ShowcaseApplicationModel>(),
        days: new Map<string, ShowcaseDay>(),
      }
      app.tokens += row.tokens
      app.requests += row.requests
      const appModel = app.models.get(row.model) ?? {
        id: row.model,
        tokens: 0,
        requests: 0,
      }
      appModel.tokens += row.tokens
      appModel.requests += row.requests
      app.models.set(row.model, appModel)
      const appDay = app.days.get(row.day) ?? {
        day: row.day,
        tokens: 0,
        requests: 0,
      }
      appDay.tokens += row.tokens
      appDay.requests += row.requests
      app.days.set(row.day, appDay)
      apps.set(app.id, app)
    }
    const model = models.get(row.model) ?? {
      id: row.model,
      type: modelType(row.model),
      tokens: 0,
      requests: 0,
      applicationIds: new Set<string>(),
    }
    model.tokens += row.tokens
    model.requests += row.requests
    if (row.applicationId !== 'unassigned') {
      model.applicationIds.add(row.applicationId)
    }
    models.set(model.id, model)
    const day = days.get(row.day) ?? { day: row.day, tokens: 0, requests: 0 }
    day.tokens += row.tokens
    day.requests += row.requests
    days.set(row.day, day)
  }

  const applications: ShowcaseApplication[] = [...apps.values()]
    .map((app) => ({
      ...app,
      models: [...app.models.values()].sort(
        (a, b) => b.tokens - a.tokens || a.id.localeCompare(b.id)
      ),
      days: [...app.days.values()].sort((a, b) => a.day.localeCompare(b.day)),
      activeDays: app.days.size,
    }))
    .sort((a, b) => b.tokens - a.tokens || a.id.localeCompare(b.id))

  const scenes = sceneDefinitions
    .map((scene) => {
      const members = applications.filter((app) => app.scene === scene.id)
      return {
        ...scene,
        tokens: members.reduce((sum, app) => sum + app.tokens, 0),
        requests: members.reduce((sum, app) => sum + app.requests, 0),
        applications: members.length,
      }
    })
    .filter((scene) => scene.applications > 0)

  return {
    tokens,
    requests,
    unassignedTokens,
    unassignedRequests,
    firstDay,
    lastDay: snapshot.lastDay,
    applications,
    scenes,
    models: [...models.values()]
      .map((model) => ({ ...model, applicationIds: [...model.applicationIds] }))
      .sort((a, b) => b.tokens - a.tokens || a.id.localeCompare(b.id)),
    days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
  }
}

export function computeOperatingDays(
  firstDay?: string | null,
  lastDay?: string | null
): number | null {
  if (!firstDay || !lastDay) return null
  const start = Date.parse(`${firstDay}T00:00:00Z`)
  const end = Date.parse(`${lastDay}T00:00:00Z`)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return null
  }
  return Math.floor((end - start) / 86_400_000) + 1
}

export function formatAmount(
  value: number,
  kind = 'tokens'
): { value: string; unit: string } {
  if (!Number.isFinite(value) || value < 0) return { value: '—', unit: '' }
  const scales = [
    { divisor: 1e9, unit: 'B' },
    { divisor: 1e6, unit: 'M' },
    { divisor: 1e3, unit: 'K' },
  ]
  const scale = scales.find((item) => value >= item.divisor)
  const suffix = kind === 'requests' ? 'requests' : ''
  if (scale) {
    const scaled = value / scale.divisor
    return {
      value: scaled.toFixed(scaled < 10 ? 2 : 1),
      unit: suffix ? `${scale.unit} ${suffix}` : scale.unit,
    }
  }
  return {
    value: new Intl.NumberFormat(undefined, {
      maximumFractionDigits: 1,
    }).format(value),
    unit: suffix,
  }
}

export function formatDuration(ms?: number | null): {
  value: string
  unit: string
} {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) {
    return { value: '—', unit: '' }
  }
  if (ms >= 1000) {
    return { value: (ms / 1000).toFixed(ms >= 10000 ? 1 : 2), unit: 's' }
  }
  return { value: String(Math.round(ms)), unit: 'ms' }
}
