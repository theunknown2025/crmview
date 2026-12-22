/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": "@request.auth.role = \"prestataire\" && @request.body.prestataire_id = @request.auth.prestataire_id",
    "deleteRule": "@request.auth.role = \"admin\" || @request.auth.role = \"prestataire\"",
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
        "collectionId": "pbc_3012016739",
        "help": "",
        "hidden": false,
        "id": "relation1034819211",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "list_id",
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
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "text206993943",
        "max": 0,
        "min": 0,
        "name": "nom_entreprise",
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
        "id": "text3410985998",
        "max": 0,
        "min": 0,
        "name": "ice",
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
        "id": "text4030180111",
        "max": 0,
        "min": 0,
        "name": "tel",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "exceptDomains": [],
        "help": "",
        "hidden": false,
        "id": "email3885137012",
        "name": "email",
        "onlyDomains": [],
        "presentable": false,
        "required": false,
        "system": false,
        "type": "email"
      }
    ],
    "id": "pbc_4219488370",
    "indexes": [],
    "listRule": "@request.auth.id != \"\" && (@request.auth.role = \"admin\" || prestataire_id = @request.auth.prestataire_id)",
    "name": "tpmes",
    "system": false,
    "type": "base",
    "updateRule": "@request.auth.role = \"admin\" || @request.auth.role = \"prestataire\"",
    "viewRule": "@request.auth.id != \"\" && (@request.auth.role = \"admin\" || prestataire_id = @request.auth.prestataire_id)"
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_4219488370");

  return app.delete(collection);
})
