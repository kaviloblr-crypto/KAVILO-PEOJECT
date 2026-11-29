/* KAVILO demo booking engine. Browser-local simulation; replace storage adapter with a hosted API for production. */
(function(g){
const KEY='kavilo_bookings_v1',pad=n=>String(n).padStart(2,'0');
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
 if(b.trip==='fromAirport'&&b.timeMode==='slot'){const m=(b.timeChoice||'').match(/^(\d{1,2}):(\d{2})/);if(m){let h=Number(m[1]),n=Number(m[2]);if(/PM/i.test(b.timeChoice)&&h<12)h+=12;if(/AM/i.test(b.timeChoice)&&h===12)h=0;return minutes(b.date,pad(h)+':'+pad(n))}}
 if(b.trip==='fromAirport'&&b.timeMode==='exact')return minutes(b.date,b.timeChoice);
 if(b.trip==='toAirport'&&b.timeMode==='exact')return minutes(b.date,b.timeChoice);
 return null;
}
function actualLanding(b){const t=minutes(b.date,b.flightLandingTime);return t?plus(t,b.flightStatus==='delayed60'?60:0):null}
function normalize(s){return (s||'').toLowerCase().replace(/kempegowda international airport \(blr\)/g,'airport').replace(/[^a-z0-9]/g,'').trim()}
function calculate(rows){
 const result=rows.map(b=>({...b,basePickupMs:basePickup(b),pickupMs:basePickup(b),groupId:null,groupLabel:'Not grouped',routeStops:[],groupDelayMinutes:0}));
 const inbound=result.filter(b=>b.cab==='shared'&&b.trip==='fromAirport'&&b.flightLandingTime&&minutes(b.date,b.flightLandingTime));
 const byRoute={};
 inbound.forEach(b=>{const key=b.date+'|'+normalize(b.drop);(byRoute[key]||(byRoute[key]=[])).push(b)});
 Object.values(byRoute).forEach(list=>{
  list.sort((a,b)=>actualLanding(a)-actualLanding(b));
  const pools=[];
  list.forEach(b=>{
   const t=actualLanding(b);let target=null;
   for(const p of pools){
    const occupied=p.members.reduce((n,x)=>n+Number(x.passengers||1),0);
    if(occupied+Number(b.passengers||1)>3)continue;
    const sameGap=Math.min(...p.members.filter(x=>x.terminal===b.terminal).map(x=>Math.abs(t-actualLanding(x))/60000),Infinity);
    const otherGap=Math.min(...p.members.filter(x=>x.terminal!==b.terminal).map(x=>Math.abs(t-actualLanding(x))/60000),Infinity);
    if(sameGap<=45||otherGap<=60){target=p;break}
   }
   if(!target){target={members:[]};pools.push(target)}target.members.push(b);
  });
  pools.forEach((p,idx)=>{
   const ordered=[...p.members].sort((a,b)=>actualLanding(a)-actualLanding(b));
   const groupId='SC-'+p.members[0].date.replaceAll('-','')+'-'+String(idx+1).padStart(2,'0');
   const base=plus(actualLanding(ordered[0]),25);
   const delay=p.members.some(x=>x.flightStatus==='delayed30')?15:0;
   const stops=[];ordered.forEach(x=>{if(!stops.includes(x.terminal))stops.push(x.terminal)});
   ordered.forEach((x,i)=>{
    x.groupId=groupId;x.groupLabel=x.flightStatus==='delayed60'?'Moved to next group · '+groupId:groupId;
    x.groupDelayMinutes=delay;x.pickupMs=plus(base,delay);x.routeStops=stops;x.groupPosition=i+1;x.groupSize=ordered.length;
    x.groupStatus=x.flightStatus==='delayed60'?'Moved to next group after 1 hour+ delay':(delay?'Group adjusted +15 min':'Scheduled');
   });
  });
 });
 result.forEach(b=>{
  if(!b.groupId){b.pickupMs=(b.trip==='fromAirport'&&b.cab==='shared')?null:b.basePickupMs;b.groupLabel=b.cab==='personal'?'Private ride':(b.trip==='toAirport'?'Airport drop-off':'Awaiting flight grouping');b.routeStops=b.trip==='fromAirport'?[b.terminal]:[]}
  b.updatedPickupTime=hm(b.pickupMs);b.updatedPickupLabel=pretty(b.pickupMs);
 });
 return result;
}
function update(id,patch){const rows=all(),i=rows.findIndex(x=>x.id===id);if(i<0)return null;rows[i]={...rows[i],...patch,updatedAt:new Date().toISOString()};save(rows);return rows[i]}
g.KaviloBackend={all,save,get,upsert,update,calculate,minutes,hm,pretty,basePickup,KEY};
})(window);