const test = require('node:test')
const assert = require('node:assert/strict')
const review = require('./legacy/review')
async function run(text,items) {
  const response = {
    setHeader(){},
    status(value){this.code=value;return this},
    end(){return this},
    json(data){this.data=data;return this}
  }
  global.fetch = async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(items)}]}}]})})
  return review({method:'POST',body:{text}},response)
}
test('Gemini server contract with simulated responses',async()=>{
  delete process.env.GEMINI_API_KEY
  assert.equal((await run('Test')).code,503)
  process.env.GEMINI_API_KEY='test-only'
  assert.equal((await run(' '.repeat(4))).code,400)
  assert.equal((await run('x'.repeat(10001))).code,400)
  const task = {key:'task',status:'Confirmed',quote:'poster',question:''}
  assert.equal((await run('Make a poster',[task])).data.rows[0].quote,'poster')
  assert.equal((await run('Make a site',[task])).code,502)
  assert.equal((await run('Make a site',{})).code,502)
  const excluded = await run('No poster',[task])
  assert.deepEqual(excluded.data.rows.map(row=>row.status),['Excluded'])
  const dates = await run('Launch 1 June. Launch 5 June.',[{...task,key:'date',quote:'1 June'}])
  assert.deepEqual(dates.data.rows.map(row=>row.status),['Unclear','Unclear'])
})
