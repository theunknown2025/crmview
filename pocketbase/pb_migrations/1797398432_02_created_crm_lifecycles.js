/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": "@request.auth.role = \"prestataire\" && @request.body.prestataire_id = @request.auth.prestataire_id",
    "deleteRule": "@request.auth.role = \"admin\" || (@request.auth.role = \"prestataire\" && prestataire_id = @request.auth.prestataire_id && status != \"approved\")",
    "fields": [
      {
        "autogeneratePattern": "[a-z0-9]{15}",
        "help": "",
        "hidden": false,
        "id": "text3208210256",
        "max": 15,
        "min": 15,
        "name": "id",
        "pattern": "^[a-z0-9]+$",
        "presentable": false,
        "primaryKey": true,
        "required": true,
        "system": true,
        "type": "text"
      },
      {
        "cascadeDelete": false,
        "collectionId": "pbc_2706287177",
        "help": "",
        "hidden": false,
        "id": "relation3191714487",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "prestataire_id",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "text1579384326",
        "max": 0,
        "min": 0,
        "name": "name",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "help": "",
        "hidden": false,
        "id": "select2063623452",
        "maxSelect": 1,
        "name": "status",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "select",
        "values": [
          "draft",
          "pending",
          "approved",
          "rejected"
        ]
      },
      {
        "help": "",
        "hidden": false,
        "id": "date457172035",
        "max": "",
        "min": "",
        "name": "approved_at",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "date"
      },
      {
        "cascadeDelete": false,
        "collectionId": "_pb_users_auth_",
        "help": "",
        "hidden": false,
        "id": "relation1319357245",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "approved_by",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "relation"
      }
    ],
    "id": "pbc_3063158929",
    "indexes": [],
    "listRule": "@request.auth.id != \"\" && (@request.auth.role = \"admin\" || prestataire_id = @request.auth.prestataire_id)",
    "name": "crm_lifecycles",
    "system": false,
    "type": "base",
    "updateRule": "@request.auth.role = \"admin\" || (@request.auth.role = \"prestataire\" && prestataire_id = @request.auth.prestataire_id && status != \"approved\")",
    "viewRule": "@request.auth.id != \"\" && (@request.auth.role = \"admin\" || prestataire_id = @request.auth.prestataire_id)"
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_3063158929");

  return app.delete(collection);
})
