/**
 * Bootstrap PocketBase collections + security rules.
 * Usage:
 *   node setup-collections.mjs --url http://127.0.0.1:8090 --email ADMIN --password PASS
 */
import PocketBase from 'pocketbase'

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith('--')) acc.push([cur.slice(2), arr[i + 1]])
    return acc
  }, []),
)

const url = args.url || 'http://127.0.0.1:8090'
const email = args.email
const password = args.password

if (!email || !password) {
  console.error('Required: --email and --password (PocketBase superuser)')
  process.exit(1)
}

const pb = new PocketBase(url)

function rulePrestataireOwn(field = 'prestataire_id') {
  return `@request.auth.id != "" && (@request.auth.role = "admin" || ${field} = @request.auth.prestataire_id)`
}

function fieldByName(fields, name) {
  return fields.find((f) => f.name === name)
}

function withAutodates(fields) {
  const names = new Set(fields.map((f) => f.name))
  const out = [...fields]
  if (!names.has('created')) {
    out.push({ name: 'created', type: 'autodate', onCreate: true, onUpdate: false })
  }
  if (!names.has('updated')) {
    out.push({ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true })
  }
  return out
}

async function ensureCollection(payload) {
  const fields = withAutodates(payload.fields || [])
  try {
    const existing = await pb.collections.getOne(payload.name)
    console.log(`~ update ${payload.name}`)
    // Keep existing field ids when names match
    const mergedFields = fields.map((f) => {
      const prev = fieldByName(existing.fields || [], f.name)
      return prev ? { ...f, id: prev.id } : f
    })
    // Preserve system fields not listed in payload
    const systemKeep = (existing.fields || []).filter(
      (f) =>
        ['id'].includes(f.name) && !mergedFields.some((m) => m.name === f.name),
    )
    return await pb.collections.update(existing.id, {
      ...payload,
      fields: [...systemKeep, ...mergedFields],
    })
  } catch (err) {
    if (err?.status === 404) {
      console.log(`+ create ${payload.name}`)
      return await pb.collections.create({ ...payload, fields })
    }
    console.error(`Failed on ${payload.name}:`, JSON.stringify(err?.response ?? err, null, 2))
    throw err
  }
}

