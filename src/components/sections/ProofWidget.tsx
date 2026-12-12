import { useId, useRef, useState, useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useReveal } from '@/hooks/useReveal'
import { useBlock } from '@/content/ContentProvider'
import type { DemoProps } from './demo/DemoFrame'
import { Arrive } from './demo/Arrive'
import { ACTIVITIES, CHIP, DEMO_CARD, LIVENESS_CHALLENGES, PANEL, PIPELINE_NODES, PROOF_ACTION, PROOF_NODE, PROOF_RIGHT, type Activity } from './blueprints/layout'
import { CHOSEN, UNCHOSEN } from '@/components/ui/selection'
import { GalleryVariant } from '@/components/ui/effects/GalleryVariant'
import type { CaseStudyContent, CaseStudySettings } from '@norav/content-schema'

const pointsFor = (activity: Activity) => activity.pointsPerUnit * activity.count

/** A passing proof on a first day starts the streak at one. */
const SAMPLE_STREAK = 1

type NodeStatus = 'idle' | 'active' | 'done'
type PipelineStatus = 'idle' | 'running' | 'done'

// Timing constants
const STEP_DURATION = 800
const REP_INTERVAL = 250

/** The demo's body. Its words are the frame's (demo/DemoFrame.tsx), and its blueprint is blueprints/proof.tsx. */
export function ProofWidget({ onArrive }: DemoProps) {
  const block = useBlock<CaseStudyContent, CaseStudySettings>('proof')
  const { t } = useTranslation(['projects', 'common'])
  const sectionRef = useRef<HTMLDivElement>(null)

  const [selectedActivity, setSelectedActivity] = useState(0)
  const id = useId()
  // The first challenge is always the same, so the demo lands on its blueprint at the
  // height the blueprint drew; a new one is drawn at random from the reader's first choice.
  const [livenessChallenge, setLivenessChallenge] = useState<(typeof LIVENESS_CHALLENGES)[number]>(LIVENESS_CHALLENGES[0])
  const [pipelineStatus, setPipelineStatus] = useState<PipelineStatus>('idle')
  const [nodeStatuses, setNodeStatuses] = useState<NodeStatus[]>(() =>
    Array(PIPELINE_NODES.length).fill('idle') as NodeStatus[]
  )
  const [logLines, setLogLines] = useState<string[]>([])
  const [points, setPoints] = useState(0)
  const [streak, setStreak] = useState(0)
  const [repCount, setRepCount] = useState(0)
  const [showResult, setShowResult] = useState(false)

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const intervalsRef = useRef<ReturnType<typeof setInterval>[]>([])
  const cancelledRef = useRef(false)

  // Cleanup all timers
  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout)
    intervalsRef.current.forEach(clearInterval)
    timersRef.current = []
    intervalsRef.current = []
  }, [])

  useEffect(() => () => { cancelledRef.current = true; clearAllTimers() }, [clearAllTimers])

  useReveal(sectionRef, '.proof-left, .proof-right')

  const setNode = useCallback((index: number, status: NodeStatus) => {
    setNodeStatuses(prev => {
      const next = [...prev]
      next[index] = status
      return next
    })
  }, [])

  const addLog = useCallback((line: string) => {
    setLogLines(prev => [...prev, line])
  }, [])

  const handleSelectActivity = useCallback((index: number) => {
    if (pipelineStatus === 'running') return
    setSelectedActivity(index)
    setLivenessChallenge(
      LIVENESS_CHALLENGES[Math.floor(Math.random() * LIVENESS_CHALLENGES.length)]!
    )
    // Reset if was done
    if (pipelineStatus === 'done') {
      setPipelineStatus('idle')
      setNodeStatuses(Array(PIPELINE_NODES.length).fill('idle') as NodeStatus[])
      setLogLines([])
      setPoints(0)
      setStreak(0)
      setRepCount(0)
      setShowResult(false)
    }
  }, [pipelineStatus])

  const handleStart = useCallback(() => {
    if (pipelineStatus === 'running') return
    clearAllTimers()
    cancelledRef.current = false

    // Reset state
    setPipelineStatus('running')
    setNodeStatuses(Array(PIPELINE_NODES.length).fill('idle') as NodeStatus[])
    setLogLines([])
    setPoints(0)
    setStreak(0)
    setRepCount(0)
    setShowResult(false)

    const activity = ACTIVITIES[selectedActivity]!
    const earned = pointsFor(activity)
    const schedule = (fn: () => void, ms: number) => {
      const id = setTimeout(() => { if (!cancelledRef.current) fn() }, ms)
      timersRef.current.push(id)
    }

    // Step 1: Upload
    schedule(() => {
      setNode(0, 'active')
      addLog(t('projects:proof.pipeline.upload'))
    }, 0)

    // Step 2: FFmpeg + Supabase
    schedule(() => {
      setNode(0, 'done')
      setNode(1, 'active')
      setNode(2, 'active')
      addLog(t('projects:proof.pipeline.enqueue'))
    }, STEP_DURATION)

    // Step 3: pgmq Queue
    schedule(() => {
      setNode(1, 'done')
      setNode(2, 'done')
      setNode(3, 'active')
      addLog(t('projects:proof.pipeline.analyze'))
    }, STEP_DURATION * 2)

    // Step 4: Gemini analyzing — count reps
    schedule(() => {
      setNode(3, 'done')
      setNode(4, 'active')
      let count = 0
      const interval = setInterval(() => {
        if (cancelledRef.current) { clearInterval(interval); return }
        count++
        setRepCount(count)
        if (count >= activity.count) {
          clearInterval(interval)
        }
      }, REP_INTERVAL)
      intervalsRef.current.push(interval)
    }, STEP_DURATION * 3)

    // Step 5: DB update + points
    const repDuration = activity.count * REP_INTERVAL
    schedule(() => {
      setNode(4, 'done')
      setNode(5, 'active')
      addLog(
        activity.unit === 'seconds'
          ? t('projects:proof.pipeline.countSeconds', { count: activity.count })
          : t('projects:proof.pipeline.countReps', { count: activity.count }),
      )
      addLog(t('projects:proof.pipeline.verified', { points: earned }))
    }, STEP_DURATION * 3 + repDuration)

    // Step 6: Complete — animate metrics
    schedule(() => {
      setNode(5, 'done')

      // Animate metrics over 600ms
      const steps = 20
      let step = 0
      const interval = setInterval(() => {
        if (cancelledRef.current) { clearInterval(interval); return }
        step++
        const progress = step / steps
        setPoints(Math.round(earned * progress))
        setStreak(Math.round(SAMPLE_STREAK * progress))
        if (step >= steps) clearInterval(interval)
      }, 30)
      intervalsRef.current.push(interval)
    }, STEP_DURATION * 3 + repDuration + 400)

    // Step 7: Show result
    schedule(() => {
      setPipelineStatus('done')
      setShowResult(true)
    }, STEP_DURATION * 3 + repDuration + 1200)
  }, [pipelineStatus, selectedActivity, clearAllTimers, setNode, addLog, t])

  const handleReset = useCallback(() => {
    clearAllTimers()
    cancelledRef.current = false
    setPipelineStatus('idle')
    setNodeStatuses(Array(PIPELINE_NODES.length).fill('idle') as NodeStatus[])
    setLogLines([])
    setPoints(0)
    setStreak(0)
    setRepCount(0)
    setShowResult(false)
    setLivenessChallenge(
      LIVENESS_CHALLENGES[Math.floor(Math.random() * LIVENESS_CHALLENGES.length)]!
    )
  }, [clearAllTimers])

  const activity = ACTIVITIES[selectedActivity]!

  if (!block) return null
  const { content, settings } = block
  const screenshots = content.screenshots.map((s) => s.image).filter(Boolean)

  return (
    <Arrive onArrive={onArrive}>
      <div ref={sectionRef} className={DEMO_CARD}>
        {/* LEFT — Controls */}
        <div className={`${PANEL} proof-left`}>
          {/* Window chrome */}
          <div className="flex items-center gap-2 mb-2">
            <div className="w-3 h-3 rounded-full bg-primary-500/60" />
            <div className="w-3 h-3 rounded-full bg-tertiary-ink/15" />
            <div className="w-3 h-3 rounded-full bg-tertiary-ink/10" />
            <span className="ml-3 font-mono text-caption text-tertiary-ink/55">{t('projects:proof.windowLabel')}</span>
          </div>

          {/* Activity selector */}
          <div>
            <span id={`${id}-activity`} className="type-label block text-tertiary-ink/55 mb-2">
              {t('projects:proof.labels.activity')}
            </span>
            <div role="group" aria-labelledby={`${id}-activity`} className="flex flex-wrap gap-2">
              {ACTIVITIES.map((act, i) => (
                <button
                  key={act.key}
                  onClick={() => handleSelectActivity(i)}
                  aria-pressed={selectedActivity === i}
                  className={`${CHIP} transition-colors duration-quick ${
                    selectedActivity === i ? CHOSEN : UNCHOSEN
                  }`}
                >
                  <span className="mr-1.5" aria-hidden="true">{act.icon}</span>
                  {t(`projects:proof.activities.${act.key}`)}
                </button>
              ))}
            </div>
          </div>

          {/* Liveness challenge */}
          <div className="case-study-card flex items-center gap-3 px-4 py-3">
            <span className="w-2 h-2 rounded-full bg-status-warning animate-pulse shrink-0" />
            <div>
              <span className="font-mono text-caption text-tertiary-ink/55 block">{t('projects:proof.liveness.title')}</span>
              <span className="font-mono text-body-small text-status-warning/80">
                {t(`projects:proof.liveness.${livenessChallenge}`)}
              </span>
            </div>
          </div>

          {/* Start / Reset button */}
          {pipelineStatus === 'done' ? (
            <button
              onClick={handleReset}
              className={`${PROOF_ACTION} bg-tertiary-ink/5 border border-tertiary-ink/20 text-tertiary-ink/60 transition-colors duration-quick hover:bg-tertiary-ink/10 hover:text-tertiary-ink/80`}
            >
              {t('projects:proof.button.reset')}
            </button>
          ) : (
            <button
              onClick={handleStart}
              disabled={pipelineStatus === 'running'}
              className={`${PROOF_ACTION} bg-primary-500/10 border border-primary-500/30 text-primary-400 transition-[color,background-color,border-color,opacity] duration-quick hover:bg-primary-500/20 hover:border-primary-500/50 disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <span className={`w-2.5 h-2.5 rounded-full ${pipelineStatus === 'running' ? 'bg-status-warning animate-pulse' : 'bg-primary-500'}`} />
              {pipelineStatus === 'running'
                ? t('projects:proof.button.running')
                : t('projects:proof.button.start')
              }
            </button>
          )}

          {/* Metrics */}
          <div className="grid grid-cols-2 gap-3">
            <div className="case-study-card p-3 text-center border-secondary-500/30">
              <div className="text-heading-small font-black text-secondary-300 font-mono">+{points}</div>
              <div className="text-caption text-tertiary-ink/50 font-mono mt-1">{t('projects:proof.metrics.points')}</div>
            </div>
            <div className="case-study-card p-3 text-center">
              <div className="text-heading-small font-black text-primary-400 font-mono">{streak}d</div>
              <div className="text-caption text-tertiary-ink/50 font-mono mt-1">{t('projects:proof.metrics.streak')}</div>
            </div>
          </div>
          <p className="text-caption text-tertiary-ink/55 font-mono">{t('projects:proof.simulated')}</p>

          {/* Pipeline log */}
          <div className="font-mono text-caption space-y-1 max-h-28 overflow-y-auto">
            {logLines.map((line, i) => (
              <div key={i} className={i === logLines.length - 1 && pipelineStatus === 'running' ? 'text-tertiary-ink/50' : 'text-status-success/60'}>
                {line}
              </div>
            ))}
            {pipelineStatus === 'running' && repCount > 0 && (
              <div className="text-status-warning/60">
                [
                {activity.unit === 'seconds'
                  ? t('projects:proof.pipeline.secondsLive', { count: repCount })
                  : t('projects:proof.pipeline.repsLive', { count: repCount })}
                ]
              </div>
            )}
          </div>
        </div>

        {/* RIGHT — Pipeline Diagram */}
        <div className={`${PROOF_RIGHT} proof-right`}>
          <div className="flex items-center gap-2 mb-6">
            <div className="w-3 h-3 rounded-full bg-secondary-500/40" />
            <span className="font-mono text-caption text-tertiary-ink/55">{t('projects:proof.pipeline.title')}</span>
          </div>

          {/* Nodes */}
          <div className="space-y-0">
            {PIPELINE_NODES.map((node, i) => {
              const status = nodeStatuses[i]!
              return (
                <div key={node.key}>
                  {/* Node */}
                  <div
                    className={`${PROOF_NODE} transition-[background-color,border-color,box-shadow] duration-slow ${
                      status === 'active'
                        ? 'border-primary-500/50 bg-primary-500/5 shadow-[0_0_20px_color-mix(in_srgb,_var(--color-primary-500)_15%,_transparent)]'
                        : status === 'done'
                        ? 'border-status-success/20 bg-status-success/[0.02]'
                        : 'border-tertiary-ink/8 bg-transparent'
                    }`}
                  >
                    {/* Icon */}
                    <div className={`w-8 h-8 rounded-md flex items-center justify-center font-mono text-caption font-semibold transition-colors duration-slow ${
                      status === 'active'
                        ? 'bg-primary-500/20 text-primary-400'
                        : status === 'done'
                        ? 'bg-status-success/10 text-status-success'
                        : 'bg-tertiary-ink/5 text-tertiary-ink/55'
                    }`}>
                      {status === 'done' ? (
                        <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M3 8l3.5 3.5L13 5" />
                        </svg>
                      ) : (
                        <span>{String(i + 1).padStart(2, '0')}</span>
                      )}
                    </div>

                    {/* Label */}
                    <span className={`font-mono text-body-small transition-colors duration-slow ${
                      status === 'active' ? 'text-primary-400' :
                      status === 'done' ? 'text-status-success/70' : 'text-tertiary-ink/55'
                    }`}>
                      {t(`projects:${node.nodeKey}`)}
                    </span>

                    {/* Status dot */}
                    <div className="ml-auto">
                      {status === 'active' && (
                        <span className="relative flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-50" />
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-primary-500" />
                        </span>
                      )}
                      {status === 'done' && (
                        <span className="w-3 h-3 rounded-full bg-status-success block" />
                      )}
                      {status === 'idle' && (
                        <span className="w-3 h-3 rounded-full bg-tertiary-ink/10 block" />
                      )}
                    </div>
                  </div>

                  {/* Connector line */}
                  {i < PIPELINE_NODES.length - 1 && (
                    <div className="flex justify-center py-0.5">
                      <div className={`h-4 border-l-2 border-dashed transition-colors duration-slow ${
                        nodeStatuses[i] === 'done'
                          ? 'border-status-success/30'
                          : nodeStatuses[i] === 'active'
                          ? 'border-primary-500/40'
                          : 'border-tertiary-ink/8'
                      }`} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Result card */}
          <div className={`case-study-card mt-6 p-5 transition-[opacity,translate,border-color] duration-base ease-arrive motion-reduce:translate-y-0 ${
            showResult
              ? 'border-primary-500/30 opacity-100 translate-y-0'
              : 'border-transparent opacity-0 translate-y-4 pointer-events-none'
          }`}>
            <div className="flex items-center gap-2 mb-3">
              <svg viewBox="0 0 16 16" className="w-5 h-5 text-status-success" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 8l3.5 3.5L13 5" />
              </svg>
              <span className="font-mono text-body-small font-semibold text-status-success">
                {t('projects:proof.result.title')}
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-caption text-tertiary-ink/50">
                  {t(`projects:proof.activities.${activity.key}`)}
                </span>
                <span className="font-mono text-caption text-tertiary-ink/60">
                  {activity.unit === 'seconds'
                    ? t('projects:proof.result.seconds', { count: activity.count })
                    : t('projects:proof.result.reps', { count: activity.count })}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-caption text-secondary-300 font-semibold">
                  {t('projects:proof.result.physioPoints', { count: pointsFor(activity) })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {screenshots.length > 0 && (
        <div className="mt-10">
          <GalleryVariant images={screenshots} variant={settings.galleryStyle} alt={content.title} />
        </div>
      )}
    </Arrive>
  )
}
