import ts from 'typescript'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const out = new URL('../../../docs/',import.meta.url)
const source = readFileSync(new URL('../lib/realtime/reconcile.ts',import.meta.url),'utf8')
const compiled = ts.transpileModule(source,{compilerOptions:{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext
}}).outputText
function artifact(name,data) {
  const file = new URL(name,out)
  if(process.argv.includes('--write')) writeFileSync(file,data)
  else assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),data,
    name+' is stale. Run npm run replay:history -- --write')
}
artifact('current.mjs','// Generated from apps/web/lib/realtime/reconcile.ts by npm run replay:history -- --write\n'+compiled.replaceAll('\r\n','\n'))
const {measure,replay} = await import(new URL('replay.mjs',out))
const groups = measure()
console.table(groups)
assert.deepEqual(groups.map(g=>g.before),[2500,0,0,0])
assert(groups.every(g=>g.orders===2500 && g.after===g.orders && g.events===15000))
assert.throws(()=>replay(0),RangeError)
assert.throws(()=>replay(10001),RangeError)
artifact('report.json',JSON.stringify({synthetic:true,baseline:'16387dc',groups},null,2)+'\n')
