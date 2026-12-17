import test from 'node:test'
import assert from 'node:assert/strict'
import {cookbook} from './server.js'
import {seed} from './seed.js'

async function setup(t) {
  const app = cookbook()
  await new Promise(done=>app.listen(0,'127.0.0.1',done))
  t.after(()=>app.close())
  return (path='',method='GET',data)=>fetch('http://127.0.0.1:'+app.address().port+'/recipes'+path,{
    method,body:JSON.stringify(data)
  })
}
test('create, replace, delete',async t=>{
  const api = await setup(t)
  const response = await api('','POST',seed[0])
  assert.equal(response.status,201)
  const {id} = await response.json()
  const path = '/'+id
  assert.deepEqual(await (await api(path,'PUT',seed[1])).json(),{id,...seed[1]})
  assert.deepEqual(await (await api(path)).json(),{id,...seed[1]})
  assert.equal((await api(path,'DELETE')).status,204)
  assert.equal((await api(path)).status,404)
})
test('scale without overwriting the original',async t=>{
  const api = await setup(t)
  for (const n of [1,3,100,2]) {
    const result = await (await api('/1?servings='+n)).json()
    assert.equal(result.servings,n)
    assert.deepEqual(result.ingredients.map(i=>i.amount),[100*n,150*n,n,n,5*n])
  }
  assert.deepEqual(await (await api('/1')).json(),{id:1,...seed[0]})
})
test('reject invalid portions and ingredients',async t=>{
  const api = await setup(t)
  for (const n of ['abc','0','101','1.5','-1'])
    assert.equal((await api('/1?servings='+n)).status,400)
  for (const patch of [{title:' '},{ingredients:[]},{servings:0},{ingredients:[{name:'a',unit:'г',amount:-2}]}])
    assert.equal((await api('','POST',{...seed[0],...patch})).status,400)
})
test('CORS and list',async t=>{
  const api = await setup(t)
  assert.equal((await api('','OPTIONS')).headers.get('access-control-allow-origin'),'*')
  assert.equal((await (await api()).json()).length,seed.length)
})
