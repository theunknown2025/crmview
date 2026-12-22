/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": "@request.auth.role = \"prestataire\" && @request.body.prestataire_id = @request.auth.prestataire_id",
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
        "cascadeDelete": false,
        "collectionId": "pbc_2381290692",
        "help": "",
        "hidden": false,
        "id": "relation522136100",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "element_id",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "text18589324",
        "max": 0,
        "min": 0,
        "name": "notes",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      },
      {
        "help": "",
        "hidden": false,
        "id": "file2359244304",
        "maxSelect": 1,
        "maxSize": 20971520,
        "mimeTypes": [],
        "name": "file",
        "presentable": false,
        "protected": false,
        "required": false,
        "system": false,
        "thumbs": [],
        "type": "file"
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
          "submitted",
          "approved",
          "rejected"
        ]
      },
      {
        "cascadeDelete": false,
        "collectionId": "_pb_users_auth_",
        "help": "",
        "hidden": false,
        "id": "relation2245524295",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "reviewed_by",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "relation"
      },
      {
        "help": "",
        "hidden": false,
        "id": "date3494630457",
        "max": "",
        "min": "",
        "name": "reviewed_at",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "date"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "text1346949349",
        "max": 0,
        "min": 0,
        "name": "admin_comment",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      }
    ],
    "id": "pbc_4188729079",
    "indexes": [],
    "listRule": "@request.auth.id != \"\" && (@request.auth.role = \"admin\" || prestataire_id = @request.auth.prestataire_id)",
    "name": "prestation_submissions",
    "system": false,
    "type": "base",
    "updateRule": "@request.auth.role = \"admin\" || (@request.auth.role = \"prestataire\" && prestataire_id = @request.auth.prestataire_id && status = \"submitted\")",
    "viewRule": "@request.auth.id != \"\" && (@request.auth.role = \"admin\" || prestataire_id = @request.auth.prestataire_id)"
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_4188729079");

  return app.delete(collection);
})