async function main() {
  await pb.collection('_superusers').authWithPassword(email, password)
  console.log('Authentifié superuser')

  // 1) Prestataires first (needed for users.prestataire_id relation)
  const prestataires = await ensureCollection({
    name: 'prestataires',
    type: 'base',
    fields: [
      { name: 'nom', type: 'text', required: true },
      { name: 'email', type: 'email', required: true },
      { name: 'status', type: 'select', required: true, maxSelect: 1, values: ['active', 'inactive'] },
    ],
    listRule: '@request.auth.role = "admin"',
    viewRule:
      '@request.auth.role = "admin" || (@request.auth.role = "prestataire" && id = @request.auth.prestataire_id)',
    createRule: '@request.auth.role = "admin"',
    updateRule: '@request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
  })

  // 2) Extend users auth collection
  const users = await pb.collections.getOne('users')
  const customNames = ['role', 'nom', 'prenom', 'prestataire_id', 'active']
  const baseFields = users.fields.filter((f) => !customNames.includes(f.name))

  const roleField = fieldByName(users.fields, 'role')
  const nomField = fieldByName(users.fields, 'nom')
  const prenomField = fieldByName(users.fields, 'prenom')
  const prestataireField = fieldByName(users.fields, 'prestataire_id')
  const activeField = fieldByName(users.fields, 'active')

  console.log('~ update users')
  await pb.collections.update(users.id, {
    fields: [
      ...baseFields,
      {
        ...(roleField || {}),
        name: 'role',
        type: 'select',
        required: false,
        maxSelect: 1,
        values: ['admin', 'prestataire', 'formateur'],
      },
      { ...(nomField || {}), name: 'nom', type: 'text', required: false },
      { ...(prenomField || {}), name: 'prenom', type: 'text', required: false },
      {
        ...(prestataireField || {}),
        name: 'prestataire_id',
        type: 'relation',
        required: false,
        collectionId: prestataires.id,
        maxSelect: 1,
        cascadeDelete: false,
      },
      { ...(activeField || {}), name: 'active', type: 'bool', required: false },
    ],
    listRule:
      '@request.auth.id != "" && (@request.auth.role = "admin" || (@request.auth.role = "prestataire" && prestataire_id = @request.auth.prestataire_id) || id = @request.auth.id)',
    viewRule:
      '@request.auth.id != "" && (@request.auth.role = "admin" || (@request.auth.role = "prestataire" && prestataire_id = @request.auth.prestataire_id) || id = @request.auth.id)',
    createRule:
      '@request.auth.id != "" && (@request.auth.role = "admin" || (@request.auth.role = "prestataire" && @request.body.role = "formateur" && @request.body.prestataire_id = @request.auth.prestataire_id))',
    updateRule: '@request.auth.role = "admin" || id = @request.auth.id',
    deleteRule: '@request.auth.role = "admin"',
  })

  const crm = await ensureCollection({
    name: 'crm_lifecycles',
    type: 'base',
    fields: [
      { name: 'prestataire_id', type: 'relation', required: true, collectionId: prestataires.id, maxSelect: 1 },
      { name: 'name', type: 'text', required: true },
      { name: 'description', type: 'text', required: false },
      {
        name: 'status',
        type: 'select',
        required: true,
        maxSelect: 1,
        values: ['draft', 'pending', 'approved', 'rejected'],
      },
      { name: 'approved_at', type: 'date', required: false },
      { name: 'approved_by', type: 'relation', required: false, collectionId: users.id, maxSelect: 1 },
    ],
    listRule: rulePrestataireOwn(),
    viewRule: rulePrestataireOwn(),
    createRule:
      '@request.auth.role = "prestataire" && @request.body.prestataire_id = @request.auth.prestataire_id',
    updateRule:
      '@request.auth.role = "admin" || (@request.auth.role = "prestataire" && prestataire_id = @request.auth.prestataire_id && status != "approved")',
    deleteRule:
      '@request.auth.role = "admin" || (@request.auth.role = "prestataire" && prestataire_id = @request.auth.prestataire_id && status != "approved")',
  })

  const crmSteps = await ensureCollection({
    name: 'crm_steps',
    type: 'base',
    fields: [
      {
        name: 'lifecycle_id',
        type: 'relation',
        required: true,
        collectionId: crm.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      { name: 'name', type: 'text', required: true },
      { name: 'description', type: 'text', required: false },
      { name: 'status_options', type: 'json', required: false },
      { name: 'order', type: 'number', required: true },
    ],
    listRule: '@request.auth.id != ""',
    viewRule: '@request.auth.id != ""',
    createRule: '@request.auth.role = "prestataire" || @request.auth.role = "admin"',
    updateRule: '@request.auth.role = "admin" || @request.auth.role = "prestataire"',
    deleteRule: '@request.auth.role = "admin" || @request.auth.role = "prestataire"',
  })

  await ensureCollection({
    name: 'crm_substeps',
    type: 'base',
    fields: [
      {
        name: 'step_id',
        type: 'relation',
        required: true,
        collectionId: crmSteps.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      { name: 'name', type: 'text', required: true },
      { name: 'order', type: 'number', required: true },
    ],
    listRule: '@request.auth.id != ""',
    viewRule: '@request.auth.id != ""',
    createRule: '@request.auth.role = "prestataire" || @request.auth.role = "admin"',
    updateRule: '@request.auth.role = "admin" || @request.auth.role = "prestataire"',
    deleteRule: '@request.auth.role = "admin" || @request.auth.role = "prestataire"',
  })

  const tpmeLists = await ensureCollection({
    name: 'tpme_lists',
    type: 'base',
    fields: [
      { name: 'prestataire_id', type: 'relation', required: true, collectionId: prestataires.id, maxSelect: 1 },
      { name: 'name', type: 'text', required: true },
      {
        name: 'status',
        type: 'select',
        required: true,
        maxSelect: 1,
        values: ['draft', 'pending', 'approved', 'rejected'],
      },
      { name: 'approved_at', type: 'date', required: false },
    ],
    listRule: rulePrestataireOwn(),
    viewRule: rulePrestataireOwn(),
    createRule:
      '@request.auth.role = "prestataire" && @request.body.prestataire_id = @request.auth.prestataire_id',
    updateRule: '@request.auth.role = "admin" || (@request.auth.role = "prestataire" && prestataire_id = @request.auth.prestataire_id)',
    deleteRule: '@request.auth.role = "admin" || (@request.auth.role = "prestataire" && prestataire_id = @request.auth.prestataire_id)',
  })

  const tpmes = await ensureCollection({
    name: 'tpmes',
    type: 'base',
    fields: [
      {
        name: 'list_id',
        type: 'relation',
        required: true,
        collectionId: tpmeLists.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      { name: 'prestataire_id', type: 'relation', required: true, collectionId: prestataires.id, maxSelect: 1 },
      { name: 'code', type: 'text', required: false },
      { name: 'nom_entreprise', type: 'text', required: true },
      { name: 'ice', type: 'text', required: true },
      { name: 'secteur', type: 'text', required: false },
      { name: 'forme_juridique', type: 'text', required: false },
      { name: 'province', type: 'text', required: false },
      { name: 'tribunal', type: 'text', required: false },
      { name: 'tel', type: 'text', required: false },
      { name: 'email', type: 'email', required: false },
    ],
    listRule: rulePrestataireOwn(),
    viewRule: rulePrestataireOwn(),
    createRule:
      '@request.auth.role = "prestataire" && @request.body.prestataire_id = @request.auth.prestataire_id',
    updateRule: '@request.auth.role = "admin" || @request.auth.role = "prestataire"',
    deleteRule: '@request.auth.role = "admin" || @request.auth.role = "prestataire"',
  })

  await ensureCollection({
    name: 'tpme_step_status',
    type: 'base',
    fields: [
      {
        name: 'tpme_id',
        type: 'relation',
        required: true,
        collectionId: tpmes.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      { name: 'step_id', type: 'relation', required: true, collectionId: crmSteps.id, maxSelect: 1 },
      { name: 'substep_id', type: 'text', required: false },
      { name: 'status', type: 'text', required: true },
      { name: 'updated_by', type: 'relation', required: false, collectionId: users.id, maxSelect: 1 },
    ],
    listRule: '@request.auth.id != ""',
    viewRule: '@request.auth.id != ""',
    createRule: '@request.auth.role = "prestataire" || @request.auth.role = "admin"',
    updateRule: '@request.auth.role = "prestataire" || @request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
  })

  const groups = await ensureCollection({
    name: 'formation_groups',
    type: 'base',
    fields: [
      { name: 'prestataire_id', type: 'relation', required: true, collectionId: prestataires.id, maxSelect: 1 },
      { name: 'name', type: 'text', required: true },
    ],
    listRule: rulePrestataireOwn(),
    viewRule: rulePrestataireOwn(),
    createRule:
      '@request.auth.role = "prestataire" && @request.body.prestataire_id = @request.auth.prestataire_id',
    updateRule: rulePrestataireOwn(),
    deleteRule: rulePrestataireOwn(),
  })

  const members = await ensureCollection({
    name: 'group_members',
    type: 'base',
    fields: [
      {
        name: 'group_id',
        type: 'relation',
        required: true,
        collectionId: groups.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      { name: 'nom_entreprise', type: 'text', required: true },
      { name: 'ice', type: 'text', required: true },
      { name: 'tel', type: 'text', required: true },
      { name: 'code', type: 'text', required: false },
      { name: 'secteur', type: 'text', required: false },
      { name: 'forme_juridique', type: 'text', required: false },
      { name: 'province', type: 'text', required: false },
      { name: 'tribunal', type: 'text', required: false },
    ],
    listRule: '@request.auth.id != ""',
    viewRule: '@request.auth.id != ""',
    createRule: '@request.auth.role = "prestataire" || @request.auth.role = "admin"',
    updateRule: '@request.auth.role = "prestataire" || @request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "prestataire" || @request.auth.role = "admin"',
  })

  const modules = await ensureCollection({
    name: 'modules',
    type: 'base',
    fields: [
      { name: 'prestataire_id', type: 'relation', required: true, collectionId: prestataires.id, maxSelect: 1 },
      { name: 'name', type: 'text', required: true },
      { name: 'description', type: 'text', required: true },
    ],
    listRule: rulePrestataireOwn(),
    viewRule: rulePrestataireOwn(),
    createRule:
      '@request.auth.role = "prestataire" && @request.body.prestataire_id = @request.auth.prestataire_id',
    updateRule: rulePrestataireOwn(),
    deleteRule: rulePrestataireOwn(),
  })

  const dispatchings = await ensureCollection({
    name: 'dispatchings',
    type: 'base',
    fields: [
      {
        name: 'group_id',
        type: 'relation',
        required: true,
        collectionId: groups.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      { name: 'module_id', type: 'relation', required: true, collectionId: modules.id, maxSelect: 1 },
      { name: 'order', type: 'number', required: true },
    ],
    listRule: '@request.auth.id != ""',
    viewRule: '@request.auth.id != ""',
    createRule: '@request.auth.role = "prestataire" || @request.auth.role = "admin"',
    updateRule: '@request.auth.role = "prestataire" || @request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "prestataire" || @request.auth.role = "admin"',
  })

  const plannings = await ensureCollection({
    name: 'plannings',
    type: 'base',
    fields: [
      {
        name: 'dispatching_id',
        type: 'relation',
        required: true,
        collectionId: dispatchings.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      { name: 'prestataire_id', type: 'relation', required: true, collectionId: prestataires.id, maxSelect: 1 },
      { name: 'date', type: 'date', required: true },
      { name: 'start_time', type: 'text', required: true },
      { name: 'end_time', type: 'text', required: true },
      { name: 'location', type: 'text', required: false },
    ],
    listRule: rulePrestataireOwn(),
    viewRule: rulePrestataireOwn(),
    createRule:
      '@request.auth.role = "prestataire" && @request.body.prestataire_id = @request.auth.prestataire_id',
    updateRule: rulePrestataireOwn(),
    deleteRule: rulePrestataireOwn(),
  })

  await ensureCollection({
    name: 'attendances',
    type: 'base',
    fields: [
      {
        name: 'planning_id',
        type: 'relation',
        required: true,
        collectionId: plannings.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      {
        name: 'member_id',
        type: 'relation',
        required: true,
        collectionId: members.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      { name: 'present', type: 'bool', required: true },
      { name: 'marked_at', type: 'date', required: false },
      { name: 'marked_by', type: 'relation', required: false, collectionId: users.id, maxSelect: 1 },
    ],
    listRule: '@request.auth.id != ""',
    viewRule: '@request.auth.id != ""',
    createRule:
      '@request.auth.role = "prestataire" || @request.auth.role = "formateur" || @request.auth.role = "admin"',
    updateRule:
      '@request.auth.role = "prestataire" || @request.auth.role = "formateur" || @request.auth.role = "admin"',
    deleteRule:
      '@request.auth.role = "admin" || @request.auth.role = "prestataire"',
  })

  await ensureCollection({
    name: 'attendance_proofs',
    type: 'base',
    fields: [
      {
        name: 'planning_id',
        type: 'relation',
        required: true,
        collectionId: plannings.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      {
        name: 'file',
        type: 'file',
        required: true,
        maxSelect: 1,
        maxSize: 10485760,
        mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
      },
      { name: 'uploaded_by', type: 'relation', required: false, collectionId: users.id, maxSelect: 1 },
    ],
    listRule: '@request.auth.id != ""',
    viewRule: '@request.auth.id != ""',
    createRule:
      '@request.auth.role = "prestataire" || @request.auth.role = "formateur" || @request.auth.role = "admin"',
    updateRule: '@request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
  })

  const elements = await ensureCollection({
    name: 'prestation_elements',
    type: 'base',
    fields: [
      { name: 'prestataire_id', type: 'relation', required: true, collectionId: prestataires.id, maxSelect: 1 },
      { name: 'description', type: 'text', required: true },
      { name: 'deliverable_label', type: 'text', required: true },
      { name: 'deadline', type: 'date', required: false },
      { name: 'order', type: 'number', required: false },
      { name: 'active', type: 'bool', required: false },
    ],
    listRule: rulePrestataireOwn(),
    viewRule: rulePrestataireOwn(),
    createRule: '@request.auth.role = "admin"',
    updateRule: '@request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
  })

  await ensureCollection({
    name: 'prestation_submissions',
    type: 'base',
    fields: [
      { name: 'prestataire_id', type: 'relation', required: true, collectionId: prestataires.id, maxSelect: 1 },
      { name: 'element_id', type: 'relation', required: true, collectionId: elements.id, maxSelect: 1 },
      { name: 'notes', type: 'text', required: false },
      { name: 'file', type: 'file', required: false, maxSelect: 1, maxSize: 20971520 },
      {
        name: 'status',
        type: 'select',
        required: true,
        maxSelect: 1,
        values: ['submitted', 'approved', 'rejected'],
      },
      { name: 'reviewed_by', type: 'relation', required: false, collectionId: users.id, maxSelect: 1 },
      { name: 'reviewed_at', type: 'date', required: false },
      { name: 'admin_comment', type: 'text', required: false },
    ],
    listRule: rulePrestataireOwn(),
    viewRule: rulePrestataireOwn(),
    createRule:
      '@request.auth.role = "prestataire" && @request.body.prestataire_id = @request.auth.prestataire_id',
    updateRule:
      '@request.auth.role = "admin" || (@request.auth.role = "prestataire" && prestataire_id = @request.auth.prestataire_id && status = "submitted")',
    deleteRule: '@request.auth.role = "admin"',
  })

  await ensureCollection({
    name: 'crm_progress',
    type: 'base',
    fields: [
      { name: 'prestataire_id', type: 'relation', required: true, collectionId: prestataires.id, maxSelect: 1 },
      {
        name: 'group_id',
        type: 'relation',
        required: true,
        collectionId: groups.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      {
        name: 'crm_id',
        type: 'relation',
        required: true,
        collectionId: crm.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      { name: 'total_cells', type: 'number', required: true },
      { name: 'achieved_cells', type: 'number', required: true },
      { name: 'percent', type: 'number', required: true },
      { name: 'step_progress', type: 'json', required: false },
      { name: 'saved_by', type: 'relation', required: false, collectionId: users.id, maxSelect: 1 },
    ],
    listRule: rulePrestataireOwn(),
    viewRule: rulePrestataireOwn(),
    createRule:
      '@request.auth.role = "prestataire" && @request.body.prestataire_id = @request.auth.prestataire_id',
    updateRule: rulePrestataireOwn(),
    deleteRule: rulePrestataireOwn(),
  })


  // Verified ICE lists (admin Vérificateur)
  const verifiedLists = await ensureCollection({
    name: 'verified_ice_lists',
    type: 'base',
    fields: [
      { name: 'name', type: 'text', required: true },
      { name: 'description', type: 'text', required: false },
      { name: 'created_by', type: 'relation', required: false, collectionId: users.id, maxSelect: 1 },
      { name: 'excel_columns', type: 'json', required: false },
    ],
    listRule: '@request.auth.role = "admin"',
    viewRule: '@request.auth.role = "admin"',
    createRule: '@request.auth.role = "admin"',
    updateRule: '@request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
  })

  await ensureCollection({
    name: 'verified_ice_rows',
    type: 'base',
    fields: [
      {
        name: 'list_id',
        type: 'relation',
        required: true,
        collectionId: verifiedLists.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      { name: 'ice', type: 'text', required: true },
      { name: 'nom', type: 'text', required: false },
      { name: 'status', type: 'text', required: false },
      { name: 'province', type: 'text', required: false },
      { name: 'tribunal', type: 'text', required: false },
      { name: 'activite', type: 'text', required: false },
      { name: 'forme_juridique', type: 'text', required: false },
      { name: 'source', type: 'text', required: false },
      { name: 'found', type: 'bool', required: false },
      {
        name: 'status_inscription',
        type: 'select',
        required: false,
        maxSelect: 1,
        values: ['valide', 'rejete', 'reserve'],
      },
      { name: 'excel_data', type: 'json', required: false },
    ],
    listRule: '@request.auth.role = "admin"',
    viewRule: '@request.auth.role = "admin"',
    createRule: '@request.auth.role = "admin"',
    updateRule: '@request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
    indexes: [
      'CREATE UNIQUE INDEX `idx_verified_ice_list_ice` ON `verified_ice_rows` (`list_id`, `ice`)',
    ],
  })

  // Ensure at least one app admin user exists (reuse first users record if present)
  const existingUsers = await pb.collection('users').getList(1, 1)
  if (existingUsers.totalItems === 0) {
    console.log('+ create app admin user (même email que le superuser)')
    await pb.collection('users').create({
      email,
      emailVisibility: true,
      password,
      passwordConfirm: password,
      role: 'admin',
      nom: 'Admin',
      prenom: 'Beatriz',
      active: true,
    })
  } else {
    const first = existingUsers.items[0]
    if (!first.role) {
      await pb.collection('users').update(first.id, {
        role: 'admin',
        nom: first.nom || 'Admin',
        prenom: first.prenom || 'Beatriz',
        active: true,
      })
      console.log(`~ user ${first.email} promu role=admin`)
    }
  }

  console.log('\nCollections prêtes.')
  console.log('Connectez-vous au frontend avec un user role=admin (collection users).')
}

main().catch((err) => {
  console.error(err?.response ? JSON.stringify(err.response, null, 2) : err)
  process.exit(1)
})
