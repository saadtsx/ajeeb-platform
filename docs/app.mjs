import {measure,replay,size,stages} from './replay.mjs'
const $ = id => document.getElementById(id)
const text = (en,ar) => arabic ? ar : en
let arabic = false, order = 4, timer
const path = document.querySelector('path[stroke-dasharray]')
const labels = [...document.querySelectorAll('[data-ar]')].map(el=>[el,el.innerHTML])
const modes = () => text(['Control','Late event','UTC + Riyadh','Both faults'],
  ['حالة مرجعية','رسالة متأخرة','الرياض والتوقيت العالمي','المشكلتان معاً'])
const names = () => text(['Placed','Accepted','Preparing','On the way','Delivered'],
  ['تم الطلب','مقبول','قيد التحضير','في الطريق','تم التسليم'])
const report = await fetch('./report.json').then(r=>r.json())
function draw() {
  const n = Number($('step').value)
  const {rows,old,fixed,mode} = replay(order,n)
  $('mode').value = mode
  $('count').textContent = n+' / 6'
  const point = path.getPointAtLength((n-1)/5 * path.getTotalLength())
  $('rider').style.transform = 'translate('+(point.x-15)+'px,'+(point.y-258)+'px)'
  for (const [key,list] of Object.entries({old,fixed})) {
    $(key).replaceChildren(...list.map((row,i)=>{
      const line = document.createElement('li')
      const clock = document.createElement('time')
      clock.textContent = row.created_at.slice(11,26) + (row.created_at.endsWith('Z') ? 'Z' : ' +03')
      clock.title = row.created_at
      line.append(names()[stages.indexOf(row.status)],clock)
      if (list.findIndex(r=>r.status===row.status)<i ||
          (row.status==='out_for_delivery' && list[i-1]?.status==='delivered')) line.className='bad'
      return line
    }))
  }
  document.querySelector('pre').textContent = rows.slice(0,n).map((r,i)=>
    (i+1)+'  '+r.created_at+'   '+r.status).join('\n')
  const reasons = []
  if (n>=5 && (mode & 1)) reasons.push(text('The delivery and dispatch times differ by 1 µs. The old timeline lost that precision and showed the driver back on the road.','يفصل ميكروثانية واحدة بين آخر تحديثين. فقد السجل القديم هذه الدقة فعاد الطلب إلى حالة «في الطريق».'))
  if (n===6 && (mode & 2)) reasons.push(text('The acceptance arrived again in Riyadh time (UTC+3). Matching the instant removes the extra row.','وصل القبول مجدداً بتوقيت الرياض. مقارنة اللحظة نفسها تمنع تكرار الرسالة.'))
  $('explain').textContent = reasons.join(' ') || text('Both timelines agree so far. Times shown in UTC.','السجلان متطابقان حتى الآن. الأوقات بالتوقيت العالمي.')
}
function stop(){
  clearInterval(timer)
  timer = null
  $('play').textContent = text('▶ Replay','إعادة التشغيل')
}
function choose(id){
  stop()
  order = Math.max(1,Math.min(size,Math.round(Number(id)||1)))
  $('id').value = order
  $('step').value = 6
  draw()
}
function table(groups){
  document.querySelector('tbody').replaceChildren(...groups.map((g,i)=>{
    const tr=document.createElement('tr')
    for (const value of [modes()[i],g.before+' / '+g.orders,g.after+' / '+g.orders]) tr.insertCell().textContent=value
    return tr
  }))
}
function language(){
  stop()
  document.documentElement.dir = arabic?'rtl':'ltr'
  document.documentElement.lang = arabic?'ar':'en'
  for(const [el,en] of labels) el.innerHTML = text(en,el.dataset.ar)
  $('lang').textContent = text('العربية','English')
  $('step').setAttribute('aria-label',text('Event number','رقم الرسالة'))
  $('mode').replaceChildren(...modes().map((s,i)=>new Option(s,i)))
  $('check').textContent=''
  table(report.groups)
  draw()
}
$('lang').onclick=()=>{arabic=!arabic;language()}
$('mode').onchange=()=>choose(order-(order-1)%4+Number($('mode').value))
$('id').onchange=()=>choose($('id').value)
$('next').onclick=()=>choose((order-1+4)%size+1)
$('step').oninput=()=>{stop();draw()}
$('play').onclick=()=>{
  if(timer) return stop()
  $('step').value=1
  draw()
  $('play').textContent=text('Stop','إيقاف')
  timer=setInterval(()=>{
    $('step').stepUp()
    draw()
    if ($('step').value==='6') stop()
  },750)
}
$('run').onclick=()=>{
  $('run').disabled=true
  $('check').textContent=text('Running…','جارٍ الاختبار…')
  setTimeout(()=>{
    try {
      const groups=measure()
      table(groups)
      const matches=JSON.stringify(groups)===JSON.stringify(report.groups)
      $('check').textContent = matches ? text('Verified in this browser. All four groups match the saved report.','تم التحقق من تطابق المجموعات الأربع مع التقرير.') : text('Results differ from the saved report.','النتائج مختلفة عن التقرير.')
    } catch {
      $('check').textContent=text('Unable to finish the replay.','تعذّر إكمال الاختبار.')
    } finally { $('run').disabled=false }
  },50)
}
language()
