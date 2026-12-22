/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId('verified_ice_rows')
  collection.fields.addAt(
    collection.fields.length,
    new Field({
      name: 'forme_juridique',
      type: 'text',
      required: false,
    }),
  )
  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId('verified_ice_rows')
  collection.fields.removeByName('forme_juridique')
  return app.save(collection)
})
