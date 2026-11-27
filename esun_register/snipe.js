// 玉山限量活動定時搶登錄（雲端用）
// 用法: U=身分證 B=生日 ACT='活動名稱關鍵字' OPEN='2026-12-23T17:00:00+08:00' node snipe.js <工作目錄>
// 流程: 開登入頁 → 產生 captcha.png → 等 <dir>/cap.txt（人或 Claude 填入）→ 登入
//       → 用頁面自己的 refreshPage() 刷新（F5 會被登出）；開放前每 3 秒、開放後每 1 秒重新整理 → 按鈕變 activityLogin 立即點擊 → 截圖
// 若登入逾時被登出會重新產生 captcha.png 並等待新的 cap.txt
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const D=process.argv[2]||'.';const f=n=>path.join(D,n);const W=ms=>new Promise(r=>setTimeout(r,ms));
const log=m=>{const s=new Date().toISOString()+' '+m;console.log(s);fs.appendFileSync(f('snipe.log'),s+'\n')};
const URL='https://card.esunbank.com.tw/EsunCreditweb/txnservice/identify?PRJCD=ALLACTIV';
const OPEN=Date.parse(process.env.OPEN);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1100,height:900}});
p.on('dialog',async d=>{log('DIALOG: '+d.message());await d.accept()});
async function login(){
  for(;;){await p.goto(URL,{waitUntil:'networkidle'});
    await p.fill('#iInputCHID',process.env.U);await p.fill('#iInputDTBR',process.env.B);
    for(const id of ['agree-01','agree-02'])await p.evaluate(i=>{const e=document.getElementById(i);if(!e.checked)e.click();if(!e.checked){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}))}},id);
    try{fs.unlinkSync(f('cap.txt'))}catch{}
    await p.locator('#gencaptcha').screenshot({path:f('captcha.png')});log('NEED_CAPTCHA');
    while(!fs.existsSync(f('cap.txt')))await W(300);
    const c=fs.readFileSync(f('cap.txt'),'utf8').trim();fs.unlinkSync(f('cap.txt'));
    await p.fill('#iInputCaptcha',c);await p.click('#check');await p.waitForLoadState('networkidle').catch(()=>{});
    if(await p.$('#activitySectionBtn')){log('LOGGED_IN');return}
    log('LOGIN_FAIL, retry');}
}
await login();
for(let n=0;;n++){
  const hit=await p.evaluate(k=>{for(const a of document.querySelectorAll('a[onclick]')){const o=a.getAttribute('onclick');if(o.startsWith('activityLogin')&&o.includes(k)){a.click();return o}}return null},process.env.ACT);
  if(hit){log('CLICKED '+hit);await W(4000);await p.screenshot({path:f('result.png'),fullPage:true});
    fs.writeFileSync(f('result.txt'),await p.evaluate(()=>document.body.innerText));log('DONE');break}
  if(Date.now()>OPEN+20*60e3){log('GIVE_UP');await p.screenshot({path:f('result.png'),fullPage:true});break}
  await W(Date.now()<OPEN-5000?3000:1000);
  await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded',timeout:15000}).catch(()=>{}),p.evaluate(()=>{try{refreshPage('activitySection')}catch(e){}})]);
  if(!await p.$('#activitySectionBtn')){log('SESSION_LOST');await login()}
  if(n%20==0)log('waiting...');
}
await b.close();})();
