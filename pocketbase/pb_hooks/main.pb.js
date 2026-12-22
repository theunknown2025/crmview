/// <reference path="../pb_data/types.d.ts" />

/**
 * Enforce max 4 modules per formation group on dispatching create.
 */
onRecordCreateRequest((e) => {
  const groupId = e.record.get('group_id')
  if (!groupId) {
    e.next()
    return
  }

  const existing = $app.findRecordsByFilter(
    'dispatchings',
    `group_id = "${groupId}"`,
    '',
    5,
    0,
  )

  if (existing.length >= 4) {
    throw new BadRequestError('Maximum 4 modules par groupe.')
  }

  e.next()
}, 'dispatchings')

/**
 * Hard-lock approved CRM against non-admin mutations.
 * TPME lists are owned by the prestataire and can be edited/deleted freely.
 *
 * Note: this function is the handler itself (passed by reference), so isolation OK.
 */
function guardApprovedCrm(e) {
  const status = e.record.get('status')
  const auth = e.requestInfo().auth
  const role = auth ? auth.get('role') : ''

  if (status === 'approved' && role !== 'admin') {
    throw new ForbiddenError('Enregistrement approuvé : modification / suppression interdite.')
  }

  e.next()
}

onRecordUpdateRequest(guardApprovedCrm, 'crm_lifecycles')
onRecordDeleteRequest(guardApprovedCrm, 'crm_lifecycles')

/* -------------------------------------------------------------------------- */
/* Admin ICE Vérificateur — helpers live in ice_verify_utils.js (require)   */
/* -------------------------------------------------------------------------- */

// Ensure verified collections are present in the app cache after migrate.
onBootstrap((e) => {
  e.next()
  try {
    $app.findCollectionByNameOrId('verified_ice_lists')
    $app.findCollectionByNameOrId('verified_ice_rows')
  } catch (err) {
    $app.logger().error(
      'verified ICE collections missing — restart after migrations or run setup-collections.mjs',
      'error',
      String(err),
    )
  }
})

routerAdd('GET', '/api/beatriz/verified-ping', (e) => {
  try {
    const lists = $app.findCollectionByNameOrId('verified_ice_lists')
    const rows = $app.findCollectionByNameOrId('verified_ice_rows')
    return e.json(200, {
      ok: true,
      lists: lists.name,
      rows: rows.name,
    })
  } catch (err) {
    return e.json(500, { ok: false, error: String(err) })
  }
})

routerAdd(
  'POST',
  '/api/beatriz/ice-verify',
  (e) => {
    const iceUtils = require(`${__hooks}/ice_verify_utils.js`)
    try {
      iceUtils.requireAdminAuth(e)

      const body = iceUtils.readJsonBody(e)
      const ice = iceUtils.normalizeIce(body.ice)
      if (ice.length !== 15) {
        return e.json(400, {
          ok: false,
          error: 'ICE invalide : 15 chiffres attendus.',
          message: 'ICE invalide : 15 chiffres attendus.',
          ice: ice,
        })
      }

      const result = iceUtils.lookupIceAcrossSources(ice)
      return e.json(200, Object.assign({ ok: true }, result))
    } catch (err) {
      const status = iceUtils.errorStatus(err)
      const message = iceUtils.errorMessage(err)
      return e.json(status, { ok: false, error: message, message: message })
    }
  },
  $apis.requireAuth(),
)

routerAdd(
  'POST',
  '/api/beatriz/ice-verify-batch',
  (e) => {
    const iceUtils = require(`${__hooks}/ice_verify_utils.js`)
    try {
      iceUtils.requireAdminAuth(e)

      const body = iceUtils.readJsonBody(e)
      const rawList = iceUtils.asList(body.ices)
      if (rawList.length === 0) {
        return e.json(400, {
          ok: false,
          error: 'Liste ICE vide.',
          message: 'Liste ICE vide.',
        })
      }
      if (rawList.length > 25) {
        return e.json(400, {
          ok: false,
          error: 'Maximum 25 ICE par lot.',
          message: 'Maximum 25 ICE par lot.',
        })
      }

      const results = []
      for (let i = 0; i < rawList.length; i++) {
        const ice = iceUtils.normalizeIce(rawList[i])
        if (ice.length !== 15) {
          results.push({
            ice: ice,
            found: false,
            source: '',
            company: iceUtils.emptyCompany(),
            error: 'ICE invalide : 15 chiffres attendus.',
            attempts: [],
          })
          continue
        }
        results.push(iceUtils.lookupIceAcrossSources(ice))
      }

      return e.json(200, { ok: true, results: results })
    } catch (err) {
      const status = iceUtils.errorStatus(err)
      const message = iceUtils.errorMessage(err)
      $app.logger().error('ice-verify-batch failed', 'error', message)
      return e.json(status, { ok: false, error: message, message: message })
    }
  },
  $apis.requireAuth(),
)
