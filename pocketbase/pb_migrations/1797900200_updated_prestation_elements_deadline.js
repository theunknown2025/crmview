/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_2381290692")

  collection.fields.addAt(4, new Field({
    "hidden": false,
    "id": "date_pe_deadline_01",
    "max": "",
    "min": "",
    "name": "deadline",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "date"
  }))

  collection.fields.addAt(5, new Field({
    "hidden": false,
    "id": "number_pe_order_01",
    "max": null,
    "min": null,
    "name": "order",
    "onlyInt": true,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_2381290692")
  collection.fields.removeById("date_pe_deadline_01")
  collection.fields.removeById("number_pe_order_01")
  return app.save(collection)
})
