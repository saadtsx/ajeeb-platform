import {mergeHistoryEntries as before} from './baseline.mjs'
import {mergeHistoryEntries as after} from './current.mjs'

export const stages = ['placed','accepted','preparing','out_for_delivery','delivered']
export const size = 10000
export function scenario(id) {
  if (!Number.isInteger(id) || id < 1 || id > size) throw RangeError('Order outside fixture set')
  const mode = (id - 1) % 4
  // Spread the fixtures across a day, including UTC midnight. The times are
  // synthetic. Only the final pair is compressed for the precision stress case.
  const start = Date.UTC(2026,0,1) + (id * 7919 % 86400) * 1000
  const tail = 100 + (id * 17 % 800)
  function stamp(index, offset = false) {
    const seconds = [0,30,95,600,mode & 1 ? 600 : 900][index]
    const iso = new Date(start + seconds*1000 + (offset ? 10800000 : 0) + id % 1000)
    return iso.toISOString().slice(0,-1) + (tail + index) + (offset ? '+03:00' : 'Z')
  }
  const expected = stages.map((status,i)=>({status,created_at:stamp(i),note:null}))
  const rows = [...expected]
  if (mode & 1) [rows[3],rows[4]] = [rows[4],rows[3]]
  rows.push({...expected[1], created_at:stamp(1,Boolean(mode & 2))})
  return {mode,rows,expected}
}
export function replay(id, count=6) {
  const {mode,rows,expected} = scenario(id)
  const incoming = rows.slice(0,count)
  const run = merge => incoming.reduce((history,row)=>merge(history,[row]),[])
  return {mode,rows,expected,old:run(before),fixed:run(after)}
}
export function measure() {
  const groups = Array.from({length:4},()=>({orders:0,events:0,before:0,after:0}))
  for (let id=1;id<=size;id++) {
    const {mode,rows,expected,old,fixed} = replay(id)
    const group = groups[mode]
    group.orders++
    group.events+=rows.length
    const correct = list => list.length===expected.length && list.every((r,i)=>
      r.status===expected[i].status && r.created_at===expected[i].created_at)
    if(correct(old)) group.before++
    if(correct(fixed)) group.after++
  }
  return groups
}
