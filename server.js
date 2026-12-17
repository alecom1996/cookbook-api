import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {seed} from './seed.js'

function requireValid(condition, message) {
  if (!condition) throw Object.assign(new Error(message), {status:400})
}
function clean(value, limit) {
  requireValid(typeof value === 'string' && value.trim() && value.length <= limit,
    'Заполните текстовое поле (до ' + limit + ' символов)')
  return value.trim()
}
function portions(n) {
  requireValid(Number.isInteger(n) && n >= 1 && n <= 100, 'Укажите от 1 до 100 порций')
  return n
}
function validate(data) {
  const {title, servings, instructions, ingredients} = data ?? {}
  requireValid(Array.isArray(ingredients) && ingredients.length && ingredients.length <= 50,
    'Требуется от 1 до 50 ингредиентов')
  return {
    title:clean(title,100), servings:portions(servings), instructions:clean(instructions,5000),
    ingredients:ingredients.map(item => {
      const {name, amount, unit} = item ?? {}
      requireValid(Number.isFinite(amount) && amount >= 0.001 && amount <= 1000000,
        'Количество должно быть от 0,001 до 1 000 000')
      return {name:clean(name,80), amount, unit:clean(unit,20)}
    })
  }
}
async function body(req) {
  let bytes = 0
  const chunks = []
  for await (const chunk of req) {
    bytes += chunk.length
    requireValid(bytes <= 131072, 'Слишком большой запрос')
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()) }
  catch { requireValid(false, 'Неверный JSON') }
}

export function cookbook(file = ':memory:') {
  const db = new DatabaseSync(file)
  db.exec('CREATE TABLE IF NOT EXISTS recipes(id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL)')
  const insert = db.prepare('INSERT INTO recipes(data) VALUES(?)')
  if (!db.prepare('PRAGMA user_version').get().user_version) {
    db.exec('BEGIN')
    for (const item of seed) insert.run(JSON.stringify(validate(item)))
    db.exec('PRAGMA user_version=1; COMMIT')
  }
  const unpack = row => ({id:row.id, ...JSON.parse(row.data)})
  const server = createServer(async (req,res) => {
    res.setHeader('Access-Control-Allow-Origin','*')
    res.setHeader('Access-Control-Allow-Headers','Content-Type')
    res.setHeader('Access-Control-Allow-Methods','GET,POST,PUT,DELETE,OPTIONS')
    res.setHeader('Content-Type','application/json; charset=utf-8')
    const send = (status,value) => { res.statusCode=status; res.end(JSON.stringify(value)) }
    try {
      const {pathname, searchParams} = new URL(req.url,'http://localhost')
      const method = req.method
      if (method === 'OPTIONS') return send(204)
      if (method === 'GET' && ['/docs','/docs/','/openapi.json','/docs/openapi.json'].includes(pathname)) {
        const json = pathname.endsWith('.json')
        if (!json) res.setHeader('Content-Type','text/html; charset=utf-8')
        return res.end(readFileSync(new URL(json?'./docs/openapi.json':'./docs/index.html',import.meta.url)))
      }
      const match = /^\/recipes(?:\/([1-9]\d*))?$/.exec(pathname)
      if (!match) return send(404,{error:'Нет такого пути'})
      const id = Number(match[1])
      if (!id && method === 'GET')
        return send(200,db.prepare('SELECT * FROM recipes ORDER BY id').all().map(unpack))
      if (!id && method === 'POST') {
        const data = validate(await body(req))
        return send(201,{id:insert.run(JSON.stringify(data)).lastInsertRowid,...data})
      }
      if (!Number.isSafeInteger(id)) return send(405,{error:'Метод недоступен'})
      const row = db.prepare('SELECT * FROM recipes WHERE id=?').get(id)
      if (!row) return send(404,{error:'Рецепт не найден'})
      if (method === 'GET') {
        const recipe = unpack(row)
        if (searchParams.has('servings')) {
          const count = portions(Number(searchParams.get('servings')))
          for (const item of recipe.ingredients)
            item.amount = Number((item.amount * count / recipe.servings).toFixed(8))
          recipe.servings = count
        }
        return send(200,recipe)
      }
      if (method === 'DELETE') {
        db.prepare('DELETE FROM recipes WHERE id=?').run(id)
        return send(204)
      }
      if (method === 'PUT') {
        const data = validate(await body(req))
        if (!db.prepare('UPDATE recipes SET data=? WHERE id=?').run(JSON.stringify(data),id).changes)
          return send(404,{error:'Рецепт не найден'})
        return send(200,{id,...data})
      }
      send(405,{error:'Метод недоступен'})
    } catch (e) {
      if (!e.status) console.error(e)
      send(e.status || 500,{error:e.status ? e.message : 'Ошибка сервера'})
    }
  })
  return server.on('close',()=>db.close())
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url)
  cookbook(process.env.DB_PATH || 'recipes.sqlite').listen(Number(process.env.PORT || 3000),'0.0.0.0')
