'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { listSchedules, pauseSchedule, resumeSchedule, cronToHuman, getScheduleLogs, updateScheduleMessage } from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import { FiSearch, FiPlus, FiUsers, FiCalendar, FiBarChart2, FiSettings, FiMail, FiBriefcase, FiChevronRight, FiCheck, FiX, FiClock, FiAlertCircle, FiStar, FiTrendingUp, FiDollarSign, FiChevronDown, FiChevronUp, FiUser, FiTarget, FiAward, FiMessageSquare, FiExternalLink, FiPlay, FiPause, FiRefreshCw, FiArrowLeft, FiFilter, FiZap, FiActivity, FiEye, FiSend, FiTrash2, FiEdit } from 'react-icons/fi'

// ============================================================================
// CONSTANTS
// ============================================================================

const AGENT_IDS = {
  SOURCING: '699dcdaec546a473136807d6',
  MATCHING: '699dcdbd7790d643a816a4f0',
  EVALUATION: '699dcdcc8ad1298add4e5607',
  SCHEDULER: '699dcded91aff1b6cbdfec72',
  ANALYSIS: '699dcdfd2324bf32f83b5e2c',
  NEGOTIATION: '699dce0e2324bf32f83b5e30',
  PIPELINE: '699dce2491aff1b6cbdfec7c',
} as const

const INITIAL_SCHEDULE_ID = '699dce29399dfadeac391ba1'

const PIPELINE_STAGES = ['source', 'match', 'evaluate', 'schedule', 'interview', 'negotiate', 'offer'] as const
type PipelineStage = typeof PIPELINE_STAGES[number]

const STAGE_LABELS: Record<PipelineStage, string> = {
  source: 'Source',
  match: 'Match',
  evaluate: 'Evaluate',
  schedule: 'Schedule',
  interview: 'Interview',
  negotiate: 'Negotiate',
  offer: 'Offer',
}

const AGENT_INFO = [
  { id: AGENT_IDS.SOURCING, name: 'Candidate Sourcing', stage: 'source' as PipelineStage, desc: 'Scans job boards to find candidates' },
  { id: AGENT_IDS.MATCHING, name: 'Candidate Matching', stage: 'match' as PipelineStage, desc: 'Ranks candidates by fit score' },
  { id: AGENT_IDS.EVALUATION, name: 'Candidate Evaluation', stage: 'evaluate' as PipelineStage, desc: 'Generates assessments and scores' },
  { id: AGENT_IDS.SCHEDULER, name: 'Interview Scheduler', stage: 'schedule' as PipelineStage, desc: 'Manages calendar scheduling' },
  { id: AGENT_IDS.ANALYSIS, name: 'Interview Analysis', stage: 'interview' as PipelineStage, desc: 'Analyzes interview performance' },
  { id: AGENT_IDS.NEGOTIATION, name: 'Compensation Negotiation', stage: 'negotiate' as PipelineStage, desc: 'Market-based offer strategies' },
  { id: AGENT_IDS.PIPELINE, name: 'Pipeline Tracker', stage: 'offer' as PipelineStage, desc: 'Daily digest and pipeline health' },
]

// ============================================================================
// THEME
// ============================================================================

const THEME_VARS: React.CSSProperties & Record<string, string> = {
  '--background': '160 35% 96%',
  '--foreground': '160 35% 8%',
  '--card': '160 30% 99%',
  '--card-foreground': '160 35% 8%',
  '--primary': '160 85% 35%',
  '--primary-foreground': '0 0% 100%',
  '--secondary': '160 30% 93%',
  '--accent': '45 95% 50%',
  '--destructive': '0 84% 60%',
  '--muted': '160 25% 90%',
  '--muted-foreground': '160 25% 40%',
  '--border': '160 28% 88%',
  '--input': '160 25% 85%',
  '--ring': '160 85% 35%',
} as any

const glassStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.75)',
  backdropFilter: 'blur(16px)',
  WebkitBackdropFilter: 'blur(16px)',
  border: '1px solid rgba(255,255,255,0.18)',
  borderRadius: '14px',
}

const glassDarkStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.5)',
  backdropFilter: 'blur(12px)',
  WebkitBackdropFilter: 'blur(12px)',
  border: '1px solid rgba(255,255,255,0.15)',
  borderRadius: '14px',
}

// ============================================================================
// TYPES
// ============================================================================

interface RoleCandidate {
  id: string
  name: string
  current_role?: string
  company?: string
  key_skills?: string[]
  years_experience?: number
  source_platform?: string
  relevance_score?: number
  relevance_reasoning?: string
  contact_info?: string
  concerns?: string
  overall_score?: number
  core_match?: number
  adjacent_potential?: number
  experience_fit?: number
  strengths?: string[]
  gaps?: string[]
  ranking_reasoning?: string
  high_potential_flag?: boolean
  evaluation?: any
  scheduling?: any
  analysis?: any
  negotiation?: any
  stage: PipelineStage
  approved?: boolean
}

interface Role {
  id: string
  title: string
  department: string
  description: string
  requirements: string
  budgetMin: number
  budgetMax: number
  createdAt: string
  candidates: Record<PipelineStage, RoleCandidate[]>
}

type ActiveView = 'dashboard' | 'roleDetail' | 'settings'

// ============================================================================
// HELPERS
// ============================================================================

function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}

function parseAgentResponse(result: any): any {
  if (!result) return {}
  const data = result?.response?.result || parseLLMJson(result?.response) || parseLLMJson(result?.raw_response) || {}
  return data
}

function formatCurrency(val: number | undefined): string {
  if (val === undefined || val === null) return '$0'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val)
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

// ============================================================================
// SAMPLE DATA
// ============================================================================

function getSampleRoles(): Role[] {
  return [
    {
      id: 'sample-1',
      title: 'Senior Frontend Engineer',
      department: 'Engineering',
      description: 'We are looking for an experienced frontend engineer to lead our React-based product development.',
      requirements: 'React, TypeScript, 5+ years experience, System Design',
      budgetMin: 140000,
      budgetMax: 190000,
      createdAt: '2026-02-10',
      candidates: {
        source: [
          { id: 'c1', name: 'Sarah Chen', current_role: 'Sr. Frontend Dev', company: 'Stripe', key_skills: ['React', 'TypeScript', 'GraphQL'], years_experience: 7, source_platform: 'LinkedIn', relevance_score: 92, relevance_reasoning: 'Strong React background with fintech experience', contact_info: 'sarah.chen@email.com', concerns: 'May require relocation', stage: 'source', approved: true },
          { id: 'c2', name: 'Marcus Johnson', current_role: 'Frontend Lead', company: 'Shopify', key_skills: ['React', 'Next.js', 'CSS'], years_experience: 6, source_platform: 'Indeed', relevance_score: 88, relevance_reasoning: 'E-commerce and SaaS experience', contact_info: 'marcus.j@email.com', concerns: 'Currently in notice period', stage: 'source', approved: false },
          { id: 'c3', name: 'Emily Park', current_role: 'UI Engineer', company: 'Netflix', key_skills: ['React', 'Vue', 'Webpack'], years_experience: 5, source_platform: 'LinkedIn', relevance_score: 85, relevance_reasoning: 'Strong UI/UX sensibility with streaming platform scale', contact_info: 'emily.park@email.com', concerns: 'None identified', stage: 'source', approved: true },
        ],
        match: [
          { id: 'c1', name: 'Sarah Chen', overall_score: 94, core_match: 96, adjacent_potential: 88, experience_fit: 92, strengths: ['Deep React expertise', 'System design experience', 'Team leadership'], gaps: ['No Next.js experience'], ranking_reasoning: 'Top candidate with excellent technical depth', high_potential_flag: true, stage: 'match', approved: true },
          { id: 'c3', name: 'Emily Park', overall_score: 87, core_match: 85, adjacent_potential: 90, experience_fit: 82, strengths: ['Multi-framework experience', 'Performance optimization'], gaps: ['Less management experience'], ranking_reasoning: 'Strong individual contributor with growth potential', high_potential_flag: false, stage: 'match', approved: false },
        ],
        evaluate: [],
        schedule: [],
        interview: [],
        negotiate: [],
        offer: [],
      },
    },
    {
      id: 'sample-2',
      title: 'Product Manager',
      department: 'Product',
      description: 'Looking for a product manager to drive our B2B SaaS platform roadmap.',
      requirements: 'B2B SaaS, 3+ years PM experience, data-driven decision making',
      budgetMin: 130000,
      budgetMax: 170000,
      createdAt: '2026-02-15',
      candidates: {
        source: [
          { id: 'c4', name: 'Alex Rivera', current_role: 'Product Manager', company: 'HubSpot', key_skills: ['B2B SaaS', 'Analytics', 'Roadmapping'], years_experience: 4, source_platform: 'LinkedIn', relevance_score: 90, stage: 'source', approved: false },
        ],
        match: [],
        evaluate: [],
        schedule: [],
        interview: [],
        negotiate: [],
        offer: [],
      },
    },
    {
      id: 'sample-3',
      title: 'Data Scientist',
      department: 'Data',
      description: 'Seeking a data scientist to build ML models for customer analytics.',
      requirements: 'Python, ML/AI, SQL, 4+ years experience',
      budgetMin: 150000,
      budgetMax: 200000,
      createdAt: '2026-02-20',
      candidates: {
        source: [],
        match: [],
        evaluate: [],
        schedule: [],
        interview: [],
        negotiate: [],
        offer: [],
      },
    },
  ]
}

