const byId = id => document.getElementById(id)
const milestones = {
  en: [
    ['The last message wins', 'The first version connected shoppers, shops and drivers. When a phone reconnected, an older refresh could still replace a delivered order with “On the way”.'],
    ['The list is right. The timeline isn’t.', 'Comparing update times kept the list correct across every late refresh. The detail view still sorted events by millisecond and treated two time zones as separate events.'],
    ['One event, one place in time', 'I kept the last three digits of the timestamp and matched events by status and instant. The same acceptance in UTC and Riyadh time now appears once.']
  ],
  ar: [
    ['آخر رسالة تحدّد الحالة', 'ربطت النسخة الأولى المتسوق والمتجر والسائق. عند عودة الاتصال كان تحديث قديم قادراً على تغيير حالة الطلب من «تم التسليم» إلى «في الطريق».'],
    ['القائمة صحيحة، لكن السجل لم يُصحّح بعد', 'منعت مقارنة أوقات التحديث تراجع حالة الطلب في القائمة. ظل السجل يرتّب الأحداث بدقة المللي ثانية ويحسب الحدث نفسه مرتين عند اختلاف المنطقة الزمنية.'],
    ['حدث واحد في لحظة واحدة', 'احتفظت بآخر ثلاثة أرقام من الوقت وطابقت الأحداث حسب الحالة واللحظة. يظهر القبول مرة واحدة حتى لو وصل بتوقيت الرياض والتوقيت العالمي.']
  ]
}
const {results,ordersPerRevision} = await fetch('./revisions.json').then(r=>r.json())
let selected = 1
const buttons = results.map((_, i) => {
  const button = document.createElement('button')
  button.onclick = () => { selected=i; draw() }
  byId('dates').append(button)
  return button
})
function draw() {
  const lang = document.documentElement.lang
  const date = new Intl.DateTimeFormat(lang==='ar'?'ar-EG':'en-GB',{month:'short',day:'numeric',timeZone:'UTC'})
  byId('dates').setAttribute('aria-label',lang==='ar'?'اختر النسخة':'Select commit')
  buttons.forEach((b,i)=>{
    b.textContent = date.format(new Date(results[i].date))
    b.setAttribute('aria-pressed',String(i===selected))
  })
  const {sha,delivered,correct} = results[selected]
  const [title,description] = milestones[lang][selected]
  byId('milestone').textContent = title
  byId('decision').textContent = description
  byId('commit').href = 'https://github.com/saadtsx/ajeeb-platform/commit/'+sha
  byId('commit').textContent = (lang==='ar'?'عرض التعديل ':'View commit ')+sha.slice(0,7)+' ↗'
  for (const [label,meter,value] of [['kept','list-score',delivered],['correct','history-score',correct]]) {
    byId(label).textContent = [value,ordersPerRevision].map(n=>n.toLocaleString('en-US')).join(' / ')
    byId(meter).value = value
  }
}
new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
draw()
byId('history').hidden=false
if(location.hash==='#history') byId('history').scrollIntoView()
