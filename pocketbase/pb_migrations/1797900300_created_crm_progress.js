/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    id: 'pbc_crm_progress_01',
    name: 'crm_progress',
    type: 'base',
    system: false,
    listRule:
      '@request.auth.id != "" && (@request.auth.role = "admin" || prestataire_id = @request.auth.prestataire_id)',
    viewRule:
      '@request.auth.id != "" && (@request.auth.role = "admin" || prestataire_id = @request.auth.prestataire_id)',
    createRule:
      '@request.auth.role = "prestataire" && @request.body.prestataire_id = @request.auth.prestataire_id',
    updateRule:
      '@request.auth.id != "" && (@request.auth.role = "admin" || prestataire_id = @request.auth.prestataire_id)',
    deleteRule:
      '@request.auth.id != "" && (@request.auth.role = "admin" || prestataire_id = @request.auth.prestataire_id)',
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
        name: 'prestataire_id',
        type: 'relation',
        required: true,
        collectionId: 'pbc_2706287177',
        maxSelect: 1,
        cascadeDelete: false,
      },
      {
        name: 'group_id',
        type: 'relation',
        required: true,
        collectionId: 'pbc_3457911256',
        maxSelect: 1,
        cascadeDelete: true,
      },
      {
        name: 'crm_id',
        type: 'relation',
        required: true,
        collectionId: 'pbc_3063158929',
        maxSelect: 1,
        cascadeDelete: true,
      },
      {
        name: 'total_cells',
        type: 'number',
        required: true,
      },
      {
        name: 'achieved_cells',
        type: 'number',
        required: true,
      },
      {
        name: 'percent',
        type: 'number',
        required: true,
      },
      {
        name: 'saved_by',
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

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId('pbc_crm_progress_01')
  return app.delete(collection)
})
