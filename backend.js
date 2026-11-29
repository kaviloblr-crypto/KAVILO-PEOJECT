/* KAVILO demo booking engine. Browser-local simulation; replace storage adapter with a hosted API for production. */
(function(g){
const KEY='kavilo_bookings_v1', pad=n=>String(n).padStart(2,'0');
function all(){try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){return []}}
function save(rows){localStorage.setItem(KEY,JSON.stringify(rows));return rows}
function get(id){return all().find(x=>x.id===id)}
function upsert(row){const rows=all(),i=rows.findIndex(x=>x.id===row.id);if(i<0)rows.push(row);else rows[i]=row;save(rows);return row}
function minutes(date,time){if(!date||!time)return null;const d=new Date(date+'T'+time+':00');return Number.isNaN(d.getTime())?null:d.getTime()}
function hm(ms){if(!ms)return '';const d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes())}
function pretty(ms){if(!ms)return 'Pending flight timing';return new Date(ms).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})}
function plus(ms,n){return ms+n*60000}
function basePickup(b){
 if(b.trip==='toAirport'&&b.departureTime){const dep=minutes(b.date,b.departureTime);return dep?plus(dep,-120-(Number(b.travelMinutes)||45)):null}
 if(b.trip==='fromAirport'&&b.timeMode==='slot'){const match=(b.timeChoice||'').match(/^(\d{1,2}):(\d{2})/);if(match){let h=Number(match[1]),m=Number(match[2]);if(/PM/i.test(b.timeChoice)&&h<12)h+=12;if(/AM/i.test(b.timeChoice)&&h===12)h=0;return minutes(b.date,pad(h)+':'+pad(m))}}
 if(b.trip==='fromAirport'&&b.timeMode==='exact')return minutes(b.date,b.timeChoice);
 if(b.trip==='toAirport'&&b.timeMode==='exact')return minutes(b.date,b.timeChoice);
 return null;
}
function normalize(s){return (s||'').toLowerCase().replace(/kempegowda international airport \(blr\)/g,'airport').replace(/[^a-z0-9]/g,'').trim()}
function calculate(rows){
 const result=rows.map(b=>({...b,basePickupMs:basePickup(b),pickupMs:basePickup(b),groupId:null,groupLabel:'Not grouped',routeStops:[],groupDelayMinutes:0}));
 const inbound=result.filter(b=>b.cab==='shared'&&b.trip==='fromAirport'&&b.flightLandingTime&&minutes(b.date,b.flightLandingTime));
 const byRoute={};
 inbound.forEach(b=>{const k=b.date+'|'+normalize(b.drop);(byRoute[k]||(byRoute[k]=[])).push(b)});
 Object.values(byRoute).forEach(list=>{
  list.sort((a,b)=>minutes(a.date,a.flightLandingTime)-minutes(b.date,b.flightLandingTime));
  const pools=[];
  list.forEach(b=>{
   const t=minutes(b.date,b.flightLandingTime);
   let target=null;
   for(const p of pools){const first=p.members[0],firstT=minutes(first.date,first.flightLandingTime),same=p.members.some(x=>x.terminal===b.terminal);
    const gap=Math.abs(t-firstT)/60000;
    const sameTerminalGap=Math.min(...p.members.filter(x=>x.terminal===b.terminal).map(x=>Math.abs(t-minutes(x.date,x.flightLandingTime))/60000),Infinity);
    const otherTerminalGap=Math.min(...p.members.filter(x=>x.terminal!==b.terminal).map(x=>Math.abs(t-minutes(x.date,x.flightLandingTime))/60000),Infinity);
    if(sameTerminalGap<=45||otherTerminalGap<=60){target=p;break}
   }
   if(!target){target={members:[]};pools.push(target)}target.members.push(b);
  });
  pools.forEach((p,idx)=>{
   const active=p.members.filter(x=>x.flightStatus!=='delayed60');
   const removed=p.members.filter(x=>x.flightStatus==='delayed60');
   const groupId='SC-'+p.members[0].date.replaceAll('-','')+'-'+String(idx+1).padStart(2,'0');
   const ordered=[...active].sort((a,b)=>minutes(a.date,a.flightLandingTime)-minutes(b.date,b.flightLandingTime));
   const base=ordered.length?plus(minutes(ordered[0].date,ordered[0].flightLandingTime),25):null;
   const delay=active.some(x=>x.flightStatus==='delayed30')?15:0;
   const stops=[];
   ordered.forEach(x=>{if(!stops.includes(x.terminal))stops.push(x.terminal)});
   ordered.forEach((x,i)=>{x.groupId=groupId;x.groupLabel=groupId;x.groupDelayMinutes=delay;x.pickupMs=base?plus(base,delay):x.basePickupMs;x.routeStops=stops.length>1?stops:stops.length?[stops[0]]:[];x.groupPosition=i+1;x.groupSize=ordered.length;x.groupStatus=delay?'Group adjusted +15 min':'Scheduled'});
   removed.forEach((x,i)=>{x.groupId=groupId+'-NEXT';x.groupLabel='Next group / separate cab';x.pickupMs=plus(minutes(x.date,x.flightLandingTime),25);x.groupDelayMinutes=0;x.routeStops=[x.terminal];x.groupPosition=1;x.groupSize=1;x.groupStatus='Moved out · 1 hour+ delay'});
  });
 });
 result.forEach(b=>{
  if(!b.groupId){b.pickupMs=b.basePickupMs;b.groupLabel=b.cab==='personal'?'Private ride':(b.trip==='toAirport'?'Airport drop-off':'Awaiting flight grouping');b.routeStops=b.trip==='fromAirport'?[b.terminal]:[]}
  b.updatedPickupTime=hm(b.pickupMs);b.updatedPickupLabel=pretty(b.pickupMs);
 });
 return result;
}
function update(id,patch){const rows=all(),i=rows.findIndex(x=>x.id===id);if(i<0)return null;rows[i]={...rows[i],...patch,updatedAt:new Date().toISOString()};save(rows);return rows[i]}
g.KaviloBackend={all,save,get,upsert,update,calculate,minutes,hm,pretty,basePickup,KEY};
})(window);