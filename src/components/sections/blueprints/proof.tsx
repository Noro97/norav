import { useTranslation } from 'react-i18next'
import { demoBlock, demoCode } from '../demo/DemoFrame'
import { ACTION, Dot, OUTLINE, WindowBar, Words } from './kit'
import { ACTIVITIES, CHIP, DEMO_CARD, LIVENESS_CHALLENGES, PANEL, PIPELINE_NODES, PROOF_ACTION, PROOF_NODE, PROOF_RIGHT } from './layout'

/** The proof demo as it opens, before a run: the controls on the left, the six steps on the right. */
export function ProofBlueprint() {
  const { t } = useTranslation(['projects', 'common'])
  const first = ACTIVITIES[0]!

  return (
    <div className={DEMO_CARD}>
      <div className={PANEL}>
        <WindowBar name={t('projects:proof.windowLabel')} />

        <div>
          <Words className="type-label block mb-2">{t('projects:proof.labels.activity')}</Words>
          <div className="flex flex-wrap gap-2">
            {ACTIVITIES.map((activity) => (
              <span key={activity.key} className={`${CHIP} ${OUTLINE}`}>
                <Words className="mr-1.5">{activity.icon}</Words>
                <Words>{t(`projects:proof.activities.${activity.key}`)}</Words>
              </span>
            ))}
          </div>
        </div>

        <div className="case-study-card flex items-center gap-3 px-4 py-3">
          <Dot className="w-2 h-2 shrink-0" />
          <div>
            <Words className="font-mono text-caption block">{t('projects:proof.liveness.title')}</Words>
            <Words className="font-mono text-body-small">{t(`projects:proof.liveness.${LIVENESS_CHALLENGES[0]}`)}</Words>
          </div>
        </div>

        <span className={`${PROOF_ACTION} ${ACTION}`}>
          <Dot className="w-2.5 h-2.5" />
          <Words>{t('projects:proof.button.start')}</Words>
        </span>

        <div className="grid grid-cols-2 gap-3">
          {[
            { value: '+0', label: t('projects:proof.metrics.points') },
            { value: '0d', label: t('projects:proof.metrics.streak') },
          ].map((metric) => (
            <div key={metric.value} className="case-study-card p-3 text-center">
              <Words className="block text-heading-small font-black font-mono">{metric.value}</Words>
              <Words className="block text-caption font-mono mt-1">{metric.label}</Words>
            </div>
          ))}
        </div>
        <Words className="block text-caption font-mono">{t('projects:proof.simulated')}</Words>

        {/* The run's log, empty until a run. */}
        <div />
      </div>

      <div className={PROOF_RIGHT}>
        <div className="flex items-center gap-2 mb-6">
          <Dot />
          <Words className="font-mono text-caption">{t('projects:proof.pipeline.title')}</Words>
        </div>

        {PIPELINE_NODES.map((node, i) => (
          <div key={node.key}>
            <div className={`${PROOF_NODE} ${OUTLINE}`}>
              <span className="w-8 h-8 shrink-0 rounded-md bg-tertiary-ink/5" />
              <Words className="font-mono text-body-small">{t(`projects:${node.nodeKey}`)}</Words>
              <Dot className="ml-auto w-3 h-3 shrink-0" />
            </div>
            {i < PIPELINE_NODES.length - 1 && (
              <div className="flex justify-center py-0.5">
                <div className="h-4 border-l-2 border-dashed border-tertiary-ink/8" />
              </div>
            )}
          </div>
        ))}

        {/* Where the result lands after a run: the demo keeps its room, unseen, and so does this. */}
        <div className="case-study-card mt-6 p-5 invisible">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-5 h-5" />
            <span className="font-mono text-body-small font-semibold">{t('projects:proof.result.title')}</span>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between font-mono text-caption">
              <span>{t(`projects:proof.activities.${first.key}`)}</span>
              <span>{t('projects:proof.result.reps', { count: first.count })}</span>
            </div>
            <div className="font-mono text-caption font-semibold">
              {t('projects:proof.result.physioPoints', { count: first.pointsPerUnit * first.count })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export const ProofDemo = demoBlock('proof', demoCode(() => import('../ProofWidget'), 'ProofWidget'), ProofBlueprint)
