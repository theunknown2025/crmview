/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": "@request.auth.role = \"prestataire\" || @request.auth.role = \"formateur\" || @request.auth.role = \"admin\"",
    "deleteRule": "@request.auth.role = \"admin\"",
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
        "cascadeDelete": true,
        "collectionId": "pbc_724559621",
        "help": "",
        "hidden": false,
        "id": "relation1032213265",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "planning_id",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "cascadeDelete": false,
        "collectionId": "pbc_714390402",
        "help": "",
        "hidden": false,
        "id": "relation1972884478",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "member_id",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "help": "",
        "hidden": false,
        "id": "bool4257000983",
        "name": "present",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "bool"
      },
      {
        "help": "",
        "hidden": false,
        "id": "date3881366212",
        "max": "",
        "min": "",
        "name": "marked_at",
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
        "id": "relation2999246266",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "marked_by",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "relation"
      }
    ],
    "id": "pbc_1822076064",
    "indexes": [],
    "listRule": "@request.auth.id != \"\"",
    "name": "attendances",
    "system": false,
    "type": "base",
    "updateRule": "@request.auth.role = \"prestataire\" || @request.auth.role = \"formateur\" || @request.auth.role = \"admin\"",
    "viewRule": "@request.auth.id != \"\""
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_1822076064");

  return app.delete(collection);
})
