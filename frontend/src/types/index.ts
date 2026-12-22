export type UserRole = 'admin' | 'prestataire' | 'formateur'

export type ApprovalStatus = 'draft' | 'pending' | 'approved' | 'rejected'

export interface AppUser {
  id: string
  email: string
  nom: string
  prenom: string
  role: UserRole
  prestataire_id?: string
  active: boolean
}

export interface Prestataire {
  id: string
  nom: string
  email: string
  status: 'active' | 'inactive'
  created: string
  updated: string
}

export interface CrmLifecycle {
  id: string
  prestataire_id: string
  name: string
  description?: string
  status: ApprovalStatus
  approved_at?: string
  approved_by?: string
  expand?: {
    crm_steps_via_lifecycle_id?: CrmStep[]
  }
  created: string
  updated: string
}

export interface CrmStep {
  id: string
  lifecycle_id: string
  name: string
  description?: string
  /** Custom statuses defined for this step by the prestataire */
  status_options?: string[] | null
  order: number
  expand?: {
    crm_substeps_via_step_id?: CrmSubstep[]
  }
}

export interface CrmSubstep {
  id: string
  step_id: string
  name: string
  order: number
}

export interface TpmeList {
  id: string
  prestataire_id: string
  name: string
  status: ApprovalStatus
  approved_at?: string
  created: string
  updated: string
}

export interface Tpme {
  id: string
  list_id: string
  prestataire_id: string
  /** Business / sheet ID shown as "ID" */
  code?: string
  nom_entreprise: string
  ice: string
  secteur?: string
  forme_juridique?: string
  province?: string
  tribunal?: string
  tel?: string
  email?: string
}

export interface TpmeStepStatus {
  id: string
  tpme_id: string
  step_id: string
  substep_id?: string
  status: string
  updated_by?: string
}

export interface FormationGroup {
  id: string
  prestataire_id: string
  name: string
  created: string
}

export interface GroupMember {
  id: string
  group_id: string
  nom_entreprise: string
  ice: string
  tel: string
  code?: string
  secteur?: string
  forme_juridique?: string
  province?: string
  tribunal?: string
}

export interface Module {
  id: string
  prestataire_id: string
  name: string
  description: string
}

export interface Dispatching {
  id: string
  group_id: string
  module_id: string
  order: number
  expand?: {
    group_id?: FormationGroup
    module_id?: Module
  }
}

export interface Planning {
  id: string
  dispatching_id: string
  prestataire_id: string
  date: string
  start_time: string
  end_time: string
  location?: string
  expand?: {
    dispatching_id?: Dispatching
  }
}

export interface Attendance {
  id: string
  planning_id: string
  member_id: string
  present: boolean
  marked_at?: string
  marked_by?: string
}

export interface AttendanceProof {
  id: string
  planning_id: string
  file: string
  uploaded_by?: string
}

export interface PrestationElement {
  id: string
  prestataire_id: string
  description: string
  deliverable_label: string
  deadline?: string
  order?: number
  active: boolean
  created?: string
  expand?: {
    prestataire_id?: Prestataire
  }
}

export interface CrmStepProgress {
  step_id: string
  step_name: string
  order: number
  total: number
  achieved: number
  percent: number
}

export interface CrmProgress {
  id: string
  prestataire_id: string
  group_id: string
  crm_id: string
  total_cells: number
  achieved_cells: number
  percent: number
  step_progress?: CrmStepProgress[]
  saved_by?: string
  created: string
  updated: string
  expand?: {
    group_id?: FormationGroup
    crm_id?: CrmLifecycle
  }
}

export interface PrestationSubmission {
  id: string
  prestataire_id: string
  element_id: string
  notes?: string
  file?: string
  status: 'submitted' | 'approved' | 'rejected'
  reviewed_by?: string
  reviewed_at?: string
  admin_comment?: string
  expand?: {
    element_id?: PrestationElement
  }
}

export interface VerifiedIceList {
  id: string
  name: string
  description?: string
  created_by?: string
  excel_columns?: string[] | string | null
  created: string
  updated: string
}

export type InscriptionStatus = 'valide' | 'rejete' | 'reserve'

export interface VerifiedIceRow {
  id: string
  list_id: string
  ice: string
  nom?: string
  status?: string
  province?: string
  tribunal?: string
  activite?: string
  forme_juridique?: string
  source?: string
  found?: boolean
  status_inscription?: InscriptionStatus | ''
  excel_data?: Record<string, string> | string | null
  created?: string
  updated?: string
}
