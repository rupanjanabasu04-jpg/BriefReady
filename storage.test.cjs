const fs=require('node:fs')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const fields=new Map()
function getElementById(id){
  if(!fields.has(id)) fields.set(id,{value:'',append(){},replaceChildren(){}})
  return fields.get(id)
}
const document={getElementById,querySelectorAll:()=>[],createElement:()=>({append(){}})}
function denied(){throw new Error('Storage denied')}
const context=vm.createContext({
  document,localStorage:{getItem:denied,setItem:denied,removeItem:denied},
  clearTimeout(){},setTimeout(){},scrollTo(){}
})
for(const file of ['review','app']) vm.runInContext(fs.readFileSync('dist/'+file+'.js','utf8'),context)
async function test(){
  getElementById('save').checked=true
  getElementById('request').value='Build a website'
  await getElementById('entry').onsubmit({preventDefault(){}})
  assert.equal(getElementById('work').hidden,false)
  assert.match(getElementById('notice').textContent,/Storage unavailable/)
  vm.runInContext('tab=1; render()',context)
  assert.match(getElementById('draft').value,/☐ website/)
}
test().catch(error=>{console.error(error);process.exitCode=1})
