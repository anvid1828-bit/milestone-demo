// The entire calculator runs locally. Month-end deposits, effective annual rates.
export function today(){
 const now=new Date()
 return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
}
export function sample(){
 return {name:'Bike',p:120000,b:40000,m:3000,n:24,i:5,steady:true,loss:true,lock:'both',sample:true,stamp:today(),start:today(),cash:20,log:[],hist:[]}
}
export function reserve(f){
 if(!f.loss)return 100
 const min=f.steady&&f.n>6?20:40
 // Use at least two normal payments as a cash buffer, rounded in ten-point steps.
 return Math.min(100,Math.max(min, f.b>0?Math.ceil(20*f.m/f.b)*10: f.m>0?100:min))
}
export const rate=cash=>.07-.04*cash/100
export const factor=(annual,n)=>(1+annual)**(n/12)
const inc=(v,r)=>v*factor(r,1)
// A split change at a review only touches subsequent payments. Older lots stay on their own rates.
export function lots(g){
 const pot={[g.cash]:g.b}
 for(const x of g.log){
  for(const s in pot)pot[s]=inc(pot[s],rate(+s))
  pot[x.cash]=(pot[x.cash]||0)+x.amount
 }
 return pot
}
export function proj(g,opt={}){
 const {n=g.n,m=g.m,cash=g.future??g.cash,changeAt=g.log.length,shock='',shockRate=10}=opt
 const k=g.log.length, pot=lots(g), left=n-k
 let v=Object.values(pot).reduce((a,b)=>a+b,0),path=[]
 const event=opt.event??Math.min(k+Math.max(0,g.n-k-1),Math.max(k,shock==='dip'?18:shock==='cut'?6:12))
 const price=t=>g.p*factor(g.i/100,t-(g.quoted||0))
 const target=t=>t>=event&&shock==='price'?g.p*factor(shockRate/100,event-(g.quoted||0))*factor(g.i/100,t-event):price(t)*(shock==='fx'&&t>=event?1+shockRate/100:1)
 const row=t=>({t,v,target:target(t),d:v-target(t)})
 path.push(row(k))
 for(let t=k+1;t<=n;t++){
  for(const s in pot){
   const r=rate(+s)-(shock==='cut'&&t>event?.005*(1-Number(s)/100):0)
   pot[s]=inc(pot[s],r)
  }
  const split=g.scheduled && t>g.scheduled.start && opt.cash===undefined ? g.scheduled.cash : t>changeAt?cash:(g.future??g.cash)
  if(!(shock==='pause'&&t>event&&t<=event+2))pot[split]=(pot[split]||0)+(t>event&&opt.mAfter!==undefined?opt.mAfter:m)
  v=Object.values(pot).reduce((a,b)=>a+b,0)
  path.push(row(t))
 }
 return {...path.at(-1),path,event,left}
}
export function need(g,options={}){
 const a=proj(g,{...options,m:0}),b=proj(g,{...options,m:100})
 return a.d>=0?0:b.v===a.v?null:Math.ceil((-a.d*100)/(b.v-a.v)-1e-7)
}
export function earliest(g,opt={},first=g.n+1){
 const a=proj(g,{...opt,n:36})
 return a.path.find(x=>x.t>=first&&x.d>=0)
}
export function afterEvent(g,options){
 const a=proj(g,options)
 const at=a.path.find(p=>p.t===a.event)
 const rest=options.shock==='pause'?Math.max(0,g.n-a.event-2):g.n-a.event
 const zero=proj(g,{...options,mAfter:0})
 const u=(proj(g,{...options,mAfter:100}).v-zero.v)/100
 return {a,rest,at,monthly:rest?Math.max(0,Math.ceil(g.m-a.d/u-1e-8)):null,wait:earliest(g,{...options,event:a.event})}
}
// Local prototype-based text classifier. Character trigrams match short free-text goal descriptions.
// The classifier can suggest a category only. It cannot choose a contribution, risk limit or plan.
const examples={
 'Bike':['bike motorcycle scooter scooty two wheeler','mujhe ek bike leni hai','बाइक मोटरसाइकिल स्कूटर'],
 'Laptop':['laptop computer macbook gaming pc','naya laptop kharidna hai','लैपटॉप कंप्यूटर'],
 'Camera':['camera dslr mirrorless photography lens','कैमरा फोटोग्राफी'],
 'Course fees':['college tuition course fees study exam coaching','college fees bharni hai','कॉलेज फीस पढ़ाई'],
 'Trip':['trip travel holiday vacation flights tickets','ghoomne jana hai','यात्रा घूमना'],
 'Rent deposit':['rent house flat deposit shift hostel apartment','किराया मकान'],
 'Phone':['iphone phone mobile smartphone android','फोन मोबाइल']
}
const grams=s=>new Set(s.toLowerCase().split(/\s+/).flatMap(w=>[...('  '+w+'  ')].slice(2).map((_,i)=>('  '+w+'  ').slice(i,i+3))))
export function interpret(raw){
 let s=raw.toLowerCase().replace(/[०-९]/g,d=>d.charCodeAt(0)-2406).replace(/(\d),(?=\d)/g,'$1').replace(/\b(do|teen|ek|two|three|one)\b|दो|तीन|एक/g,w=>({do:2,teen:3,ek:1,two:2,one:1,three:3,'दो':2,'तीन':3,'एक':1}[w]))
 const x=grams(raw);let name='',score=.16
 for(const [label,ex] of Object.entries(examples)){
  for(const line of ex){const y=grams(line);const hit=[...x].filter(a=>y.has(a)).length/Math.sqrt(x.size*y.size)
   if(hit>score){score=hit;name=label}}
 }
 const time=s.match(/(\d+)\s*(years?|yrs?|saal|sal\b|साल|months?|mos?\b|mahine|महीने|माह)/i)
 const n=time?Number(time[1])*(/year|yr|saal|sal|साल/.test(time[2])?12:1):null
 const out={name,n};if(time)s=s.replace(time[0],' ')
 let unlabelled=[]
 for(const found of s.matchAll(/(\d+(?:\.\d+)?)\s*(lakh?s?|lac|k\b|thousand|hazaar|hazar|हजार|हज़ार|लाख)?/gu)){
  const unit=found[2]||'';const a=Math.round(Number(found[1])*(/la|लाख/.test(unit)?100000:unit?1000:1))
  const pre=s.slice(Math.max(0,found.index-26),found.index).trim(),post=s.slice(found.index+found[0].length).trim()
  if(/^(%|percent)/.test(post)){out.i=+found[1];continue}
  const saved=/(saved|already have|bachat|बचत|जमा)\s*(rs\.?|₹)?\s*$/.test(pre)
  if(/^(saved|already saved|जमा)/.test(post))out.b=a
  else if(/^(a month|\/mo|per month|monthly|हर महीने|mahine|हर माह)/.test(post)||/(monthly|mahine ke|हर महीने|महीने के|per month)\s*(₹)?$/.test(pre))out.m=a
  else if(saved)out.b=a
  else unlabelled.push(a)
 }
 if(unlabelled.length===1)out.p=unlabelled[0]
 return out
}

