/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const plannings = app.findCollectionByNameOrId("pbc_724559621")
  const planningDispatching = plannings.fields.getById("relation587576543")
  if (planningDispatching) {
    planningDispatching.cascadeDelete = true
  }
  app.save(plannings)

  const attendances = app.findCollectionByNameOrId("pbc_1822076064")
  const attendanceMember = attendances.fields.getById("relation1972884478")
  if (attendanceMember) {
    attendanceMember.cascadeDelete = true
  }
  attendances.deleteRule = '@request.auth.role = "admin" || @request.auth.role = "prestataire"'
  app.save(attendances)
}, (app) => {
  const plannings = app.findCollectionByNameOrId("pbc_724559621")
  const planningDispatching = plannings.fields.getById("relation587576543")
  if (planningDispatching) {
    planningDispatching.cascadeDelete = false
  }
  app.save(plannings)

  const attendances = app.findCollectionByNameOrId("pbc_1822076064")
  const attendanceMember = attendances.fields.getById("relation1972884478")
  if (attendanceMember) {
    attendanceMember.cascadeDelete = false
  }
  attendances.deleteRule = '@request.auth.role = "admin"'
  app.save(attendances)
})