// ============================================================================
// ERROR BOUNDARY
// ============================================================================

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error: string }> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center" style={{ background: 'linear-gradient(135deg, hsl(160,40%,94%) 0%, hsl(180,35%,93%) 30%, hsl(160,35%,95%) 60%, hsl(140,40%,94%) 100%)' }}>
          <div className="text-center p-8 max-w-md" style={glassStyle}>
            <h2 className="text-xl font-semibold mb-2" style={{ color: 'hsl(160,35%,8%)' }}>Something went wrong</h2>
            <p className="text-sm mb-4" style={{ color: 'hsl(160,25%,40%)' }}>{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 rounded-lg text-sm text-white font-medium" style={{ background: 'hsl(160,85%,35%)' }}>
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

function GlassCard({ children, className, onClick, style }: { children: React.ReactNode; className?: string; onClick?: () => void; style?: React.CSSProperties }) {
  return (
    <div className={className || ''} onClick={onClick} style={{ ...glassStyle, ...(style || {}), cursor: onClick ? 'pointer' : 'default' }}>
      {children}
    </div>
  )
}

function ScoreBadge({ score, size }: { score: number | undefined; size?: 'sm' | 'md' | 'lg' }) {
  const s = score ?? 0
  const bg = s >= 80 ? 'hsl(160,85%,35%)' : s >= 60 ? 'hsl(45,95%,50%)' : 'hsl(0,84%,60%)'
  const textColor = s >= 60 && s < 80 ? 'hsl(160,35%,8%)' : 'white'
  const sz = size === 'lg' ? 'text-lg px-3 py-1' : size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-2.5 py-0.5'
  return <span className={`${sz} rounded-full font-semibold inline-block`} style={{ background: bg, color: textColor }}>{s}%</span>
}

function StatusBadge({ status }: { status: string }) {
  const lower = (status || '').toLowerCase()
  const isActive = lower.includes('active') || lower.includes('open') || lower.includes('success')
  const isPaused = lower.includes('paused') || lower.includes('hold') || lower.includes('closed')
  const bg = isActive ? 'hsl(160,85%,92%)' : isPaused ? 'hsl(0,84%,95%)' : 'hsl(45,95%,90%)'
  const color = isActive ? 'hsl(160,85%,25%)' : isPaused ? 'hsl(0,84%,40%)' : 'hsl(45,95%,30%)'
  return <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: bg, color }}>{status}</span>
}

function ProgressBar({ value, max, color, label }: { value: number; max?: number; color?: string; label?: string }) {
  const pct = Math.min(100, Math.max(0, (value / (max || 100)) * 100))
  return (
    <div className="w-full">
      {label && <div className="flex justify-between mb-1"><span className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>{label}</span><span className="text-xs font-medium" style={{ color: 'hsl(160,35%,8%)' }}>{value}/{max || 100}</span></div>}
      <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'hsl(160,25%,90%)' }}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color || 'hsl(160,85%,35%)' }} />
      </div>
    </div>
  )
}

function LoadingSpinner({ text }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3">
      <div className="w-8 h-8 border-3 rounded-full animate-spin" style={{ borderColor: 'hsl(160,25%,90%)', borderTopColor: 'hsl(160,85%,35%)', borderWidth: '3px' }} />
      <span className="text-sm font-medium" style={{ color: 'hsl(160,25%,40%)' }}>{text || 'Agent is processing...'}</span>
    </div>
  )
}

function EmptyState({ icon, title, desc, action }: { icon: React.ReactNode; title: string; desc: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-center px-4">
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-2" style={{ background: 'hsl(160,30%,93%)' }}>{icon}</div>
      <h3 className="font-semibold text-base" style={{ color: 'hsl(160,35%,8%)' }}>{title}</h3>
      <p className="text-sm max-w-sm" style={{ color: 'hsl(160,25%,40%)' }}>{desc}</p>
      {action}
    </div>
  )
}

function MiniPipeline({ candidates }: { candidates: Record<PipelineStage, RoleCandidate[]> }) {
  return (
    <div className="flex items-center gap-1 mt-2">
      {PIPELINE_STAGES.map((stage) => {
        const count = Array.isArray(candidates?.[stage]) ? candidates[stage].length : 0
        const hasItems = count > 0
        return (
          <div key={stage} className="flex-1 flex flex-col items-center">
            <div className="w-full h-1.5 rounded-full" style={{ background: hasItems ? 'hsl(160,85%,35%)' : 'hsl(160,25%,90%)' }} />
            <span className="text-[10px] mt-0.5" style={{ color: hasItems ? 'hsl(160,85%,25%)' : 'hsl(160,25%,60%)' }}>{count}</span>
          </div>
        )
      })}
    </div>
  )
}

function AgentStatusPanel({ agents, activeAgentId }: { agents: typeof AGENT_INFO; activeAgentId: string | null }) {
  return (
    <GlassCard className="p-4">
      <h3 className="font-semibold text-sm mb-3 flex items-center gap-2" style={{ color: 'hsl(160,35%,8%)' }}>
        <FiZap size={14} style={{ color: 'hsl(160,85%,35%)' }} /> AI Agents
      </h3>
      <div className="space-y-2">
        {agents.map((agent) => (
          <div key={agent.id} className="flex items-center gap-2 py-1.5 px-2 rounded-lg transition-all duration-200" style={{ background: activeAgentId === agent.id ? 'hsl(160,85%,92%)' : 'transparent' }}>
            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: activeAgentId === agent.id ? 'hsl(160,85%,35%)' : 'hsl(160,25%,80%)' }}>
              {activeAgentId === agent.id && <div className="w-2 h-2 rounded-full animate-ping" style={{ background: 'hsl(160,85%,35%)' }} />}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium truncate" style={{ color: 'hsl(160,35%,8%)' }}>{agent.name}</div>
              <div className="text-[10px] truncate" style={{ color: 'hsl(160,25%,50%)' }}>{agent.desc}</div>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  )
}

// ============================================================================
// MODAL
// ============================================================================

function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div className={`${wide ? 'max-w-3xl' : 'max-w-lg'} w-full mx-4 max-h-[85vh] flex flex-col`} style={{ ...glassStyle, background: 'hsl(160,30%,99%)' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: 'hsl(160,28%,88%)' }}>
          <h2 className="font-semibold text-lg" style={{ color: 'hsl(160,35%,8%)' }}>{title}</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:opacity-70 transition-opacity"><FiX size={18} style={{ color: 'hsl(160,25%,40%)' }} /></button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  )
}

// ============================================================================
// CANDIDATE DETAIL PANEL
// ============================================================================

