import { useId, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { pb } from '@/lib/pocketbase'

interface DraftStep {
  id: string
  name: string
  statuses: string[]
  draftStatus: string
}

function blankStep(): DraftStep {
  return {
    id: crypto.randomUUID(),
    name: '',
    statuses: [],
    draftStatus: '',
  }
}

function IconPlus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  )
}

function IconTrash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.5 6.5h17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9.5 6.5V4.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.7" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M6.5 6.5 7.4 19.2a1.5 1.5 0 0 0 1.5 1.3h6.2a1.5 1.5 0 0 0 1.5-1.3L17.5 6.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconSave() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 4.5h11.2L19 7.3V19.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-14a1 1 0 0 1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M8 4.5v4.2h7.5V4.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M8 14.5h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function IconSubmit() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.5 11.2 19 4.8l-4.2 14.4-3.4-5.2-5.9-2.8Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="m11.4 14 2.4 4.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function IconButton({
  label,
  onClick,
  tone,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  tone?: 'danger'
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`icon-action${tone === 'danger' ? ' is-danger' : ''}`}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

export function CrmNewPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const stepsLabelId = useId()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [steps, setSteps] = useState<DraftStep[]>(() => [blankStep()])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function updateStep(index: number, patch: Partial<DraftStep>) {
    setSteps((prev) => prev.map((step, i) => (i === index ? { ...step, ...patch } : step)))
  }

  function addStep() {
    setSteps((prev) => [...prev, blankStep()])
  }

  function removeStep(index: number) {
    setSteps((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)))
  }

  function addStatus(index: number, raw?: string) {
    const step = steps[index]
    const value = (raw ?? step.draftStatus).trim()
    if (!value) return
    if (step.statuses.some((status) => status.toLowerCase() === value.toLowerCase())) {
      updateStep(index, { draftStatus: '' })
      return
    }
    updateStep(index, {
      statuses: [...step.statuses, value],
      draftStatus: '',
    })
  }

  function removeStatus(index: number, statusIndex: number) {
    updateStep(index, {
      statuses: steps[index].statuses.filter((_, i) => i !== statusIndex),
    })
  }

  function onStatusKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addStatus(index)
    }
  }

  async function onSubmit(e: FormEvent, asPending: boolean) {
    e.preventDefault()
    if (!user?.prestataire_id) return

    const cleaned = steps
      .map((step) => ({
        name: step.name.trim(),
        statuses: step.statuses.map((status) => status.trim()).filter(Boolean),
      }))
      .filter((step) => step.name)

    if (!name.trim()) {
      setError('Le nom du CRM est obligatoire.')
      return
    }
    if (cleaned.length === 0) {
      setError('Ajoutez au moins une étape.')
      return
    }
    if (cleaned.some((step) => step.statuses.length === 0)) {
      setError('Chaque étape doit avoir au moins un statut.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const lifecycle = await pb.collection('crm_lifecycles').create({
        prestataire_id: user.prestataire_id,
        name: name.trim(),
        description: description.trim(),
        status: asPending ? 'pending' : 'draft',
      })

      for (let i = 0; i < cleaned.length; i++) {
        const step = cleaned[i]
        await pb.collection('crm_steps').create({
          lifecycle_id: lifecycle.id,
          name: step.name,
          status_options: step.statuses,
          order: i + 1,
        })
      }

      navigate('/prestataire/crm')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Nouveau CRM</h1>
          <p>Nom, description, puis les étapes principales avec leurs statuts possibles.</p>
        </div>
      </div>

      <form className="panel stack" onSubmit={(e) => onSubmit(e, false)}>
        {error ? <div className="alert alert-error">{error}</div> : null}

        <div className="form-grid">
          <div className="field">
            <label>Nom CRM</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Cycle TPME 2026"
            />
          </div>
          <div className="field">
            <label>Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Courte description du cycle"
            />
          </div>
        </div>

        <div className="crm-step-section">
          <strong id={stepsLabelId}>Étapes</strong>

          <div className="crm-step-row crm-step-row-head" aria-hidden="true">
            <span />
            <span>Nom de l’étape</span>
            <span>Statuts possibles</span>
            <span />
          </div>

          <div className="crm-step-list" role="list" aria-labelledby={stepsLabelId}>
            {steps.map((step, index) => (
              <div className="crm-step-row" key={step.id} role="listitem">
                <div className="crm-step-index">{index + 1}</div>

                <div className="field">
                  <label className="sr-only" htmlFor={`step-name-${step.id}`}>
                    Nom de l’étape {index + 1}
                  </label>
                  <input
                    id={`step-name-${step.id}`}
                    required
                    value={step.name}
                    onChange={(e) => updateStep(index, { name: e.target.value })}
                    placeholder="Ex. Call"
                  />
                </div>

                <div className="field crm-step-status-field">
                  <label className="sr-only" htmlFor={`step-status-${step.id}`}>
                    Statuts possibles · étape {index + 1}
                  </label>
                  <div className="status-option-list">
                    {step.statuses.map((status, statusIndex) => (
                      <span
                        className={`status-option-chip${statusIndex === 0 ? ' is-default' : ''}`}
                        key={`${status}-${statusIndex}`}
                        title={statusIndex === 0 ? 'Statut par défaut dans le suivi CRM' : undefined}
                      >
                        {status}
                        {statusIndex === 0 ? <em className="status-default-tag">défaut</em> : null}
                        <button
                          type="button"
                          aria-label={`Retirer ${status}`}
                          onClick={() => removeStatus(index, statusIndex)}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="status-option-add">
                    <input
                      id={`step-status-${step.id}`}
                      value={step.draftStatus}
                      onChange={(e) => updateStep(index, { draftStatus: e.target.value })}
                      onKeyDown={(e) => onStatusKeyDown(index, e)}
                      onBlur={() => addStatus(index)}
                      placeholder="Ajouter un statut (Entrée)"
                    />
                  </div>
                </div>

                <div className="crm-step-row-actions">
                  <IconButton label="Ajouter une étape" onClick={addStep}>
                    <IconPlus />
                  </IconButton>
                  {steps.length > 1 ? (
                    <IconButton label="Retirer l’étape" tone="danger" onClick={() => removeStep(index)}>
                      <IconTrash />
                    </IconButton>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          <p className="field-hint">
            Le premier statut de chaque étape est le statut par défaut dans le suivi CRM (PMO).
          </p>
        </div>

        <div className="actions">
          <button className="btn btn-with-icon" type="submit" disabled={busy}>
            <IconSave />
            <span>Enregistrer brouillon</span>
          </button>
          <button
            className="btn btn-accent btn-with-icon"
            type="button"
            disabled={busy}
            onClick={(e) => onSubmit(e as unknown as FormEvent, true)}
          >
            <IconSubmit />
            <span>Soumettre à l’admin</span>
          </button>
        </div>
      </form>
    </div>
  )
}
