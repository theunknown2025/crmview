/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const lists = app.findCollectionByNameOrId('verified_ice_lists')
  lists.fields.addAt(
    lists.fields.length,
    new Field({
      name: 'excel_columns',
      type: 'json',
      required: false,
      maxSize: 0,
    }),
  )
  app.save(lists)

  const rows = app.findCollectionByNameOrId('verified_ice_rows')
  rows.fields.addAt(
    rows.fields.length,
    new Field({
      name: 'excel_data',
      type: 'json',
      required: false,
      maxSize: 0,
    }),
  )
  return app.save(rows)
}, (app) => {
  const lists = app.findCollectionByNameOrId('verified_ice_lists')
  lists.fields.removeByName('excel_columns')
  app.save(lists)

  const rows = app.findCollectionByNameOrId('verified_ice_rows')
  rows.fields.removeByName('excel_data')
  return app.save(rows)
})
