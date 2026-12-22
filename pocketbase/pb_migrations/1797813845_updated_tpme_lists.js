/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3012016739")

  // update collection data
  unmarshal({
    "deleteRule": "@request.auth.role = \"admin\" || (@request.auth.role = \"prestataire\" && prestataire_id = @request.auth.prestataire_id)",
    "updateRule": "@request.auth.role = \"admin\" || (@request.auth.role = \"prestataire\" && prestataire_id = @request.auth.prestataire_id)"
  }, collection)

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_3012016739")

  // update collection data
  unmarshal({
    "deleteRule": "@request.auth.role = \"admin\" || (@request.auth.role = \"prestataire\" && prestataire_id = @request.auth.prestataire_id && status != \"approved\")",
    "updateRule": "@request.auth.role = \"admin\" || (@request.auth.role = \"prestataire\" && prestataire_id = @request.auth.prestataire_id && status != \"approved\")"
  }, collection)

  return app.save(collection)
})