function CandidateDetailPanel({ candidate, onClose, role }: { candidate: RoleCandidate | null; onClose: () => void; role: Role | null }) {
  if (!candidate) return null

  const scores = candidate?.analysis?.competency_scores
  const competencies = scores ? [
    { label: 'Technical Skills', value: scores.technical_skills ?? 0 },
    { label: 'Problem Solving', value: scores.problem_solving ?? 0 },
    { label: 'Communication', value: scores.communication ?? 0 },
    { label: 'Culture Fit', value: scores.culture_fit ?? 0 },
    { label: 'Leadership', value: scores.leadership_potential ?? 0 },
    { label: 'Domain Knowledge', value: scores.domain_knowledge ?? 0 },
  ] : []

  return (
    <div className="h-full overflow-y-auto p-5 space-y-5">
      <div className="flex items-center justify-between">
        <button onClick={onClose} className="p-1.5 rounded-lg hover:opacity-70 transition-opacity" style={{ background: 'hsl(160,30%,93%)' }}><FiX size={16} /></button>
      </div>

      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-bold text-white" style={{ background: 'linear-gradient(135deg, hsl(160,85%,35%), hsl(160,85%,45%))' }}>
          {(candidate.name || '?')[0]}
        </div>
        <div>
          <h3 className="font-semibold text-lg" style={{ color: 'hsl(160,35%,8%)' }}>{candidate.name}</h3>
          <p className="text-sm" style={{ color: 'hsl(160,25%,40%)' }}>{candidate.current_role ?? ''} {candidate.company ? `at ${candidate.company}` : ''}</p>
        </div>
      </div>

      {candidate.contact_info && (
        <div className="flex items-center gap-2 text-sm" style={{ color: 'hsl(160,25%,40%)' }}><FiMail size={14} /> {candidate.contact_info}</div>
      )}

      {(candidate.relevance_score !== undefined || candidate.overall_score !== undefined) && (
        <div className="flex gap-3">
          {candidate.relevance_score !== undefined && (
            <div className="flex-1 p-3 rounded-xl" style={{ background: 'hsl(160,30%,93%)' }}>
              <div className="text-xs mb-1" style={{ color: 'hsl(160,25%,40%)' }}>Relevance</div>
              <ScoreBadge score={candidate.relevance_score} size="md" />
            </div>
          )}
          {candidate.overall_score !== undefined && (
            <div className="flex-1 p-3 rounded-xl" style={{ background: 'hsl(160,30%,93%)' }}>
              <div className="text-xs mb-1" style={{ color: 'hsl(160,25%,40%)' }}>Match Score</div>
              <ScoreBadge score={candidate.overall_score} size="md" />
            </div>
          )}
        </div>
      )}

      {Array.isArray(candidate.key_skills) && candidate.key_skills.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: 'hsl(160,25%,40%)' }}>Skills</h4>
          <div className="flex flex-wrap gap-1.5">
            {candidate.key_skills.map((sk, i) => (
              <span key={i} className="text-xs px-2 py-1 rounded-lg" style={{ background: 'hsl(160,85%,92%)', color: 'hsl(160,85%,25%)' }}>{sk}</span>
            ))}
          </div>
        </div>
      )}

      {candidate.years_experience !== undefined && (
        <div className="text-sm" style={{ color: 'hsl(160,25%,40%)' }}><strong style={{ color: 'hsl(160,35%,8%)' }}>{candidate.years_experience}</strong> years experience {candidate.source_platform ? `| Found on ${candidate.source_platform}` : ''}</div>
      )}

      {candidate.relevance_reasoning && (
        <div><h4 className="text-xs font-semibold mb-1 uppercase tracking-wide" style={{ color: 'hsl(160,25%,40%)' }}>Relevance</h4>{renderMarkdown(candidate.relevance_reasoning)}</div>
      )}

      {candidate.ranking_reasoning && (
        <div><h4 className="text-xs font-semibold mb-1 uppercase tracking-wide" style={{ color: 'hsl(160,25%,40%)' }}>Ranking Reasoning</h4>{renderMarkdown(candidate.ranking_reasoning)}</div>
      )}

      {candidate.concerns && (
        <div className="p-3 rounded-xl" style={{ background: 'hsl(0,84%,97%)' }}>
          <div className="flex items-center gap-1.5 mb-1"><FiAlertCircle size={13} style={{ color: 'hsl(0,84%,50%)' }} /><span className="text-xs font-semibold" style={{ color: 'hsl(0,84%,40%)' }}>Concerns</span></div>
          <p className="text-sm" style={{ color: 'hsl(0,84%,35%)' }}>{candidate.concerns}</p>
        </div>
      )}

      {Array.isArray(candidate.strengths) && candidate.strengths.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: 'hsl(160,25%,40%)' }}>Strengths</h4>
          <div className="space-y-1">
            {candidate.strengths.map((s, i) => (
              <div key={i} className="flex items-start gap-2 text-sm"><FiCheck size={14} className="mt-0.5 flex-shrink-0" style={{ color: 'hsl(160,85%,35%)' }} /><span>{s}</span></div>
            ))}
          </div>
        </div>
      )}

      {Array.isArray(candidate.gaps) && candidate.gaps.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: 'hsl(160,25%,40%)' }}>Gaps</h4>
          <div className="space-y-1">
            {candidate.gaps.map((g, i) => (
              <div key={i} className="flex items-start gap-2 text-sm"><FiX size={14} className="mt-0.5 flex-shrink-0" style={{ color: 'hsl(0,84%,60%)' }} /><span>{g}</span></div>
            ))}
          </div>
        </div>
      )}

      {candidate.high_potential_flag && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: 'hsl(45,95%,90%)' }}>
          <FiStar size={14} style={{ color: 'hsl(45,95%,40%)' }} />
          <span className="text-sm font-medium" style={{ color: 'hsl(45,95%,30%)' }}>High Potential Candidate</span>
        </div>
      )}

      {candidate.evaluation && (
        <div className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'hsl(160,25%,40%)' }}>Evaluation Results</h4>
          {candidate.evaluation.overall_suitability_score !== undefined && (
            <div className="p-3 rounded-xl" style={{ background: 'hsl(160,30%,93%)' }}>
              <span className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>Overall Suitability</span>
              <div className="mt-1"><ScoreBadge score={candidate.evaluation.overall_suitability_score} size="lg" /></div>
            </div>
          )}
          {candidate.evaluation.recommendation && <div>{renderMarkdown(candidate.evaluation.recommendation)}</div>}
          {Array.isArray(candidate.evaluation.top_strengths) && candidate.evaluation.top_strengths.length > 0 && (
            <div className="space-y-1">{candidate.evaluation.top_strengths.map((s: string, i: number) => <div key={i} className="flex items-start gap-2 text-sm"><FiCheck size={14} className="mt-0.5 flex-shrink-0" style={{ color: 'hsl(160,85%,35%)' }} />{s}</div>)}</div>
          )}
        </div>
      )}

      {competencies.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'hsl(160,25%,40%)' }}>Competency Scores</h4>
          {competencies.map((c, i) => (
            <ProgressBar key={i} value={c.value} max={100} label={c.label} color={c.value >= 80 ? 'hsl(160,85%,35%)' : c.value >= 60 ? 'hsl(45,95%,50%)' : 'hsl(0,84%,60%)'} />
          ))}
          {candidate.analysis?.overall_score !== undefined && (
            <div className="p-3 rounded-xl mt-2" style={{ background: 'hsl(160,30%,93%)' }}>
              <span className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>Overall Interview Score</span>
              <div className="mt-1"><ScoreBadge score={candidate.analysis.overall_score} size="lg" /></div>
            </div>
          )}
          {candidate.analysis?.recommendation && <div>{renderMarkdown(candidate.analysis.recommendation)}</div>}
          {candidate.analysis?.summary && <div>{renderMarkdown(candidate.analysis.summary)}</div>}
        </div>
      )}

      {candidate.negotiation && (
        <div className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'hsl(160,25%,40%)' }}>Compensation</h4>
          {candidate.negotiation.offer_recommendation && (
            <div className="p-3 rounded-xl space-y-2" style={{ background: 'hsl(160,30%,93%)' }}>
              <div className="flex justify-between"><span className="text-sm" style={{ color: 'hsl(160,25%,40%)' }}>Base Salary</span><span className="text-sm font-semibold">{formatCurrency(candidate.negotiation.offer_recommendation.base_salary)}</span></div>
              {candidate.negotiation.offer_recommendation.signing_bonus > 0 && <div className="flex justify-between"><span className="text-sm" style={{ color: 'hsl(160,25%,40%)' }}>Signing Bonus</span><span className="text-sm font-semibold">{formatCurrency(candidate.negotiation.offer_recommendation.signing_bonus)}</span></div>}
              {candidate.negotiation.offer_recommendation.equity_value && <div className="flex justify-between"><span className="text-sm" style={{ color: 'hsl(160,25%,40%)' }}>Equity</span><span className="text-sm font-semibold">{candidate.negotiation.offer_recommendation.equity_value}</span></div>}
              <div className="flex justify-between border-t pt-2" style={{ borderColor: 'hsl(160,28%,88%)' }}><span className="text-sm font-medium">Total Comp</span><span className="text-sm font-bold" style={{ color: 'hsl(160,85%,35%)' }}>{formatCurrency(candidate.negotiation.offer_recommendation.total_compensation)}</span></div>
            </div>
          )}
          {candidate.negotiation.negotiation_summary && <div>{renderMarkdown(candidate.negotiation.negotiation_summary)}</div>}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

