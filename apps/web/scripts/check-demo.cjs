const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try {
    const p=await browser.newPage()
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.setDefaultTimeout(8000)
    await p.goto(process.argv[2]||'http://127.0.0.1:8145/')
    await p.waitForSelector('#fixed li')
    assert.equal(await p.locator('#old li').count(),6)
    assert.equal(await p.locator('#fixed li').count(),5)
    assert.match(await p.textContent('#fixed li:last-child'),/Delivered/)
    await p.click('#play')
    await p.waitForSelector('#fixed li:nth-child(5)')
    await p.waitForFunction(()=>document.getElementById('count').textContent==='6 / 6')
    await p.selectOption('#mode','0')
    assert.equal(await p.locator('#old li').count(),5)
    await p.fill('#id','10000')
    await p.press('#id','Tab')
    assert.equal(await p.inputValue('#mode'),'3')
    await p.click('#next')
    assert.equal(await p.inputValue('#id'),'4')
    for (const lang of ['en','ar']){
      if (lang==='ar') await p.click('#lang')
      assert.equal(await p.getAttribute('html','lang'),lang)
      for(const [i,kept,correct] of [[0,0,2500],[2,10000,10000],[1,10000,2500]]){
        await p.locator('#dates button').nth(i).click()
        assert.equal(await p.getAttribute('#list-score','value'),String(kept))
        assert.equal(await p.getAttribute('#history-score','value'),String(correct))
        assert.match(await p.getAttribute('#commit','href'),/commit\/[0-9a-f]{40}$/)
      }
      await p.click('#run')
      await p.waitForFunction(()=>!document.querySelector('#run').disabled)
      assert.match(await p.textContent('#check'),/Verified|تم التحقق/)
      for(const width of [1280,390,320]){
        await p.setViewportSize({width,height:920})
        await p.evaluate(()=>scrollTo(0,0))
        if(width!==320) await p.locator('#history').screenshot({path:'demo-history-'+lang+'-'+width+'.png',animations:'disabled'})
        await p.evaluate(()=>scrollTo(0,0))
        if(width===1280) {
          await p.screenshot({
            path:'demo-cover-'+lang+'.png',clip:{x:0,y:0,width,height:670},
            style:'.hero {min-height: 590px; padding-bottom: 130px} #demo,.test,footer {visibility:hidden}'
          })
        }
        await p.screenshot({path:'demo-'+lang+'-'+width+'.png',fullPage:true,animations:'disabled'})
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),lang+width)
      }
    }
    assert.deepEqual(errors,[])
  } finally {await browser.close()}
})()
