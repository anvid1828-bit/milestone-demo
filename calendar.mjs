// All-day reminders only. The calendar never contains a goal name or rupee amount.
export function monthEnds(g,now=new Date()){
 const date=new Date(g.start+'T12:00:00'), dates=[]
 const compact=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('')
 for(let i=g.log.length+1;i<=g.n;i++){
  const d=new Date(date.getFullYear(),date.getMonth()+i+1,0,12)
  if(compact(d)>=compact(now)) dates.push(compact(d))
 }
 return dates
}
export function reminders(g,now=new Date()){
 const stamp=now.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Milestone//Monthly review//EN','CALSCALE:GREGORIAN']
 for(const date of monthEnds(g,now)){
  lines.push('BEGIN:VEVENT','UID:milestone-review-'+date+'@milestone.local','DTSTAMP:'+stamp,
   'DTSTART;VALUE=DATE:'+date,'TRANSP:TRANSPARENT','SUMMARY:Review your Milestone goal',
   'DESCRIPTION:Check the latest quote and record this month’s deposit.',
   'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT9H','DESCRIPTION:Review your Milestone goal','END:VALARM','END:VEVENT')
 }
 return [...lines,'END:VCALENDAR',''].join('\r\n')
}
