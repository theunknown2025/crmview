/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": "@request.auth.role = \"prestataire\" && @request.body.prestataire_id = @request.auth.prestataire_id",
    "deleteRule": "@request.auth.id != \"\" && (@request.auth.role = \"admin\" || prestataire_id = @request.auth.prestataire_id)",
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
        "collectionId": "pbc_97392333",
        "help": "",
        "hidden": false,
        "id": "relation587576543",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "dispatching_id",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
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
        "help": "",
        "hidden": false,
        "id": "date2862495610",
        "max": "",
        "min": "",
        "name": "date",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "date"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "text1345189255",
        "max": 0,
        "min": 0,
        "name": "start_time",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "text1096160257",
        "max": 0,
        "min": 0,
        "name": "end_time",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "text1587448267",
        "max": 0,
        "min": 0,
        "name": "location",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      }
    ],
    "id": "pbc_724559621",
    "indexes": [],
    "listRule": "@request.auth.id != \"\" && (@request.auth.role = \"admin\" || prestataire_id = @request.auth.prestataire_id)",
    "name": "plannings",
    "system": false,
    "type": "base",
    "updateRule": "@request.auth.id != \"\" && (@request.auth.role = \"admin\" || prestataire_id = @request.auth.prestataire_id)",
    "viewRule": "@request.auth.id != \"\" && (@request.auth.role = \"admin\" || prestataire_id = @request.auth.prestataire_id)"
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_724559621");

  return app.delete(collection);
})