export default function Page() {
  // State
  const [activeView, setActiveView] = useState<ActiveView>('dashboard')
  const [roles, setRoles] = useState<Role[]>([])
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null)
  const [pipelineStage, setPipelineStage] = useState<PipelineStage>('source')
  const [selectedCandidate, setSelectedCandidate] = useState<RoleCandidate | null>(null)
  const [showNewRoleModal, setShowNewRoleModal] = useState(false)
  const [showSampleData, setShowSampleData] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [agentLoading, setAgentLoading] = useState<Record<string, boolean>>({})
  const [agentErrors, setAgentErrors] = useState<Record<string, string>>({})

  // New Role Form
  const [newRole, setNewRole] = useState({ title: '', department: '', description: '', requirements: '', budgetMin: '', budgetMax: '' })

  // Schedule state
  const [scheduleId, setScheduleId] = useState(INITIAL_SCHEDULE_ID)
  const [scheduleData, setScheduleData] = useState<Schedule | null>(null)
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])
  const [recipientEmail, setRecipientEmail] = useState('')
  const [emailSaved, setEmailSaved] = useState(false)
  const [emailSaving, setEmailSaving] = useState(false)

  // Interview Scheduler form
  const [scheduleForm, setScheduleForm] = useState({ interviewerEmails: '', candidateEmail: '', startDate: '', endDate: '', duration: '60' })

  // Compensation form
  const [compForm, setCompForm] = useState({ budgetMin: '', budgetMax: '', candidateExpectation: '', location: '' })

  // Pipeline tracker form
  const [pipelineEmail, setPipelineEmail] = useState('')

  // Pipeline report data
  const [pipelineReport, setPipelineReport] = useState<any>(null)

  const selectedRole = roles.find(r => r.id === selectedRoleId) || null

  // Load sample data toggle
  useEffect(() => {
    if (showSampleData) {
      setRoles(getSampleRoles())
    } else {
      setRoles([])
      setSelectedRoleId(null)
      setSelectedCandidate(null)
    }
  }, [showSampleData])

  // Load schedule data
  const loadSchedules = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const result = await listSchedules()
      if (result.success && Array.isArray(result.schedules)) {
        const found = result.schedules.find(s => s.id === scheduleId)
        if (found) {
          setScheduleData(found)
        } else if (result.schedules.length > 0) {
          const pipelineSchedule = result.schedules.find(s => s.agent_id === AGENT_IDS.PIPELINE)
          if (pipelineSchedule) {
            setScheduleData(pipelineSchedule)
            setScheduleId(pipelineSchedule.id)
          }
        }
      }
    } catch (e) { /* ignore */ }
    setScheduleLoading(false)
  }, [scheduleId])

  const loadLogs = useCallback(async () => {
    if (!scheduleId) return
    try {
      const result = await getScheduleLogs(scheduleId, { limit: 10 })
      if (result.success && Array.isArray(result.executions)) {
        setScheduleLogs(result.executions)
      }
    } catch (e) { /* ignore */ }
  }, [scheduleId])

  useEffect(() => {
    if (activeView === 'settings') {
      loadSchedules()
      loadLogs()
    }
  }, [activeView, loadSchedules, loadLogs])

  // Handler: Save recipient email
  const handleSaveRecipientEmail = async () => {
    if (!recipientEmail.trim() || !scheduleId) return
    setEmailSaving(true)
    try {
      const msg = `Compile and send the daily pipeline health summary across all open roles. Send the digest email to: ${recipientEmail.trim()}`
      const result = await updateScheduleMessage(scheduleId, msg)
      if (result.success && result.newScheduleId) {
        setScheduleId(result.newScheduleId)
        setEmailSaved(true)
        await loadSchedules()
      }
    } catch (e) { /* ignore */ }
    setEmailSaving(false)
  }

  // Handler: Toggle schedule
  const handleToggleSchedule = async () => {
    if (!scheduleId || !emailSaved) return
    setScheduleLoading(true)
    try {
      if (scheduleData?.is_active) {
        await pauseSchedule(scheduleId)
      } else {
        await resumeSchedule(scheduleId)
      }
      await loadSchedules()
    } catch (e) { /* ignore */ }
    setScheduleLoading(false)
  }

  // Create role
  const handleCreateRole = () => {
    if (!newRole.title.trim()) return
    const role: Role = {
      id: generateId(),
      title: newRole.title,
      department: newRole.department || 'General',
      description: newRole.description,
      requirements: newRole.requirements,
      budgetMin: parseInt(newRole.budgetMin) || 0,
      budgetMax: parseInt(newRole.budgetMax) || 0,
      createdAt: new Date().toISOString().split('T')[0],
      candidates: { source: [], match: [], evaluate: [], schedule: [], interview: [], negotiate: [], offer: [] },
    }
    setRoles(prev => [...prev, role])
    setNewRole({ title: '', department: '', description: '', requirements: '', budgetMin: '', budgetMax: '' })
    setShowNewRoleModal(false)
    setSelectedRoleId(role.id)
    setActiveView('roleDetail')
  }

  // Open role detail
  const handleOpenRole = (roleId: string) => {
    setSelectedRoleId(roleId)
    setPipelineStage('source')
    setSelectedCandidate(null)
    setActiveView('roleDetail')
  }

  // Generic agent call
  const callAgent = async (agentId: string, message: string, stageKey?: string): Promise<any> => {
    const key = stageKey || agentId
    setActiveAgentId(agentId)
    setAgentLoading(prev => ({ ...prev, [key]: true }))
    setAgentErrors(prev => ({ ...prev, [key]: '' }))
    try {
      const result = await callAIAgent(message, agentId)
      if (result.success) {
        const data = parseAgentResponse(result)
        setAgentLoading(prev => ({ ...prev, [key]: false }))
        setActiveAgentId(null)
        return data
      } else {
        setAgentErrors(prev => ({ ...prev, [key]: result.error || 'Agent call failed' }))
        setAgentLoading(prev => ({ ...prev, [key]: false }))
        setActiveAgentId(null)
        return null
      }
    } catch (e: any) {
      setAgentErrors(prev => ({ ...prev, [key]: e?.message || 'Network error' }))
      setAgentLoading(prev => ({ ...prev, [key]: false }))
      setActiveAgentId(null)
      return null
    }
  }

  // Source candidates
  const handleSourceCandidates = async () => {
    if (!selectedRole) return
    const msg = `Find candidates for the following role:\nTitle: ${selectedRole.title}\nDepartment: ${selectedRole.department}\nDescription: ${selectedRole.description}\nRequirements: ${selectedRole.requirements}\nBudget: ${formatCurrency(selectedRole.budgetMin)} - ${formatCurrency(selectedRole.budgetMax)}`
    const data = await callAgent(AGENT_IDS.SOURCING, msg, 'source')
    if (data) {
      const candidates: RoleCandidate[] = Array.isArray(data.candidates) ? data.candidates.map((c: any) => ({ ...c, id: generateId(), stage: 'source' as PipelineStage, approved: false })) : []
      setRoles(prev => prev.map(r => r.id === selectedRole.id ? { ...r, candidates: { ...r.candidates, source: [...r.candidates.source, ...candidates] } } : r))
    }
  }

  // Match candidates
  const handleMatchCandidates = async () => {
    if (!selectedRole) return
    const approved = selectedRole.candidates.source.filter(c => c.approved)
    if (approved.length === 0) return
    const candidateInfo = approved.map(c => `${c.name} - ${c.current_role || ''} at ${c.company || ''}, Skills: ${Array.isArray(c.key_skills) ? c.key_skills.join(', ') : ''}, ${c.years_experience || 0} years exp`).join('\n')
    const msg = `Match and rank the following candidates for the role "${selectedRole.title}":\n\nRole Requirements: ${selectedRole.requirements}\n\nCandidates:\n${candidateInfo}`
    const data = await callAgent(AGENT_IDS.MATCHING, msg, 'match')
    if (data) {
      const ranked: RoleCandidate[] = Array.isArray(data.ranked_candidates) ? data.ranked_candidates.map((c: any) => ({ ...c, id: generateId(), stage: 'match' as PipelineStage, approved: false })) : []
      setRoles(prev => prev.map(r => r.id === selectedRole.id ? { ...r, candidates: { ...r.candidates, match: [...r.candidates.match, ...ranked] } } : r))
    }
  }

  // Evaluate candidate
  const handleEvaluateCandidate = async (candidate: RoleCandidate) => {
    if (!selectedRole) return
    const msg = `Generate assessment questions and evaluate the candidate "${candidate.name}" for the role "${selectedRole.title}".\nCandidate background: ${candidate.current_role || ''} at ${candidate.company || ''}, Skills: ${Array.isArray(candidate.key_skills) ? candidate.key_skills.join(', ') : Array.isArray(candidate.strengths) ? candidate.strengths.join(', ') : ''}`
    const data = await callAgent(AGENT_IDS.EVALUATION, msg, 'evaluate')
    if (data) {
      const evaluated: RoleCandidate = { ...candidate, id: generateId(), stage: 'evaluate' as PipelineStage, evaluation: data, approved: false }
      setRoles(prev => prev.map(r => r.id === selectedRole.id ? { ...r, candidates: { ...r.candidates, evaluate: [...r.candidates.evaluate, evaluated] } } : r))
    }
  }

  // Schedule interview
  const handleScheduleInterview = async (candidate: RoleCandidate) => {
    if (!selectedRole || !scheduleForm.interviewerEmails || !scheduleForm.candidateEmail) return
    const msg = `Schedule an interview for candidate "${candidate.name}" for the role "${selectedRole.title}".\nInterviewer email(s): ${scheduleForm.interviewerEmails}\nCandidate email: ${scheduleForm.candidateEmail}\nPreferred date range: ${scheduleForm.startDate} to ${scheduleForm.endDate}\nInterview duration: ${scheduleForm.duration} minutes\nPlease check calendar availability, propose time slots, and create a calendar event.`
    const data = await callAgent(AGENT_IDS.SCHEDULER, msg, 'schedule')
    if (data) {
      const scheduled: RoleCandidate = { ...candidate, id: generateId(), stage: 'schedule' as PipelineStage, scheduling: data, approved: false }
      setRoles(prev => prev.map(r => r.id === selectedRole.id ? { ...r, candidates: { ...r.candidates, schedule: [...r.candidates.schedule, scheduled] } } : r))
    }
  }

  // Analyze interview
  const handleAnalyzeInterview = async (candidate: RoleCandidate, notes: string) => {
    if (!selectedRole) return
    const msg = `Analyze the interview for candidate "${candidate.name}" for the role "${selectedRole.title}".\nInterview notes/transcript:\n${notes}`
    const data = await callAgent(AGENT_IDS.ANALYSIS, msg, 'interview')
    if (data) {
      const analyzed: RoleCandidate = { ...candidate, id: generateId(), stage: 'interview' as PipelineStage, analysis: data, approved: false }
      setRoles(prev => prev.map(r => r.id === selectedRole.id ? { ...r, candidates: { ...r.candidates, interview: [...r.candidates.interview, analyzed] } } : r))
    }
  }

  // Negotiate compensation
  const handleNegotiate = async (candidate: RoleCandidate) => {
    if (!selectedRole) return
    const msg = `Generate a compensation offer and negotiation strategy for candidate "${candidate.name}" for the role "${selectedRole.title}".\nBudget range: ${compForm.budgetMin || selectedRole.budgetMin} - ${compForm.budgetMax || selectedRole.budgetMax}\nCandidate salary expectation: ${compForm.candidateExpectation || 'Not specified'}\nLocation: ${compForm.location || 'Remote'}\nCandidate background: ${candidate.current_role || ''} at ${candidate.company || ''}`
    const data = await callAgent(AGENT_IDS.NEGOTIATION, msg, 'negotiate')
    if (data) {
      const negotiated: RoleCandidate = { ...candidate, id: generateId(), stage: 'negotiate' as PipelineStage, negotiation: data, approved: false }
      setRoles(prev => prev.map(r => r.id === selectedRole.id ? { ...r, candidates: { ...r.candidates, negotiate: [...r.candidates.negotiate, negotiated] } } : r))
    }
  }

  // Move to offer
  const handleMoveToOffer = (candidate: RoleCandidate) => {
    if (!selectedRole) return
    const offered: RoleCandidate = { ...candidate, id: generateId(), stage: 'offer' as PipelineStage, approved: false }
    setRoles(prev => prev.map(r => r.id === selectedRole.id ? { ...r, candidates: { ...r.candidates, offer: [...r.candidates.offer, offered] } } : r))
  }

  // Run pipeline report
  const handlePipelineReport = async () => {
    const rolesSummary = roles.map(r => {
      const counts = PIPELINE_STAGES.map(s => `${STAGE_LABELS[s]}: ${Array.isArray(r.candidates[s]) ? r.candidates[s].length : 0}`).join(', ')
      return `${r.title} (${r.department}) - ${counts}`
    }).join('\n')
    const emailPart = pipelineEmail ? `\nSend the digest email to: ${pipelineEmail}` : ''
    const msg = `Compile a pipeline health summary for the following open roles:\n${rolesSummary || 'No roles currently open.'}${emailPart}`
    const data = await callAgent(AGENT_IDS.PIPELINE, msg, 'pipeline')
    if (data) {
      setPipelineReport(data)
    }
  }

  // Toggle approve
  const toggleApprove = (stage: PipelineStage, candidateId: string) => {
    if (!selectedRole) return
    setRoles(prev => prev.map(r => r.id === selectedRole.id ? {
      ...r,
      candidates: { ...r.candidates, [stage]: r.candidates[stage].map(c => c.id === candidateId ? { ...c, approved: !c.approved } : c) }
    } : r))
  }

  // Interview notes state
  const [interviewNotes, setInterviewNotes] = useState('')
  const [showScheduleForm, setShowScheduleForm] = useState<string | null>(null)

  // Filtered roles
  const filteredRoles = roles.filter(r => {
    if (!searchQuery) return true
    const q = searchQuery.toLowerCase()
    return r.title.toLowerCase().includes(q) || r.department.toLowerCase().includes(q)
  })

  // Dashboard metrics
  const totalCandidates = roles.reduce((acc, r) => acc + PIPELINE_STAGES.reduce((a, s) => a + (Array.isArray(r.candidates[s]) ? r.candidates[s].length : 0), 0), 0)
  const totalInterviews = roles.reduce((acc, r) => acc + (Array.isArray(r.candidates.schedule) ? r.candidates.schedule.length : 0) + (Array.isArray(r.candidates.interview) ? r.candidates.interview.length : 0), 0)

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <ErrorBoundary>
      <div style={{ ...THEME_VARS, background: 'linear-gradient(135deg, hsl(160,40%,94%) 0%, hsl(180,35%,93%) 30%, hsl(160,35%,95%) 60%, hsl(140,40%,94%) 100%)' }} className="min-h-screen font-sans flex">
        {/* SIDEBAR */}
        <div className={`${sidebarCollapsed ? 'w-16' : 'w-60'} flex-shrink-0 h-screen sticky top-0 flex flex-col transition-all duration-300`} style={{ ...glassStyle, borderRadius: '0 14px 14px 0', borderLeft: 'none' }}>
          {/* Logo */}
          <div className="p-4 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg, hsl(160,85%,35%), hsl(160,85%,45%))' }}>
              <FiBriefcase size={18} color="white" />
            </div>
            {!sidebarCollapsed && <span className="font-semibold text-base tracking-tight" style={{ color: 'hsl(160,35%,8%)', letterSpacing: '-0.01em' }}>RecruitFlow AI</span>}
          </div>

          {/* Nav */}
          <nav className="flex-1 px-2 py-3 space-y-1">
            {[
              { view: 'dashboard' as ActiveView, icon: <FiBarChart2 size={18} />, label: 'Dashboard' },
              { view: 'settings' as ActiveView, icon: <FiSettings size={18} />, label: 'Settings' },
            ].map(item => (
              <button key={item.view} onClick={() => { setActiveView(item.view); setSelectedCandidate(null) }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200`}
                style={{ background: activeView === item.view ? 'hsl(160,85%,92%)' : 'transparent', color: activeView === item.view ? 'hsl(160,85%,25%)' : 'hsl(160,25%,40%)' }}>
                {item.icon}
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            ))}

            {!sidebarCollapsed && (
              <div className="pt-4 px-1">
                <div className="text-[10px] uppercase tracking-wider font-semibold mb-2" style={{ color: 'hsl(160,25%,55%)' }}>Open Roles</div>
                <div className="space-y-0.5 max-h-60 overflow-y-auto">
                  {roles.map(r => (
                    <button key={r.id} onClick={() => handleOpenRole(r.id)}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-left transition-all duration-200"
                      style={{ background: selectedRoleId === r.id && activeView === 'roleDetail' ? 'hsl(160,85%,92%)' : 'transparent', color: 'hsl(160,35%,8%)' }}>
                      <FiUsers size={14} className="flex-shrink-0" style={{ color: 'hsl(160,85%,35%)' }} />
                      <span className="truncate">{r.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </nav>

          {/* Collapse toggle */}
          <button onClick={() => setSidebarCollapsed(!sidebarCollapsed)} className="p-3 flex justify-center" style={{ color: 'hsl(160,25%,50%)' }}>
            {sidebarCollapsed ? <FiChevronRight size={16} /> : <FiChevronDown size={16} />}
          </button>
        </div>

        {/* MAIN CONTENT */}
        <div className="flex-1 flex flex-col min-h-screen">
          {/* HEADER */}
          <header className="sticky top-0 z-30 px-6 py-3 flex items-center justify-between" style={{ ...glassDarkStyle, borderRadius: 0, borderTop: 'none', borderLeft: 'none', borderRight: 'none' }}>
            <div className="flex items-center gap-4">
              {activeView === 'roleDetail' && (
                <button onClick={() => { setActiveView('dashboard'); setSelectedCandidate(null) }} className="p-1.5 rounded-lg hover:opacity-70 transition-opacity" style={{ color: 'hsl(160,25%,40%)' }}><FiArrowLeft size={18} /></button>
              )}
              <h1 className="text-lg font-semibold" style={{ color: 'hsl(160,35%,8%)', letterSpacing: '-0.01em' }}>
                {activeView === 'dashboard' ? 'Dashboard' : activeView === 'settings' ? 'Settings & Schedule' : selectedRole?.title || 'Role Details'}
              </h1>
            </div>
            <div className="flex items-center gap-4">
              {/* Sample data toggle */}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <span className="text-xs font-medium" style={{ color: 'hsl(160,25%,40%)' }}>Sample Data</span>
                <div className="relative w-10 h-5 rounded-full transition-colors duration-200" style={{ background: showSampleData ? 'hsl(160,85%,35%)' : 'hsl(160,25%,80%)' }} onClick={() => setShowSampleData(!showSampleData)}>
                  <div className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200" style={{ transform: showSampleData ? 'translateX(20px)' : 'translateX(0)' }} />
                </div>
              </label>
              <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'hsl(160,30%,93%)' }}>
                <FiUser size={16} style={{ color: 'hsl(160,25%,40%)' }} />
              </div>
            </div>
          </header>

          {/* CONTENT AREA */}
          <div className="flex-1 flex">
            <div className={`flex-1 p-6 overflow-y-auto ${selectedCandidate ? 'max-w-[75%]' : ''}`}>
              {/* ============ DASHBOARD ============ */}
              {activeView === 'dashboard' && (
                <div className="space-y-6">
                  {/* Metrics */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'Open Roles', value: roles.length, icon: <FiBriefcase size={18} />, color: 'hsl(160,85%,35%)' },
                      { label: 'Total Candidates', value: totalCandidates, icon: <FiUsers size={18} />, color: 'hsl(200,70%,50%)' },
                      { label: 'Avg Time to Fill', value: roles.length > 0 ? '18d' : '--', icon: <FiClock size={18} />, color: 'hsl(45,95%,50%)' },
                      { label: 'Interviews', value: totalInterviews, icon: <FiCalendar size={18} />, color: 'hsl(280,65%,55%)' },
                    ].map((m, i) => (
                      <GlassCard key={i} className="p-5">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-medium uppercase tracking-wide" style={{ color: 'hsl(160,25%,40%)' }}>{m.label}</span>
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${m.color}15`, color: m.color }}>{m.icon}</div>
                        </div>
                        <div className="text-2xl font-bold" style={{ color: 'hsl(160,35%,8%)' }}>{m.value}</div>
                      </GlassCard>
                    ))}
                  </div>

                  {/* Search and actions */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 relative">
                      <FiSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'hsl(160,25%,55%)' }} />
                      <input type="text" placeholder="Search roles..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm outline-none transition-all duration-200"
                        style={{ ...glassStyle, color: 'hsl(160,35%,8%)', border: '1px solid hsl(160,28%,88%)' }} />
                    </div>
                    <button onClick={() => setShowNewRoleModal(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all duration-200 hover:opacity-90" style={{ background: 'hsl(160,85%,35%)' }}>
                      <FiPlus size={16} /> Add Role
                    </button>
                    <button onClick={handlePipelineReport} disabled={!!agentLoading.pipeline} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 hover:opacity-90" style={{ background: 'hsl(160,30%,93%)', color: 'hsl(160,35%,8%)' }}>
                      <FiActivity size={16} /> Pipeline Report
                    </button>
                  </div>

                  {agentLoading.pipeline && <LoadingSpinner text="Generating pipeline report..." />}
                  {agentErrors.pipeline && <div className="p-3 rounded-xl text-sm" style={{ background: 'hsl(0,84%,97%)', color: 'hsl(0,84%,40%)' }}>{agentErrors.pipeline}</div>}

                  {/* Pipeline Report */}
                  {pipelineReport && (
                    <GlassCard className="p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold" style={{ color: 'hsl(160,35%,8%)' }}>Pipeline Health Report</h3>
                        {pipelineReport.report_date && <span className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>{pipelineReport.report_date}</span>}
                        <button onClick={() => setPipelineReport(null)} className="p-1 rounded hover:opacity-70"><FiX size={14} /></button>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="p-3 rounded-xl" style={{ background: 'hsl(160,30%,93%)' }}><div className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>Open Roles</div><div className="text-lg font-bold" style={{ color: 'hsl(160,35%,8%)' }}>{pipelineReport.total_open_roles ?? '--'}</div></div>
                        <div className="p-3 rounded-xl" style={{ background: 'hsl(160,30%,93%)' }}><div className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>Total Candidates</div><div className="text-lg font-bold" style={{ color: 'hsl(160,35%,8%)' }}>{pipelineReport.total_candidates ?? '--'}</div></div>
                        <div className="p-3 rounded-xl" style={{ background: 'hsl(160,30%,93%)' }}><div className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>Avg Fill Time</div><div className="text-lg font-bold" style={{ color: 'hsl(160,35%,8%)' }}>{pipelineReport.key_metrics?.avg_time_to_fill ?? '--'}d</div></div>
                        <div className="p-3 rounded-xl" style={{ background: 'hsl(160,30%,93%)' }}><div className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>Conversion</div><div className="text-lg font-bold" style={{ color: 'hsl(160,35%,8%)' }}>{pipelineReport.key_metrics?.conversion_rate ?? '--'}</div></div>
                      </div>
                      {Array.isArray(pipelineReport.pipeline_summary) && pipelineReport.pipeline_summary.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm"><thead><tr style={{ color: 'hsl(160,25%,40%)' }}>
                            <th className="text-left py-2 px-2 text-xs font-semibold">Role</th><th className="text-left py-2 px-2 text-xs font-semibold">Dept</th><th className="text-center py-2 px-2 text-xs font-semibold">Days</th><th className="text-center py-2 px-2 text-xs font-semibold">Sourced</th><th className="text-center py-2 px-2 text-xs font-semibold">Matched</th><th className="text-center py-2 px-2 text-xs font-semibold">Evaluated</th><th className="text-center py-2 px-2 text-xs font-semibold">Status</th>
                          </tr></thead><tbody>
                            {pipelineReport.pipeline_summary.map((ps: any, i: number) => (
                              <tr key={i} className="border-t" style={{ borderColor: 'hsl(160,28%,88%)' }}>
                                <td className="py-2 px-2 font-medium">{ps.role_title ?? ''}</td>
                                <td className="py-2 px-2" style={{ color: 'hsl(160,25%,40%)' }}>{ps.department ?? ''}</td>
                                <td className="py-2 px-2 text-center">{ps.days_open ?? ''}</td>
                                <td className="py-2 px-2 text-center">{ps.candidates_sourced ?? 0}</td>
                                <td className="py-2 px-2 text-center">{ps.candidates_matched ?? 0}</td>
                                <td className="py-2 px-2 text-center">{ps.candidates_evaluated ?? 0}</td>
                                <td className="py-2 px-2 text-center">{ps.status ? <StatusBadge status={ps.status} /> : '--'}</td>
                              </tr>
                            ))}
                          </tbody></table>
                        </div>
                      )}
                      {Array.isArray(pipelineReport.urgent_items) && pipelineReport.urgent_items.length > 0 && (
                        <div className="p-3 rounded-xl" style={{ background: 'hsl(0,84%,97%)' }}>
                          <div className="text-xs font-semibold mb-2" style={{ color: 'hsl(0,84%,40%)' }}>Urgent Items</div>
                          {pipelineReport.urgent_items.map((u: string, i: number) => <div key={i} className="flex items-start gap-2 text-sm mb-1"><FiAlertCircle size={14} className="mt-0.5 flex-shrink-0" style={{ color: 'hsl(0,84%,60%)' }} />{u}</div>)}
                        </div>
                      )}
                      {Array.isArray(pipelineReport.recommendations) && pipelineReport.recommendations.length > 0 && (
                        <div className="p-3 rounded-xl" style={{ background: 'hsl(160,85%,95%)' }}>
                          <div className="text-xs font-semibold mb-2" style={{ color: 'hsl(160,85%,25%)' }}>Recommendations</div>
                          {pipelineReport.recommendations.map((r: string, i: number) => <div key={i} className="flex items-start gap-2 text-sm mb-1"><FiTrendingUp size={14} className="mt-0.5 flex-shrink-0" style={{ color: 'hsl(160,85%,35%)' }} />{r}</div>)}
                        </div>
                      )}
                      {pipelineReport.email_status && <div className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>Email: {pipelineReport.email_status}</div>}
                    </GlassCard>
                  )}

                  {/* Pipeline email input for ad-hoc reports */}
                  <GlassCard className="p-4">
                    <div className="flex items-center gap-3">
                      <FiMail size={16} style={{ color: 'hsl(160,85%,35%)' }} />
                      <span className="text-sm font-medium" style={{ color: 'hsl(160,35%,8%)' }}>Digest Recipient (for pipeline reports)</span>
                    </div>
                    <div className="flex gap-2 mt-2">
                      <input type="email" placeholder="team@company.com" value={pipelineEmail} onChange={e => setPipelineEmail(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-lg text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} />
                    </div>
                  </GlassCard>

                  {/* Role Cards */}
                  {filteredRoles.length === 0 ? (
                    <EmptyState icon={<FiBriefcase size={24} style={{ color: 'hsl(160,85%,35%)' }} />} title="No open roles" desc="Create your first role to start building your recruitment pipeline." action={
                      <button onClick={() => setShowNewRoleModal(true)} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white mt-3" style={{ background: 'hsl(160,85%,35%)' }}><FiPlus size={14} /> Add Role</button>
                    } />
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredRoles.map(role => {
                        const totalC = PIPELINE_STAGES.reduce((a, s) => a + (Array.isArray(role.candidates[s]) ? role.candidates[s].length : 0), 0)
                        const daysOpen = Math.max(1, Math.floor((Date.now() - new Date(role.createdAt).getTime()) / 86400000))
                        return (
                          <GlassCard key={role.id} className="p-5 hover:shadow-lg transition-shadow duration-200" onClick={() => handleOpenRole(role.id)}>
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <h3 className="font-semibold text-sm" style={{ color: 'hsl(160,35%,8%)' }}>{role.title}</h3>
                                <span className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>{role.department}</span>
                              </div>
                              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: daysOpen > 30 ? 'hsl(0,84%,95%)' : 'hsl(160,85%,92%)', color: daysOpen > 30 ? 'hsl(0,84%,40%)' : 'hsl(160,85%,25%)' }}>
                                {daysOpen}d
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-xs mb-2" style={{ color: 'hsl(160,25%,40%)' }}>
                              <span>{totalC} candidates</span>
                              <span>{formatCurrency(role.budgetMin)} - {formatCurrency(role.budgetMax)}</span>
                            </div>
                            <MiniPipeline candidates={role.candidates} />
                            <div className="flex gap-1 mt-3">
                              {PIPELINE_STAGES.map(s => <span key={s} className="text-[9px]" style={{ color: 'hsl(160,25%,55%)', flex: 1, textAlign: 'center' }}>{STAGE_LABELS[s]}</span>)}
                            </div>
                          </GlassCard>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ============ ROLE DETAIL ============ */}
              {activeView === 'roleDetail' && selectedRole && (
                <div className="space-y-5">
                  {/* Role info */}
                  <GlassCard className="p-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <h2 className="font-semibold text-xl mb-1" style={{ color: 'hsl(160,35%,8%)' }}>{selectedRole.title}</h2>
                        <span className="text-sm" style={{ color: 'hsl(160,25%,40%)' }}>{selectedRole.department} | {formatCurrency(selectedRole.budgetMin)} - {formatCurrency(selectedRole.budgetMax)}</span>
                      </div>
                    </div>
                    {selectedRole.description && <p className="text-sm mt-2" style={{ color: 'hsl(160,25%,35%)' }}>{selectedRole.description}</p>}
                    {selectedRole.requirements && <div className="mt-2 flex flex-wrap gap-1.5">{selectedRole.requirements.split(',').map((r, i) => <span key={i} className="text-xs px-2 py-1 rounded-lg" style={{ background: 'hsl(160,30%,93%)', color: 'hsl(160,35%,8%)' }}>{r.trim()}</span>)}</div>}
                  </GlassCard>

                  {/* Pipeline Tabs */}
                  <div className="flex gap-1 p-1 rounded-xl overflow-x-auto" style={{ background: 'rgba(255,255,255,0.5)' }}>
                    {PIPELINE_STAGES.map((stage, idx) => {
                      const count = Array.isArray(selectedRole.candidates[stage]) ? selectedRole.candidates[stage].length : 0
                      return (
                        <button key={stage} onClick={() => { setPipelineStage(stage); setSelectedCandidate(null) }}
                          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-200"
                          style={{ background: pipelineStage === stage ? 'white' : 'transparent', color: pipelineStage === stage ? 'hsl(160,85%,25%)' : 'hsl(160,25%,50%)', boxShadow: pipelineStage === stage ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}>
                          {idx > 0 && <FiChevronRight size={12} className="mr-[-4px]" />}
                          {STAGE_LABELS[stage]}
                          {count > 0 && <span className="text-xs px-1.5 py-0.5 rounded-full" style={{ background: 'hsl(160,85%,92%)', color: 'hsl(160,85%,25%)' }}>{count}</span>}
                        </button>
                      )
                    })}
                  </div>

                  {/* Stage Content */}
                  <div className="space-y-4">
                    {/* Stage CTA */}
                    {pipelineStage === 'source' && (
                      <div className="flex gap-3">
                        <button onClick={handleSourceCandidates} disabled={!!agentLoading.source}
                          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all" style={{ background: 'hsl(160,85%,35%)' }}>
                          {agentLoading.source ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Sourcing...</> : <><FiSearch size={14} /> Source Candidates</>}
                        </button>
                      </div>
                    )}

                    {pipelineStage === 'match' && (
                      <div className="flex gap-3 items-center">
                        <button onClick={handleMatchCandidates} disabled={!!agentLoading.match || selectedRole.candidates.source.filter(c => c.approved).length === 0}
                          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all disabled:opacity-50" style={{ background: 'hsl(160,85%,35%)' }}>
                          {agentLoading.match ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Matching...</> : <><FiTarget size={14} /> Match & Rank</>}
                        </button>
                        <span className="text-xs" style={{ color: 'hsl(160,25%,50%)' }}>{selectedRole.candidates.source.filter(c => c.approved).length} approved candidates from Source stage</span>
                      </div>
                    )}

                    {pipelineStage === 'schedule' && (
                      <GlassCard className="p-4 space-y-3">
                        <h4 className="text-sm font-semibold" style={{ color: 'hsl(160,35%,8%)' }}>Interview Scheduling Form</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div><label className="text-xs font-medium block mb-1" style={{ color: 'hsl(160,25%,40%)' }}>Interviewer Email(s) *</label><input type="text" placeholder="interviewer@company.com" value={scheduleForm.interviewerEmails} onChange={e => setScheduleForm(prev => ({ ...prev, interviewerEmails: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
                          <div><label className="text-xs font-medium block mb-1" style={{ color: 'hsl(160,25%,40%)' }}>Candidate Email *</label><input type="email" placeholder="candidate@email.com" value={scheduleForm.candidateEmail} onChange={e => setScheduleForm(prev => ({ ...prev, candidateEmail: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
                          <div><label className="text-xs font-medium block mb-1" style={{ color: 'hsl(160,25%,40%)' }}>Start Date</label><input type="date" value={scheduleForm.startDate} onChange={e => setScheduleForm(prev => ({ ...prev, startDate: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
                          <div><label className="text-xs font-medium block mb-1" style={{ color: 'hsl(160,25%,40%)' }}>End Date</label><input type="date" value={scheduleForm.endDate} onChange={e => setScheduleForm(prev => ({ ...prev, endDate: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
                        </div>
                        <div className="w-48"><label className="text-xs font-medium block mb-1" style={{ color: 'hsl(160,25%,40%)' }}>Duration</label>
                          <select value={scheduleForm.duration} onChange={e => setScheduleForm(prev => ({ ...prev, duration: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }}>
                            <option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option><option value="90">90 minutes</option>
                          </select>
                        </div>
                      </GlassCard>
                    )}

                    {pipelineStage === 'negotiate' && (
                      <GlassCard className="p-4 space-y-3">
                        <h4 className="text-sm font-semibold" style={{ color: 'hsl(160,35%,8%)' }}>Compensation Parameters</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div><label className="text-xs font-medium block mb-1" style={{ color: 'hsl(160,25%,40%)' }}>Budget Min</label><input type="number" placeholder="120000" value={compForm.budgetMin} onChange={e => setCompForm(prev => ({ ...prev, budgetMin: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
                          <div><label className="text-xs font-medium block mb-1" style={{ color: 'hsl(160,25%,40%)' }}>Budget Max</label><input type="number" placeholder="180000" value={compForm.budgetMax} onChange={e => setCompForm(prev => ({ ...prev, budgetMax: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
                          <div><label className="text-xs font-medium block mb-1" style={{ color: 'hsl(160,25%,40%)' }}>Candidate Expectation</label><input type="text" placeholder="e.g. $160,000" value={compForm.candidateExpectation} onChange={e => setCompForm(prev => ({ ...prev, candidateExpectation: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
                          <div><label className="text-xs font-medium block mb-1" style={{ color: 'hsl(160,25%,40%)' }}>Location</label><input type="text" placeholder="e.g. San Francisco, CA" value={compForm.location} onChange={e => setCompForm(prev => ({ ...prev, location: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
                        </div>
                      </GlassCard>
                    )}

                    {/* Error */}
                    {agentErrors[pipelineStage] && (
                      <div className="p-3 rounded-xl text-sm flex items-center gap-2" style={{ background: 'hsl(0,84%,97%)', color: 'hsl(0,84%,40%)' }}>
                        <FiAlertCircle size={14} /> {agentErrors[pipelineStage]}
                        <button onClick={() => setAgentErrors(prev => ({ ...prev, [pipelineStage]: '' }))} className="ml-auto"><FiX size={14} /></button>
                      </div>
                    )}

                    {/* Loading */}
                    {agentLoading[pipelineStage] && <LoadingSpinner />}

                    {/* Candidate list */}
                    {(() => {
                      const stageCandidates = Array.isArray(selectedRole.candidates[pipelineStage]) ? selectedRole.candidates[pipelineStage] : []
                      if (stageCandidates.length === 0 && !agentLoading[pipelineStage]) {
                        const stageMessages: Record<PipelineStage, string> = {
                          source: 'Click "Source Candidates" to find candidates for this role.',
                          match: 'Approve candidates in the Source stage, then click "Match & Rank".',
                          evaluate: 'Select candidates from the Match stage to send assessments.',
                          schedule: 'Fill in the scheduling form and schedule interviews for evaluated candidates.',
                          interview: 'Enter interview notes to analyze candidate performance.',
                          negotiate: 'Set compensation parameters and start negotiation analysis.',
                          offer: 'Move candidates who pass negotiation to the Offer stage.',
                        }
                        return <EmptyState icon={<FiUsers size={24} style={{ color: 'hsl(160,85%,35%)' }} />} title={`No candidates in ${STAGE_LABELS[pipelineStage]}`} desc={stageMessages[pipelineStage]} />
                      }

                      return (
                        <div className="space-y-3">
                          {stageCandidates.map((candidate) => (
                            <GlassCard key={candidate.id} className="p-4" onClick={() => setSelectedCandidate(candidate)}>
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold text-white flex-shrink-0" style={{ background: 'linear-gradient(135deg, hsl(160,85%,35%), hsl(160,85%,45%))' }}>
                                    {(candidate.name || '?')[0]}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <h4 className="font-medium text-sm truncate" style={{ color: 'hsl(160,35%,8%)' }}>{candidate.name}</h4>
                                      {candidate.high_potential_flag && <FiStar size={12} style={{ color: 'hsl(45,95%,50%)' }} />}
                                    </div>
                                    <p className="text-xs truncate" style={{ color: 'hsl(160,25%,40%)' }}>
                                      {candidate.current_role ?? ''} {candidate.company ? `at ${candidate.company}` : ''}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  {(candidate.relevance_score !== undefined) && <ScoreBadge score={candidate.relevance_score} size="sm" />}
                                  {(candidate.overall_score !== undefined) && <ScoreBadge score={candidate.overall_score} size="sm" />}
                                  {pipelineStage === 'source' && (
                                    <button onClick={(e) => { e.stopPropagation(); toggleApprove('source', candidate.id) }}
                                      className="p-1.5 rounded-lg transition-all" style={{ background: candidate.approved ? 'hsl(160,85%,35%)' : 'hsl(160,30%,93%)', color: candidate.approved ? 'white' : 'hsl(160,25%,40%)' }}>
                                      <FiCheck size={14} />
                                    </button>
                                  )}
                                  {pipelineStage === 'match' && (
                                    <button onClick={(e) => { e.stopPropagation(); handleEvaluateCandidate(candidate) }} disabled={!!agentLoading.evaluate}
                                      className="text-xs px-3 py-1.5 rounded-lg font-medium text-white" style={{ background: 'hsl(160,85%,35%)' }}>Evaluate</button>
                                  )}
                                  {pipelineStage === 'evaluate' && (
                                    <button onClick={(e) => { e.stopPropagation(); setShowScheduleForm(candidate.id) }}
                                      className="text-xs px-3 py-1.5 rounded-lg font-medium text-white" style={{ background: 'hsl(160,85%,35%)' }}>Schedule</button>
                                  )}
                                  {pipelineStage === 'schedule' && (
                                    <button onClick={(e) => { e.stopPropagation(); setSelectedCandidate(candidate); setShowScheduleForm(candidate.id) }}
                                      className="text-xs px-3 py-1.5 rounded-lg font-medium" style={{ background: 'hsl(160,30%,93%)', color: 'hsl(160,35%,8%)' }}>Add Notes</button>
                                  )}
                                  {pipelineStage === 'interview' && (
                                    <button onClick={(e) => { e.stopPropagation(); handleNegotiate(candidate) }} disabled={!!agentLoading.negotiate}
                                      className="text-xs px-3 py-1.5 rounded-lg font-medium text-white" style={{ background: 'hsl(160,85%,35%)' }}>Negotiate</button>
                                  )}
                                  {pipelineStage === 'negotiate' && (
                                    <button onClick={(e) => { e.stopPropagation(); handleMoveToOffer(candidate) }}
                                      className="text-xs px-3 py-1.5 rounded-lg font-medium text-white" style={{ background: 'hsl(45,95%,50%)', color: 'hsl(160,35%,8%)' }}>Move to Offer</button>
                                  )}
                                  {pipelineStage === 'offer' && (
                                    <span className="text-xs px-2 py-1 rounded-full font-medium" style={{ background: 'hsl(160,85%,92%)', color: 'hsl(160,85%,25%)' }}>Offer Ready</span>
                                  )}
                                  <button onClick={(e) => { e.stopPropagation(); setSelectedCandidate(candidate) }} className="p-1.5 rounded-lg" style={{ color: 'hsl(160,25%,50%)' }}><FiEye size={14} /></button>
                                </div>
                              </div>
                              {/* Extra info for different stages */}
                              {pipelineStage === 'source' && Array.isArray(candidate.key_skills) && candidate.key_skills.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-2">{candidate.key_skills.slice(0, 5).map((sk, i) => <span key={i} className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'hsl(160,85%,92%)', color: 'hsl(160,85%,25%)' }}>{sk}</span>)}</div>
                              )}
                              {pipelineStage === 'match' && (
                                <div className="flex gap-4 mt-2 text-xs" style={{ color: 'hsl(160,25%,40%)' }}>
                                  {candidate.core_match !== undefined && <span>Core: {candidate.core_match}%</span>}
                                  {candidate.adjacent_potential !== undefined && <span>Potential: {candidate.adjacent_potential}%</span>}
                                  {candidate.experience_fit !== undefined && <span>Exp Fit: {candidate.experience_fit}%</span>}
                                </div>
                              )}
                              {pipelineStage === 'evaluate' && candidate.evaluation?.overall_suitability_score !== undefined && (
                                <div className="flex items-center gap-2 mt-2"><span className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>Suitability:</span><ScoreBadge score={candidate.evaluation.overall_suitability_score} size="sm" /></div>
                              )}
                              {pipelineStage === 'schedule' && candidate.scheduling && (
                                <div className="mt-2 text-xs" style={{ color: 'hsl(160,25%,40%)' }}>
                                  Status: {candidate.scheduling.scheduling_status ?? 'Pending'}
                                  {candidate.scheduling.created_event?.date && ` | ${candidate.scheduling.created_event.date} ${candidate.scheduling.created_event.time || ''}`}
                                </div>
                              )}
                              {pipelineStage === 'interview' && candidate.analysis?.overall_score !== undefined && (
                                <div className="flex items-center gap-2 mt-2"><span className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>Interview Score:</span><ScoreBadge score={candidate.analysis.overall_score} size="sm" /><span className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>{candidate.analysis.recommendation ?? ''}</span></div>
                              )}
                              {pipelineStage === 'negotiate' && candidate.negotiation?.offer_recommendation && (
                                <div className="flex items-center gap-3 mt-2 text-xs" style={{ color: 'hsl(160,25%,40%)' }}>
                                  <span>Base: {formatCurrency(candidate.negotiation.offer_recommendation.base_salary)}</span>
                                  <span>Total: {formatCurrency(candidate.negotiation.offer_recommendation.total_compensation)}</span>
                                </div>
                              )}

                              {/* Interview scheduling sub-form */}
                              {(pipelineStage === 'evaluate' || pipelineStage === 'schedule') && showScheduleForm === candidate.id && (
                                <div className="mt-3 p-3 rounded-xl space-y-2" style={{ background: 'hsl(160,30%,96%)' }} onClick={e => e.stopPropagation()}>
                                  {pipelineStage === 'evaluate' && (
                                    <button onClick={() => handleScheduleInterview(candidate)} disabled={!!agentLoading.schedule || !scheduleForm.interviewerEmails || !scheduleForm.candidateEmail}
                                      className="text-xs px-3 py-1.5 rounded-lg font-medium text-white disabled:opacity-50" style={{ background: 'hsl(160,85%,35%)' }}>
                                      {agentLoading.schedule ? 'Scheduling...' : 'Confirm Schedule'}
                                    </button>
                                  )}
                                  {pipelineStage === 'schedule' && (
                                    <div className="space-y-2">
                                      <label className="text-xs font-medium" style={{ color: 'hsl(160,25%,40%)' }}>Interview Notes/Transcript</label>
                                      <textarea rows={4} placeholder="Paste interview notes or transcript here..." value={interviewNotes} onChange={e => setInterviewNotes(e.target.value)}
                                        className="w-full px-3 py-2 rounded-lg text-sm outline-none resize-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} />
                                      <button onClick={() => { handleAnalyzeInterview(candidate, interviewNotes); setInterviewNotes(''); setShowScheduleForm(null) }} disabled={!!agentLoading.interview || !interviewNotes.trim()}
                                        className="text-xs px-3 py-1.5 rounded-lg font-medium text-white disabled:opacity-50" style={{ background: 'hsl(160,85%,35%)' }}>
                                        {agentLoading.interview ? 'Analyzing...' : 'Analyze Interview'}
                                      </button>
                                    </div>
                                  )}
                                  <button onClick={() => setShowScheduleForm(null)} className="text-xs px-2 py-1 rounded" style={{ color: 'hsl(160,25%,50%)' }}>Cancel</button>
                                </div>
                              )}
                            </GlassCard>
                          ))}
                        </div>
                      )
                    })()}
                  </div>
                </div>
              )}

              {/* ============ SETTINGS ============ */}
              {activeView === 'settings' && (
                <div className="space-y-6 max-w-2xl">
                  <GlassCard className="p-5 space-y-4">
                    <h3 className="font-semibold flex items-center gap-2" style={{ color: 'hsl(160,35%,8%)' }}><FiCalendar size={16} style={{ color: 'hsl(160,85%,35%)' }} /> Daily Digest Schedule</h3>
                    <p className="text-sm" style={{ color: 'hsl(160,25%,40%)' }}>
                      The Pipeline Tracker Agent sends a daily email digest at{' '}
                      <strong style={{ color: 'hsl(160,35%,8%)' }}>{cronToHuman('0 8 * * *')}</strong>{' '}
                      (America/New_York).
                    </p>

                    {/* Recipient email */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium" style={{ color: 'hsl(160,35%,8%)' }}>Recipient Email *</label>
                      <div className="flex gap-2">
                        <input type="email" placeholder="team@company.com" value={recipientEmail} onChange={e => { setRecipientEmail(e.target.value); setEmailSaved(false) }}
                          className="flex-1 px-3 py-2 rounded-lg text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} />
                        <button onClick={handleSaveRecipientEmail} disabled={emailSaving || !recipientEmail.trim()}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ background: 'hsl(160,85%,35%)' }}>
                          {emailSaving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <FiSend size={14} />}
                          {emailSaving ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                      {emailSaved && <div className="flex items-center gap-1.5 text-xs" style={{ color: 'hsl(160,85%,35%)' }}><FiCheck size={12} /> Email saved to schedule</div>}
                    </div>

                    {/* Schedule toggle */}
                    <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: 'hsl(160,30%,93%)' }}>
                      <div>
                        <div className="text-sm font-medium" style={{ color: 'hsl(160,35%,8%)' }}>Schedule Status</div>
                        <div className="text-xs" style={{ color: 'hsl(160,25%,40%)' }}>
                          {scheduleData?.is_active ? 'Active - sending daily digests' : 'Paused - not sending'}
                          {!emailSaved && ' (save recipient email to enable)'}
                        </div>
                      </div>
                      <button onClick={handleToggleSchedule} disabled={scheduleLoading || !emailSaved}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50 transition-all"
                        style={{ background: scheduleData?.is_active ? 'hsl(0,84%,60%)' : 'hsl(160,85%,35%)' }}>
                        {scheduleLoading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : scheduleData?.is_active ? <FiPause size={14} /> : <FiPlay size={14} />}
                        {scheduleData?.is_active ? 'Pause' : 'Activate'}
                      </button>
                    </div>

                    {/* Schedule info */}
                    {scheduleData && (
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="p-3 rounded-xl" style={{ background: 'hsl(160,30%,96%)' }}><div className="text-xs mb-1" style={{ color: 'hsl(160,25%,50%)' }}>Next Run</div><div className="font-medium" style={{ color: 'hsl(160,35%,8%)' }}>{scheduleData.next_run_time ? new Date(scheduleData.next_run_time).toLocaleString() : 'Not scheduled'}</div></div>
                        <div className="p-3 rounded-xl" style={{ background: 'hsl(160,30%,96%)' }}><div className="text-xs mb-1" style={{ color: 'hsl(160,25%,50%)' }}>Last Run</div><div className="font-medium" style={{ color: 'hsl(160,35%,8%)' }}>{scheduleData.last_run_at ? new Date(scheduleData.last_run_at).toLocaleString() : 'Never'}</div></div>
                      </div>
                    )}
                  </GlassCard>

                  {/* Run History */}
                  <GlassCard className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold flex items-center gap-2" style={{ color: 'hsl(160,35%,8%)' }}><FiClock size={16} style={{ color: 'hsl(160,85%,35%)' }} /> Run History</h3>
                      <button onClick={loadLogs} className="p-1.5 rounded-lg" style={{ color: 'hsl(160,25%,50%)' }}><FiRefreshCw size={14} /></button>
                    </div>
                    {scheduleLogs.length === 0 ? (
                      <p className="text-sm py-4 text-center" style={{ color: 'hsl(160,25%,50%)' }}>No execution history yet</p>
                    ) : (
                      <div className="space-y-2">
                        {scheduleLogs.map((log) => (
                          <div key={log.id} className="flex items-center justify-between p-3 rounded-xl" style={{ background: 'hsl(160,30%,96%)' }}>
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full" style={{ background: log.success ? 'hsl(160,85%,35%)' : 'hsl(0,84%,60%)' }} />
                              <span className="text-sm" style={{ color: 'hsl(160,35%,8%)' }}>{new Date(log.executed_at).toLocaleString()}</span>
                            </div>
                            <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: log.success ? 'hsl(160,85%,92%)' : 'hsl(0,84%,95%)', color: log.success ? 'hsl(160,85%,25%)' : 'hsl(0,84%,40%)' }}>
                              {log.success ? 'Success' : 'Failed'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </GlassCard>

                  {/* Agent Info */}
                  <AgentStatusPanel agents={AGENT_INFO} activeAgentId={activeAgentId} />
                </div>
              )}
            </div>

            {/* RIGHT PANEL - Candidate Detail */}
            {selectedCandidate && (
              <div className="w-[380px] flex-shrink-0 h-[calc(100vh-52px)] sticky top-[52px] border-l" style={{ ...glassStyle, borderRadius: '14px 0 0 14px', borderRight: 'none', borderColor: 'hsl(160,28%,88%)' }}>
                <CandidateDetailPanel candidate={selectedCandidate} onClose={() => setSelectedCandidate(null)} role={selectedRole} />
              </div>
            )}

            {/* Agent Status - bottom right on dashboard/roleDetail */}
            {!selectedCandidate && (activeView === 'dashboard' || activeView === 'roleDetail') && (
              <div className="w-64 flex-shrink-0 p-4 hidden lg:block">
                <div className="sticky top-20">
                  <AgentStatusPanel agents={AGENT_INFO} activeAgentId={activeAgentId} />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* NEW ROLE MODAL */}
        <Modal open={showNewRoleModal} onClose={() => setShowNewRoleModal(false)} title="Add New Role">
          <div className="space-y-4">
            <div><label className="text-sm font-medium block mb-1" style={{ color: 'hsl(160,35%,8%)' }}>Job Title *</label><input type="text" placeholder="e.g. Senior Frontend Engineer" value={newRole.title} onChange={e => setNewRole(prev => ({ ...prev, title: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
            <div><label className="text-sm font-medium block mb-1" style={{ color: 'hsl(160,35%,8%)' }}>Department</label><input type="text" placeholder="e.g. Engineering" value={newRole.department} onChange={e => setNewRole(prev => ({ ...prev, department: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
            <div><label className="text-sm font-medium block mb-1" style={{ color: 'hsl(160,35%,8%)' }}>Job Description</label><textarea rows={4} placeholder="Describe the role, responsibilities, and team..." value={newRole.description} onChange={e => setNewRole(prev => ({ ...prev, description: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
            <div><label className="text-sm font-medium block mb-1" style={{ color: 'hsl(160,35%,8%)' }}>Requirements (comma-separated)</label><input type="text" placeholder="React, TypeScript, 5+ years..." value={newRole.requirements} onChange={e => setNewRole(prev => ({ ...prev, requirements: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-sm font-medium block mb-1" style={{ color: 'hsl(160,35%,8%)' }}>Budget Min ($)</label><input type="number" placeholder="120000" value={newRole.budgetMin} onChange={e => setNewRole(prev => ({ ...prev, budgetMin: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
              <div><label className="text-sm font-medium block mb-1" style={{ color: 'hsl(160,35%,8%)' }}>Budget Max ($)</label><input type="number" placeholder="180000" value={newRole.budgetMax} onChange={e => setNewRole(prev => ({ ...prev, budgetMax: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm outline-none" style={{ border: '1px solid hsl(160,28%,88%)', background: 'white', color: 'hsl(160,35%,8%)' }} /></div>
            </div>
            <button onClick={handleCreateRole} disabled={!newRole.title.trim()}
              className="w-full py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 transition-all" style={{ background: 'hsl(160,85%,35%)' }}>
              Create Role
            </button>
          </div>
        </Modal>
      </div>
    </ErrorBoundary>
  )
}
