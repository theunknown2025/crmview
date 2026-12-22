/**
 * Add created/updated autodate fields to all base collections (PocketBase 0.40+).
 */
import PocketBase from 'pocketbase'

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith('--')) acc.push([cur.slice(2), arr[i + 1]])
    return acc
  }, []),
)

const pb = new PocketBase(args.url || 'http://127.0.0.1:8090')
await pb.collection('_superusers').authWithPassword(args.email, args.password)

const collections = await pb.collections.getFullList()
for (const col of collections) {
  if (col.type === 'view' || col.name.startsWith('_')) continue

  const names = new Set((col.fields || []).map((f) => f.name))
  const fields = [...col.fields]
  let changed = false

  if (!names.has('created')) {
    fields.push({ name: 'created', type: 'autodate', onCreate: true, onUpdate: false })
    changed = true
  }
  if (!names.has('updated')) {
    fields.push({ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true })
    changed = true
  }

  if (changed) {
    await pb.collections.update(col.id, { fields })
    console.log(`+ autodates on ${col.name}`)
  } else {
    console.log(`= ${col.name} already has autodates`)
  }
}

console.log('Done.')
