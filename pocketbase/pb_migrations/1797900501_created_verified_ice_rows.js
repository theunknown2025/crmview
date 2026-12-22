/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    id: 'pbc_verified_rows01',
    name: 'verified_ice_rows',
    type: 'base',
    system: false,
    listRule: '@request.auth.role = "admin"',
    viewRule: '@request.auth.role = "admin"',
    createRule: '@request.auth.role = "admin"',
    updateRule: '@request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
    indexes: [
      'CREATE UNIQUE INDEX idx_verified_ice_list_ice ON verified_ice_rows (list_id, ice)',
    ],
    fields: [
      {
        name: 'id',
        type: 'text',
        required: true,
        primaryKey: true,
        system: true,
        autogeneratePattern: '[a-z0-9]{15}',
        min: 15,
        max: 15,
        pattern: '^[a-z0-9]+$',
      },
      {
        name: 'list_id',
        type: 'relation',
        required: true,
        collectionId: 'pbc_verified_lists01',
        maxSelect: 1,
        cascadeDelete: true,
      },
      {
        name: 'ice',
        type: 'text',
        required: true,
      },
      {
        name: 'nom',
        type: 'text',
        required: false,
      },
      {
        name: 'status',
        type: 'text',
        required: false,
      },
      {
        name: 'province',
        type: 'text',
        required: false,
      },
      {
        name: 'tribunal',
        type: 'text',
        required: false,
      },
      {
        name: 'activite',
        type: 'text',
        required: false,
      },
      {
        name: 'source',
        type: 'text',
        required: false,
      },
      {
        name: 'found',
        type: 'bool',
        required: false,
      },
      {
        name: 'created',
        type: 'autodate',
        onCreate: true,
        onUpdate: false,
      },
      {
        name: 'updated',
        type: 'autodate',
        onCreate: true,
        onUpdate: true,
      },
    ],
  })

  app.save(collection)
}, (app) => {
  try {
    app.delete(app.findCollectionByNameOrId('verified_ice_rows'))
  } catch (_) {}
})
