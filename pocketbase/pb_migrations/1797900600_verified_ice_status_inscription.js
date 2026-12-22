/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId('verified_ice_rows')

  collection.fields.addAt(
    collection.fields.length,
    new Field({
      name: 'status_inscription',
      type: 'select',
      required: false,
      maxSelect: 1,
      values: ['valide', 'rejete', 'reserve'],
    }),
  )

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId('verified_ice_rows')
  collection.fields.removeByName('status_inscription')
  return app.save(collection)
})
