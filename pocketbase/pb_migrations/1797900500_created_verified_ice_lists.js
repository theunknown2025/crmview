/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    id: 'pbc_verified_lists01',
    name: 'verified_ice_lists',
    type: 'base',
    system: false,
    listRule: '@request.auth.role = "admin"',
    viewRule: '@request.auth.role = "admin"',
    createRule: '@request.auth.role = "admin"',
    updateRule: '@request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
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
        name: 'name',
        type: 'text',
        required: true,
      },
      {
        name: 'description',
        type: 'text',
        required: false,
      },
      {
        name: 'created_by',
        type: 'relation',
        required: false,
        collectionId: '_pb_users_auth_',
        maxSelect: 1,
        cascadeDelete: false,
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
    app.delete(app.findCollectionByNameOrId('verified_ice_lists'))
  } catch (_) {}
})
