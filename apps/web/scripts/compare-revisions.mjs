import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import assert from 'node:assert/strict'
import { scenario, size } from '../../../docs/replay.mjs'

// Fixed SHAs only. Nothing from a URL or a visitor is executed.
const revisions = [
  '7e1dca46bf3e1db92348e6b5e485e2eda10773af',
  '16387dcc77c2c190650b2d69940656c56f9a7ade',
  'c37eefa29f64b18f4a39cf3a6c3a06ce3c18b288'
]
const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim()
const results = []
for (const sha of revisions) {
  const date = git('show','-s','--format=%as',sha)
  const source = git('show',sha+':apps/web/lib/realtime/reconcile.ts')
  const code = Buffer.from(stripTypeScriptTypes(source)).toString('base64')
  const {mergeHistoryEntries,mergeCustomerOrderListItems} = await import('data:text/javascript;base64,'+code)
  let delivered = 0, correct = 0
  for (let id=1; id<=size; id++) {
    const {rows, expected} = scenario(id)
    const item = ({status,created_at}) => ({
      id: String(id), status, updatedAt:created_at, createdAt:expected[0].created_at
    })
    // Separate tests: every order gets a late dispatch snapshot in the list;
    // history uses the four existing modes, including the clean control.
    const list = mergeCustomerOrderListItems([item(expected[4])],[item(expected[3])])
    if (list.length===1 && list[0].status==='delivered') delivered++
    const history = rows.reduce((acc,row)=>mergeHistoryEntries(acc,[row]),[])
    if (history.length===expected.length && history.every((row,i)=>
      row.status===expected[i].status && row.created_at===expected[i].created_at)) correct++
  }
  results.push({sha,date,delivered,correct})
}
console.table(results)
assert.deepEqual(results.map(r=>[r.delivered,r.correct]),[[0,2500],[10000,2500],[10000,10000]])
const file = new URL('../../../docs/revisions.json',import.meta.url)
const report = JSON.stringify({synthetic:true,ordersPerRevision:size,results},null,2)+'\n'
if(process.argv.includes('--write')) writeFileSync(file,report)
else assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),report)
