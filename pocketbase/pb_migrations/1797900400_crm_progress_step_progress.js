/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId('pbc_crm_progress_01')

  collection.fields.addAt(7, new Field({
    help: 'Snapshot of progress per CRM step at save time',
    hidden: false,
    id: 'json_crm_step_progress_01',
    maxSize: 0,
    name: 'step_progress',
    presentable: false,
    required: false,
    system: false,
    type: 'json',
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId('pbc_crm_progress_01')
  collection.fields.removeById('json_crm_step_progress_01')
  return app.save(collection)
})
