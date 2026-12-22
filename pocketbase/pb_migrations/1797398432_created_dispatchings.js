/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": "@request.auth.role = \"prestataire\" || @request.auth.role = \"admin\"",
    "deleteRule": "@request.auth.role = \"prestataire\" || @request.auth.role = \"admin\"",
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
        "collectionId": "pbc_3457911256",
        "help": "",
        "hidden": false,
        "id": "relation4266973511",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "group_id",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "cascadeDelete": false,
        "collectionId": "pbc_3219405885",
        "help": "",
        "hidden": false,
        "id": "relation2948773265",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "module_id",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "help": "",
        "hidden": false,
        "id": "number4113142680",
        "max": null,
        "min": null,
        "name": "order",
        "onlyInt": false,
        "presentable": false,
        "required": true,
        "system": false,
        "type": "number"
      }
    ],
    "id": "pbc_97392333",
    "indexes": [],
    "listRule": "@request.auth.id != \"\"",
    "name": "dispatchings",
    "system": false,
    "type": "base",
    "updateRule": "@request.auth.role = \"prestataire\" || @request.auth.role = \"admin\"",
    "viewRule": "@request.auth.id != \"\""
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_97392333");

  return app.delete(collection);
})
