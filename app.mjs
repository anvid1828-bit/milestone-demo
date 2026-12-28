import {monthEnds,reminders} from './calendar.mjs'
import {sample,rate,factor,reserve,interpret,proj,need,earliest,afterEvent,today} from './plan.mjs'
const $=s=>document.querySelector(s), panel=$('#panel'),sheet=$('#sheet'), body=$('#sheetBody')
const esc=v=>String(v).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
const money=v=>'₹'+Math.round(v).toLocaleString('en-IN'), pct=r=>Number((r*100).toFixed(2))+'%'
const btn=(a,s,c='primary')=>`<button type="button" data-act="${a}" class="${c}">${s}</button>`
const link=(act,s)=>btn(act,s,'under')
const actions=s=>`<div class="ctas">${s}</div>`
const field=(name,label,value,type='number',min=0,max=100000000,step=1)=>`<label class="field">${label}<input name="${name}" type="${type}" value="${esc(value??'')}" ${type==='number'?`min="${min}" max="${max}" step="${step}" inputmode="${step===1?'numeric':'decimal'}"`:'maxlength="32"'} required></label>`
const sel=(k,label,options,v,cl='')=>`<label class="field ${cl}">${label}<select name="${k}">${options.map(([val,title])=>`<option value="${val}" ${val===v?'selected':''}>${title}</option>`).join('')}</select></label>`
const hd=(tag,title,subtitle)=>`<div class="micro">${tag}</div><h1>${title}</h1><p class="lead">${subtitle}</p>`
const splitOf=g=>g.scheduled&&g.log.length>=g.scheduled.start?g.scheduled.cash:(g.future??g.cash)
const meter=a=>`<div class="row"><span>Projected <b>${money(a.v)}</b></span><span>Price <b>${money(a.target)}</b></span></div><div class="meter ${a.d>=0?'good':''}"><i style="width:${Math.min(100,a.v*100/a.target)}%"></i></div>`
const term=(g,n=g.n)=>{const d=new Date(g.start+'T12:00:00');d.setDate(1);d.setMonth(d.getMonth()+n);return d.toLocaleDateString('en-IN',{month:'short',year:'numeric'})}
const storeKey='milestone.goal.v3'
const stale=g=>!g.sample&&Date.now()-new Date(g.stamp+'T23:59:59').getTime()>30*86400000
let example=sample(), personal=null, remember=false, active='sample', page='plan', shock='price', reviewType='case', reviewChoice='', ms='', candidate=null, modes=[], preview=null
try{const data=JSON.parse(localStorage.getItem(storeKey));if(data&&data.name&&Array.isArray(data.log)&&Array.isArray(data.hist)&&data.n>=6&&data.n<=36){personal=data;remember=true}}catch{}
const current=()=>active==='sample'?example:personal
function commit(){
 if(!personal||!remember)return
 try{localStorage.setItem(storeKey,JSON.stringify(personal))}
 catch{remember=false;ms='Storage unavailable. This plan is only available until you refresh.'}
}
function stamp(g,title,copy){
 g.hist.unshift({title,copy,time:new Date().toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})})
 if(g.hist.length>120)g.hist.pop()
 if(!g.sample)commit()
}
function modal(t,s){
 body.innerHTML=`<h2 id="sheetTitle" class="title">${t}</h2>${s}<p role="alert" id="msg"></p>`
 if(!sheet.open)sheet.showModal()
 sheet.scrollTop=0
}
function message(s){const p=$('#msg');p.textContent=s;p.scrollIntoView({block:'nearest'})}
function go(dest,notice=''){
 sheet.close();page=dest;preview=null;ms=notice;render();window.scrollTo(0,0)
}
const arts={
 plan:['','Indore  /  Aarav, 23','24 paydays.<br><em>One bike.</em>','Aarav has ₹40,000 for a ₹1,20,000 bike. He can put aside ₹3,000 a month. His emergency fund stays separate.'],
 test:['people','Stress test','Life happens<br><em>between paydays.</em>','Start from the same plan each time. A change in the market only matters if it affects your goal.'],
 review:['key','Approval required','Your money.<br><em>Your call.</em>','See exactly how much goes into savings and debt. No transfer takes place in this prototype.'],
 activity:['ride','Decision history','One payday<br><em>at a time.</em>','Review the original goal, plan decisions and recorded payments. You can export the history on this device.']
}
function render(){
 const g=current();let [pic,k,h,d]=arts[page]
 if(g.sample&&page==='plan'&&g.initial){
  h=g.n+' paydays.<br><em>One bike.</em>';d='Revised example. '+money(g.m)+' per payday for a bike priced at '+money(g.p)+' today. The original goal stays in Activity.'
 }
 if(!g.sample&&page==='plan'){pic='desk';k='My goal   /   '+term(g);h=`${g.n-g.log.length} paydays.<br><em>${esc(g.name)}.</em>`;d=`${money(g.b)} at the start. ${g.log.length} deposits recorded. Your original deadline is ${term(g,g.initial.n)}.`}
 $('#poster').innerHTML=`<div class="art ${pic}"></div><div class="caption"><div class="micro">${k}</div><h2>${h}</h2><p>${d}</p></div>`
 $('#switch').textContent=!g.sample?'Aarav’s case':personal?'My saved goal':'Plan my goal'
 $('[data-act=reset]').textContent=g.sample?'Reset example':'Remove my goal'
 document.querySelectorAll('nav button').forEach(b=>b.dataset.tab===page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'))
 panel.innerHTML=(ms?`<p class="note" role="status">${esc(ms)}</p>`:'')+({plan:planView,test:testView,review:reviewView,activity:historyView})[page](g)
}
const amountText=(d)=>Math.abs(d)<.005?'On target':money(Math.abs(d))+(d<0?' short':' to spare')
function result(g){
 const a=proj(g)
 return `<div class="micro">${g.sample?'Bike goal':esc(g.name)} &nbsp; / &nbsp; Month ${g.n} &nbsp; · &nbsp; ${term(g)}</div>
 <h1 class="${a.d<0?'red':'green'}">${amountText(a.d)}</h1><p class="lead">${a.d<0?(g.sample?'At this pace, the bike costs more than Aarav will have saved.':'The current payments fall short of the projected price.'):'This estimate covers the target. A lower return or a higher price can change that.'}</p>`+meter(a)
}
function planView(g){
 const a=proj(g),c=splitOf(g),limit=g.n-g.log.length
 const ranges=`<hr><label class="row" for="amount">Monthly deposit <output id="budget">${money(g.m)}</output></label>
 <input class="slider" id="amount" type="range" min="0" max="${Math.max(6000,g.m*2)}" step="${g.m%25===0?25:1}" value="${g.m}">
 <label class="row" for="months">Time to purchase <output id="term">${g.n} months</output></label>
 <input class="slider" id="months" type="range" min="${Math.max(6,g.log.length+1)}" max="36" step="1" value="${g.n}"><p class="small" id="preview" hidden>Preview only. Use Compare options to approve a change. Other tabs use the last approved plan.</p>`
 return (stale(g)?`<p class="note">This price is over 30 days old. Confirm a fresh quote before changing the plan. ${link('quote','Refresh price')}</p>`:'')+
 `<div id="result" aria-live="polite">${result(g)}</div>
 <div class="small">${money(a.path[0].v)} ${g.log.length?'modelled so far':'saved'} · ${money(g.p)} quote · ${g.i}% yearly price rise</div>`+
 (g.sample?ranges:`<div class="tri"><div><span class="small">Monthly plan</span><b>${money(g.m)}</b></div><div><span class="small">Recorded</span><b>${g.log.length} / ${g.n} months</b></div><div><span class="small">Quote date</span><b>${g.stamp}</b></div></div>`)+
 `<div class="small">${c}% savings · ${100-c}% debt · 0% equity &nbsp; / &nbsp; ${pct(rate(c))} assumed growth on new money</div>`+
 (g.scheduled?`<div class="note">${g.scheduled.cash}% savings on new deposits starting in month ${g.scheduled.start+1}. Earlier deposits stay unchanged.</div>`:'')+
 (limit>0?actions((g.sample?btn('compare','Compare options')+btn('new','Try my numbers','outline'):btn('log','Record a deposit')+btn('compare','Compare options','outline'))+link('chart','Monthly projection')):actions(btn('chart','Review outcome')+btn('activity','Activity','outline')))+
 (!g.sample?`<div class="row">${limit>0?link('quote','Update price')+link('terms','Edit plan'):''}${link('new','Start over')}</div><p class="fine" style="margin-top:14px">${remember?'Saved on this device only.':'Session only. Reloading clears this goal.'}</p>`:
 `<div class="row">${link('test','Test a price rise')}${link('review','Review month 19')}</div>`)+
 `<details><summary>How the projection works</summary><p>Start with ${money(g.b)}. Assume 3% a year for savings and 7% for debt funds. We blend the rates for each split and convert this to an equivalent monthly rate. Each payment arrives at month end. Existing money stays on its previous blended rate when the split changes. Unrecorded paydays assume the planned payment. Taxes, fees and exit loads are excluded. Debt funds can lose value.</p></details>`
}
function chart(g){
 const a=proj(g),pts=a.path,high=Math.max(1,...pts.flatMap(p=>[p.v,p.target]))*1.08
 function line(key){return pts.map((p,j)=>[10+460*j/Math.max(1,pts.length-1),166-155*p[key]/high].join(',')).join(' ')}
 modal('Monthly projection',`<p>From month ${g.log.length} to month ${g.n}. The price grows at ${g.i}% a year.</p><span class="linekey"></span>Balance<span class="linekey alt"></span>Price
 <svg role="img" aria-label="Projected balance and estimated price by month, with values in the following table" viewBox="0 0 480 175" class="chart"><path d="M10 10V166H470 M10 88H470" stroke="#bdb6a7" stroke-width="1" fill="none"/><polyline points="${line('target')}" fill="none" stroke="#b73516" stroke-width="3" stroke-dasharray="7 4"/><polyline points="${line('v')}" fill="none" stroke="#112838" stroke-width="4"/></svg>
 <table><thead><tr><th>Month</th><th>Balance</th><th>Price</th><th>Gap</th></tr></thead><tbody>${pts.map(x=>`<tr><td>${x.t}</td><td>${money(x.v)}</td><td>${money(x.target)}</td><td class="${x.d<0?'red':'green'}">${x.d<0?'−':'+'}${money(Math.abs(x.d))}</td></tr>`).join('')}</tbody></table>`+actions(btn('close','Done')))
}
function reviewPlan(next,title,description){
 candidate={next,title,description}
 const g=current()
 if(g.scheduled&&(next.n!==g.n||next.m!==g.m)){
  next.future=splitOf(g);delete next.scheduled
  description+=' This cancels the pending split schedule. The current split stays in place.'
 }
 candidate.description=description
 const a=proj(g),b=proj(next)
 modal('Review your plan',`<p>${esc(description)}</p><div class="pair">${[g,next].map((v,i)=>`<div>${i?'Proposed':'Current'}<b>${money(v.m)} / month</b><p>${term(v)} · Month ${v.n}</p><p>Price ${money((i?b:a).target)}</p><b>${amountText((i?b:a).d)}</b></div>`).join('')}</div><p class="small">This updates the local plan only. It does not move money.</p>`+actions(btn('close','Keep current plan','outline half')+btn('confirmPlan','Approve change','primary half')))
}
function compare(g){
 if(stale(g))return quote(g)
 const x=preview||g,a=proj(x),min=need(x),when=earliest(x),cap=Math.floor(a.v/factor(g.i/100,x.n-(g.quoted||0)))
 const opts=[]
 const add=(data,h,d)=>opts.push({next:{...x,...data},title:h,description:d})
 if(a.d<0){
 if(cap>=1)add({p:cap},'Choose a lower price',`Keep ${money(x.m)} a month and month ${x.n}. Revise the quote to ${money(cap)} or less at the current quote date.`)
 if(when)add({n:when.t},'Wait until month '+when.t,`Keep ${money(x.m)} a month. New target ${money(when.target)}, projected balance ${money(when.v)}.`)
 if(min!=null)add({m:min},'Keep month '+x.n,`Minimum ${money(min)} a month, only if affordable. No additional risk.`)
 if(g.sample&&x.n===24&&x.m<3428&&g.b===40000&&g.p===120000&&splitOf(g)===20&&!g.scheduled)add({m:3475},'Allow ₹3,475 a month','Projected cushion ₹1,216. At 5.2% growth, the plan still falls ₹443 short.')
 }else add({},'Use these numbers',`${money(x.m)} per month for a month ${x.n} target of ${money(a.target)}.`)
 modes=opts
 const conditions={both:'If both limits are firm, compare lower prices first.',date:'Keep the date by changing the price or the monthly amount.',budget:'Keep your monthly limit by moving the date or lowering the price.',flex:'Choose the trade-off that works for you.'}
 const extra=Math.ceil(-a.d/factor(rate(splitOf(g)),x.n-x.log.length)-1e-8)
 const detail=a.d<0&&!g.log.length?`<p class="small">Keeping this price and date would take an extra <b>${money(extra)} today</b> at the same split. Emergency savings stay separate.</p>`:''
 modal('What can change?',`<p>${money(x.m)} per month · Month ${x.n}. ${a.d<0?conditions[g.lock]:''}</p>`+detail+opts.map((o,i)=>`<label class="choice"><input name="pick" type="radio" value="${i}"><span><b>${esc(o.title)}</b><span>${esc(o.description)}</span></span></label>`).join('')+
 (a.d<0&&!when?'<p class="small">This monthly amount does not cover the goal within 36 months.</p>':'')+actions('<button data-act="reviewPlan" class="primary" disabled>Review my choice</button>'+btn('close','Go back','outline')))
}


function newGoal(){
 modal('What are you saving for?',`<p>Describe one goal in English, Hindi or Hinglish. Confirm the details before any plan is created.</p>
 <form id="describe"><label class="field">My goal<textarea rows="3" maxlength="210" name="text" placeholder="A bike for ₹1.2 lakh in 2 years. ₹40,000 saved. ₹3,000 a month."></textarea></label>
 <div class="ctas">${link('example','Use bike example')}${link('examplehi','Hinglish example')}</div>
 <p class="small">A small on-device classifier suggests a category. Rules read amounts and dates. No messages go to a chat service. Avoid private account details.</p>
 <div class="ctas"><button class="primary">Read my goal</button>${btn('manual','Fill in manually','outline')}</div></form>`)
}
function goalForm(x={}){
 modal('Confirm the numbers',`<p>Check every field. Use a price you can verify today. The monthly limit is the most you can put aside without using emergency savings.</p><form id="setup">
 <div class="fields"><label class="field full">Goal name<input required name="name" value="${esc(x.name??'')}" maxlength="32" placeholder="Laptop"></label>
 ${field('p','Today’s price (₹)',x.p,'number',1)}
 ${field('b','Already saved (₹)',x.b??0)}
 ${field('m','Monthly limit (₹)',x.m)}
 ${field('n','Months (6–36)',x.n,'number',6,36)}
 ${field('i','Yearly price rise (%)',x.i??5,'number',0,30,.1)}
 ${sel('steady','Income',[['yes','Steady'],['no','Variable']],'yes')}
 ${sel('loss','Could you accept a drop in value?',[['no','No, model savings only'],['yes','Yes, compare a debt allocation']],'no','full')}
 ${sel('lock','What must stay fixed?',[['both','Date and monthly limit'],['date','Purchase date'],['budget','Monthly limit'],['flex','Both are flexible']],'both','full')}</div>
 <label class="consent"><input type="checkbox" name="remember">Save this plan in this browser on this device. Leave unchecked to clear it on refresh.</label>
 <div class="ctas"><button class="primary">Calculate my plan</button>${btn('new','Back','outline')}</div></form>`)
}
function draft(f){
 const x={name:f.name.trim(),p:+f.p,b:+f.b,m:+f.m,n:+f.n,i:+f.i,steady:f.steady==='yes',loss:f.loss==='yes',lock:f.lock,log:[],hist:[],stamp:today(),start:today(),sample:false}
 if(!x.name)return message('Add a goal name.')
 x.cash=reserve(x); x.initial={p:x.p,m:x.m,n:x.n};candidate={next:x,remember:!!f.remember}
 const a=proj(x)
 const why=!x.loss?'You selected no tolerance for loss. This illustration uses savings only.':x.b===0?'You are starting from zero. Review the cash buffer after the first deposits.':'The rule aims to hold two payments in cash, up to the available balance, rounded up in 10-point steps. Its minimum is 20%, or 40% for variable income or the last six months.'
 modal('Your '+esc(x.name)+' plan',`<p>${money(x.b)} saved · ${money(x.m)} per month · ${term(x)}</p>${meter(a)}<h2 class="${a.d<0?'red':'green'}">${amountText(a.d)}</h2><p>${why}</p>
 <div class="note"><b>${x.cash}% savings · ${100-x.cash}% debt · 0% equity</b><p>Assumed growth ${pct(rate(x.cash))} a year. Price rise ${x.i}%. This is an illustration. Debt can lose value.</p></div>
 <p class="small">${personal?'This replaces your previous personal plan and its history. ':''}${f.remember?'Saved on this device until removed.':'Kept only until you refresh.'}</p>`+
 actions(btn('create','Use this plan')+btn('revise','Edit numbers','outline')))
}
function quote(g){
 modal('Confirm the current quote',`<p>Enter a price you have checked for the same item. This restarts price growth from recorded month ${g.log.length}.</p><form id="quote">${field('price','New verified price (₹)',g.p,'number',1)}<div class="ctas"><button class="primary">Review price</button>${btn('close','Cancel','outline')}</div></form>`)
}
function terms(g){
 if(stale(g))return quote(g)
 modal('Edit the plan',`<p>Keep recorded deposits unchanged. Recalculate future payments only.</p><form id="terms"><div class="fields">${field('amount','Monthly amount (₹)',g.m)}${field('term','Total months',g.n,'number',Math.max(6,g.log.length+1),36)}</div><div class="ctas"><button class="primary">Review change</button>${btn('close','Cancel','outline')}</div></form>`)
}
function deposit(g){
 const k=g.log.length+1
 modal('Record month '+k,`<p>Record how much you actually set aside for ${term(g,k)}. Enter zero for a missed payment. This is a personal tracker. No money moves.</p>
 <form id="deposit">${field('amount','Deposit (₹)',g.m)}<div class="ctas"><button class="primary">Record deposit</button>${btn('close','Cancel','outline')}</div></form>`)
}
function testView(g){
 if(g.log.length>=g.n)return hd('Goal complete','All months recorded','See the final outcome in Activity.')+link('activity','See activity')
 const names={price:'Price rise',dip:'Market dip',rally:'Market rally',cut:'Rate cut',pause:'Job loss',fx:'Currency'}
 const z={shock,shockRate:shock==='fx'?8:10}
 const {a,rest,monthly,wait,at}=afterEvent(g,z),base=proj(g)
 const e=a.event,changed=shock==='price'||shock==='fx'||shock==='cut'||shock==='pause'
 const events={
 price:[money(a.target),`Test 10% annual price growth to month ${e}, then ${g.i}% yearly. The ${money(at.v)} balance at month ${e} stays invested.`],
 dip:['No equity to sell',`Equities fall 15% at month ${e}. This plan has no equity. With unchanged savings and debt assumptions, the original projection holds.`],
 rally:['No automatic gain',`Equities rise 25% by month ${e}. This plan holds none. Do not count paper gains from a market you do not own.`],
 pause:['Two missed paydays',`Test a pause after month ${e} for months ${e+1} and ${e+2}. Keep emergency savings separate. Ask again before restarting.${e+2>g.n?' The pause runs past the purchase date.':''}`],
 cut:['A lower debt return',`Test a 0.5 percentage point rate cut at month ${e}. Only for this scenario, debt returns fall from 7% to 6.5% after that month. Savings stay at 3%. A policy move alone does not set fund returns.`],
 fx:['A new local quote',`A weaker rupee matters only if the seller changes the price. Here a confirmed quote is 8% higher in month ${e}. With no new quote, keep the original estimate of ${money(base.target)}.`]
 }
 const [title,copy]=events[shock]
 const balanceInfo=shock==='pause'&&e+2<=g.n?` At month ${e+2}, the balance is ${money(a.path.find(p=>p.t===e+2).v)}.`:''
 return `<div class="micro">Independent tests &nbsp; / &nbsp; ${money(g.m)} a month</div><div class="tabs">${Object.entries(names).map(([k,n])=>`<button data-event="${k}" aria-pressed="${k===shock}">${n}</button>`).join('')}</div><h1>${title}</h1><p class="lead">${copy}${balanceInfo}</p>`+meter(a)+`<strong class="${a.d<0?'red':'green'}">${amountText(a.d)} at month ${g.n}</strong>`+
 (changed?`<div class="pair"><div>Keep the date<b>${monthly===null?'No paydays left':money(monthly)+' a month'}</b><p>${rest} remaining payments. ${monthly>g.m?'Above the current limit.':''}</p></div><div>Keep ${money(g.m)}<b>${a.d>=0?'Month '+g.n:wait?'Month '+wait.t:'Beyond 36 months'}</b><p>${a.d>=0?'Current date still fits.':wait?'New price '+money(wait.target)+'.':'Check a lower price.'}</p></div></div>`:`<div class="note">Keep the ${splitOf(g)}/${100-splitOf(g)} split. Review any funding gap separately from the market headline.</div>`)+
 actions((changed?btn('paths','Compare responses'):btn('saveTest','Save scenario'))+btn('home','Return to plan','outline'))+
 '<p class="small">Each test starts from the current plan. Saved tests appear in Activity. Your deposits stay unchanged.</p>'
}
function paths(g){
 const z={shock,shockRate:shock==='fx'?8:10}
 const {a,monthly,wait,rest}=afterEvent(g,z)
 const start=g.n-rest+1, event=a.event, baseline=proj(g)
 const changed=monthly==null?null:proj(g,{...z,mAfter:monthly})
 const tag=$('[data-event][aria-pressed=true]').textContent
 const goal=a.d<0?wait:a
 const split=splitOf(g)
 const keep=changed?`From month ${start}, ${rest} × ${money(monthly)}. The balance reaches ${money(changed.v)} against ${money(changed.target)}. ${monthly>g.m?'This exceeds the current monthly limit by '+money(monthly-g.m)+'.':''}`:'There are no paydays left before the purchase.'
 const date=goal?`Month ${goal.t}. Projected ${money(goal.v)} against a price of ${money(goal.target)}.`:'This payment cannot cover the price by month 36. Compare a lower quote.'
 modal('What would you choose?',`<p>${tag} · Test at month ${event}. ${shock==='pause'?'Pause two deposits only after approval. Confirm income again before restarting. ':''}Keep the ${split}/${100-split} split${g.scheduled?' and the approved schedule':''}.</p>
 <div class="note">Original plan · ${amountText(baseline.d)}<br>After the event · ${amountText(a.d)}</div>
 <h2>Keep month ${g.n}</h2><p>${keep}</p><h2>Keep ${money(g.m)} a month</h2><p>${date}</p>
 <p class="small">Save a decision in Activity to compare it later. This is a hypothetical test. The active plan stays unchanged.</p>`+actions((changed?btn('pathPay','Save payment option','outline'):'')+(goal?btn('pathWait','Save date option','outline'):'')+btn('saveTest','Save test only','under')+btn('close','Cancel','under')))
 modes=[keep,date]
}
function calendar(g){
 const dates=monthEnds(g)
 if(!dates.length)return modal('No paydays left','<p>There are no remaining month-end dates in this plan.</p>'+actions(btn('close','Done')))
 modal('Monthly check-ins',`<p>Download ${dates.length} month-end reminders, from ${dates[0]} to ${dates.at(-1)}. Import the file in your calendar if you want a prompt to check the price and record what you saved.</p>
 <p>The calendar file leaves out the goal name and all amounts. Dates are a snapshot. Changes to your plan won’t update an imported calendar.</p>`+actions(btn('saveCalendar','Download .ics')+btn('close','Cancel','outline')))
}
function saveAs(content,mime,file){
 const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a')
 a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function reviewView(g){
 const isCase=reviewType==='case'
 const x=isCase?{...sample(),m:3475}:g
 const start=isCase?18:Math.max(x.n-6,x.log.length),c=splitOf(x),alt=Math.min(100,Math.max(40,c+20))
 const a=proj(x),b=proj(x,{cash:alt,changeAt:start}),amount=(alt-c)*x.m/100
 const switcher=`<div class="row"><div class="micro">${isCase?'Aarav / Month 19':'My plan / Final deposits'}</div>${link('toggleReview',isCase?'Use current plan':'See month 19 example')}</div>`
 if(!isCase&&x.scheduled)return switcher+hd('Approved split','Decision saved',x.scheduled.cash+'% savings on new deposits from month '+(x.scheduled.start+1)+'. Your existing balance stays unchanged.')+link('activity','See activity')
 if(c===100||start>=x.n)return switcher+`<h1>${c===100?'Already in savings':'No deposits left'}</h1><p>No split change is needed. Existing funds stay untouched.</p>`+link('home','Return to plan')
 const col=(k,y,v)=>`<div>${k}<div class="split"><i style="width:${y}%"></i></div><p>${y}% savings<br>${100-y}% debt · 0% equity</p><b>${money(v)}</b><span class="small">at month ${x.n}</span></div>`
 const lock=!isCase&&(b.d<0||stale(x)||!!x.scheduled)
 return switcher+`<h1>Review ${x.n-start} deposits</h1><p class="lead">${isCase?'Separate case. Aarav approved ₹3,475 a month from the beginning.':'For '+esc(g.name)+', keep '+money(g.m)+' a month.'} Only payments in months ${start+1}–${x.n} would change. Existing holdings stay untouched.</p>
 <div class="pair">${col('Current split',c,a.v)}${col('Proposed split',alt,b.v)}</div>
 <div class="note"><b>${money(amount)} more accessible each month</b><p>New deposits earn an assumed ${pct(rate(alt))} instead of ${pct(rate(c))}. The projected cost of quicker cash access is ${money(a.v-b.v)} in total.</p></div>
 <p class="small">Purchase target ${money(a.target)}. ${b.d<0?'The proposed split falls short. Keep the current plan or review the budget.':stale(x)?'Confirm a fresh quote before approval.':x.scheduled?'A future split is already scheduled.':'Both projections cover the price. Debt can lose value.'}</p>`+
 (isCase&&reviewChoice?`<p class="green"><b>${reviewChoice}</b></p>`+actions(link('again','Try again')+link('activity','See activity')):actions(btn('keep','Keep current plan','outline half')+(lock?btn('home','Review plan','primary half'):btn('approve','Approve new split','primary half'))))
}
function historyView(g){
 const x=g.initial||sample()
 return hd('Activity',g.sample?'Aarav’s decisions':'Your decisions',g.sample?'Examples stay here until you reset or refresh.':remember?'This browser stores your plan locally.':'This session clears when you refresh.')+
 `<div class="row">${link('export','Download record')}${!g.sample&&g.log.length<g.n?link('calendar','Calendar reminders'):''}${g.log.length?link('undo','Undo last deposit'):''}</div><br>`+
 [...g.hist,{title:'Original '+g.name+' goal',copy:money(x.b??g.b)+' saved · '+money(x.m)+' a month over '+x.n+' months · '+money(x.p)+' price.',time:g.start}].map(x=>`<div class="entry"><div class="small">${esc(x.time)}</div><b>${esc(x.title)}</b><p>${esc(x.copy)}</p></div>`).join('')+
 actions(btn('home','Back to plan'))
}


function approveSplit(yes,g){
 const isCase=reviewType==='case'
 const c=isCase?20:splitOf(g),to=Math.min(100,Math.max(40,c+20)),start=isCase?18:Math.max(g.n-6,g.log.length)
 const msg=yes?`Approved ${to}/${100-to} from month ${start+1}`:`Kept the ${c}/${100-c} split`
 if(isCase){reviewChoice=msg;stamp(example,'Month 19 example · '+msg,'Aarav’s separate ₹3,475 case. Projected '+(yes?'₹1,33,483':'₹1,33,516')+'. Existing holdings stay unchanged.')}
 else{
  if(yes){if(stale(g)||g.scheduled||proj(g,{cash:to,changeAt:start}).d<0)return;g.scheduled={start,cash:to}}
  stamp(g,msg,yes?'Future deposits only. Existing holdings stay unchanged.':'No change to the plan.')
 }
 if(isCase&&!g.sample)go('review','Aarav’s example is separate. Your personal plan stays unchanged.')
 else go(isCase?'review':'activity',isCase?'':msg)
}
function about(){
 modal('Assumptions & privacy',`<p>Milestone is an independent PMx 2027 competition prototype. It is not a live Groww product. It cannot place orders, access accounts or move money.</p><h2>What stays on this device</h2><p>Calculations and text interpretation run in this browser. Optional local storage persists one personal plan on this device. Anyone using the same browser profile could see it. Use Remove my goal to clear it. No account numbers or identifying details are needed.</p>
 <h2>What the model knows</h2><p>A small local text classifier matches example descriptions. Rules read amounts and compute projections. There is no live GR-1, dealer feed or market data. Check all entries before you confirm.</p>
 <p>Source: PMx Round 1 problem statement, pages 12–13. The example uses 3% savings, 7% debt and 5% price inflation. Growth uses equivalent monthly rates, with contributions at month-end. Actual results vary. Taxes, fees and exit loads are excluded. An 8% currency-related price increase is an illustrative assumption.</p>
 <p>We use two monthly deposits as an illustrative cash buffer and round up in 10-point steps. Changing a scenario never moves money. This is a planning demonstration, not personalised investment advice.</p>`+actions(btn('close','Done')))
}
function reset(g){
 if(g.sample){example=sample();reviewChoice='';shock='price';go('plan','Aarav’s example has been reset.');return}
 modal('Remove your saved goal?',`<p>This clears the personal plan and its activity from this browser. You can download a copy first in Activity.</p>`+actions(btn('close','Cancel','outline')+btn('remove','Remove my goal')))
}
function download(g){
 const info=JSON.stringify({record:'Milestone | illustrative plan only',plan:g,monthlyProjection:proj(g).path.map(p=>({month:p.t,balance:Math.round(p.v),estimatedPrice:Math.round(p.target)}))},null,2)
 saveAs(info,'application/json','Milestone-plan.json')
}
function loadForm(){
 const x=candidate.next
 goalForm(x)
 const form=$('#setup');form.elements.steady.value=x.steady?'yes':'no';form.elements.loss.value=x.loss?'yes':'no';form.elements.lock.value=x.lock;form.elements.remember.checked=candidate.remember
}
document.addEventListener('submit',e=>{
 e.preventDefault()
 const g=current(),f=Object.fromEntries(new FormData(e.target))
 switch(e.target.id){
 case 'describe':{
  if(!f.text.trim())return goalForm()
  if(/guarantee|guaranteed|double my|sure.?shot|all in equity|gamble|पक्का रिटर्न/i.test(f.text))return message('Returns cannot be guaranteed. Enter a purchase, a price and a date instead.')
  return goalForm(interpret(f.text))
 }
 case 'setup':return draft(f)
 case 'quote':return reviewPlan({...g,p:+f.price,stamp:today(),quoted:g.log.length},'Updated quote',money(+f.price)+' as of month '+g.log.length+'. Your earlier deposits stay the same.')
 case 'terms':return reviewPlan({...g,m:+f.amount,n:+f.term},'Changed future plan','Future monthly deposit '+money(+f.amount)+' through month '+f.term+'.')
 case 'deposit':{
  if(g.log.length>=g.n)return
  const cash=g.scheduled&&g.log.length>=g.scheduled.start?g.scheduled.cash:splitOf(g)
  g.log.push({amount:+f.amount,cash,date:today()})
  stamp(g,'Month '+g.log.length+' · '+(+f.amount?money(+f.amount)+' recorded':'Skipped deposit'),'Balance including assumed growth '+money(proj(g).path[0].v)+'.')
  return go('plan','Month '+g.log.length+' recorded. No transfer was made.')
 }
 }
})
document.addEventListener('input',e=>{
 if(e.target.name==='pick'){$('[data-act=reviewPlan]').disabled=false;return}
 if(e.target.type!=='range')return
 const m=+$('#amount').value,n=+$('#months').value;preview={...current(),m,n}
 $('#result').innerHTML=result(preview);$('#budget').textContent=money(m);$('#term').textContent=n+' months'
 $('#preview').hidden=m===current().m&&n===current().n
 $('#budget').parentElement.firstChild.textContent=$('#preview').hidden?'Monthly deposit ':'Preview deposit '
 $('#months').setAttribute('aria-valuetext',n+' months');$('#amount').setAttribute('aria-valuetext',money(m))
})
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.type==='submit'&&b.form)return
 const {act,tab,event}=b.dataset,g=current()
 if(tab){reviewType=g.sample?'case':'current';return go(tab)}
 if(event){shock=event;ms='';render();document.querySelector('[data-event="'+shock+'"]').focus({preventScroll:true});return}
 switch(act){
 case 'home':return go('plan')
 case 'close':return sheet.close()
 case 'switch':if(!personal)return newGoal();active=g.sample?'personal':'sample';reviewType=active==='sample'?'case':'current';shock='price';return go('plan')
 case 'new':return newGoal()
 case 'manual':return goalForm()
 case 'example':$('#describe textarea').value='A bike for ₹1.2 lakh in 2 years, ₹40,000 saved, ₹3,000 a month.';break
 case 'examplehi':$('#describe textarea').value='Do saal mein bike leni hai. Price 1.2 lakh, 40 hazaar saved, mahine ke 3 hazaar.';break
 case 'revise':return loadForm()
 case 'create':{
  try{localStorage.removeItem(storeKey)}catch{}
  personal=candidate.next;remember=candidate.remember;active='personal';reviewType='current';commit()
  return go('plan',remember?'Plan saved on this device.':'Plan created for this session.')
 }
 case 'compare':return compare(g)
 case 'reviewPlan':{
  const o=modes[+$('input[name=pick]:checked').value];return reviewPlan(o.next,o.title,o.description)
 }
 case 'confirmPlan':{
  const {next,title,description}=candidate
  if(!next.initial)next.initial={p:g.p,m:g.m,n:g.n,b:g.b}
  if(next.n!==g.n||next.m!==g.m)delete next.scheduled
  if(next.sample)example=next;else personal=next
  stamp(next,title,description)
  return go('plan','Plan updated. See Activity for the decision.')
 }
 case 'test':shock='price';return go('test')
 case 'review':reviewType=g.sample?'case':'current';return go('review')
 case 'activity':return go('activity')
 case 'chart':return chart(preview||g)
 case 'log':return deposit(g)
 case 'quote':return quote(g)
 case 'terms':return terms(g)
 case 'calendar':return calendar(g)
 case 'saveCalendar':saveAs(reminders(g),'text/calendar;charset=utf-8','Milestone-reminders.ics');sheet.close();return
 case 'paths':return paths(g)
 case 'pathWait':case 'pathPay':{
  stamp(g,$('[data-event][aria-pressed=true]').textContent+' · '+(act==='pathPay'?'Payment option':'Date option'),modes[act==='pathPay'?0:1]+' Test only. Active plan unchanged.')
  return go('activity')
 }
 case 'saveTest':{
  const a=afterEvent(g,{shock,shockRate:shock==='fx'?8:10})
  stamp(g,$('[data-event][aria-pressed=true]').textContent+' · test only',amountText(a.a.d)+' at month '+g.n+'. '+(a.monthly===null?'No remaining deposits.':money(a.monthly)+' per remaining payday to keep the date.')+' No change to the plan.')
  return go('activity')
 }
 case 'toggleReview':reviewType=reviewType==='case'?'current':'case';return go('review')
 case 'keep':return approveSplit(false,g)
 case 'approve':return approveSplit(true,g)
 case 'again':reviewChoice='';return go('review')
 case 'export':return download(g)
 case 'about':return about()
 case 'reset':return reset(g)
 case 'remove':try{localStorage.removeItem(storeKey)}catch{}personal=null;remember=false;active='sample';candidate=null;modes=[];return go('plan','Personal plan removed.')
 case 'undo':if(g.log.length){const v=g.log.pop();stamp(g,'Undid month '+(g.log.length+1),money(v.amount)+' removed from the deposit record.');return go('activity')}break
 }
})
render()

