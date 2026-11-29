const K='kavilo',D='kavilo_booking_draft',G=()=>JSON.parse(localStorage.getItem(K)||'{}'),S=o=>localStorage.setItem(K,JSON.stringify({...G(),...o})),Q=s=>document.querySelector(s);
function err(t){const e=Q('#toast');if(e){e.textContent=t;e.classList.add('show')}}
function splash(){setTimeout(()=>location.href='login.html',3000)}
function login(){Q('#send')?.addEventListener('click',()=>{const p=Q('#phone').value.trim();if(!/^[6-9]\d{9}$/.test(p))return err('Enter a valid 10-digit mobile number.');S({phone:p});Q('#otp').hidden=false;Q('#verify').hidden=false;Q('#send').hidden=true;err('Demo OTP: 123456. Live SMS is not configured.')});Q('#verify')?.addEventListener('click',()=>Q('#otp').value==='123456'?location.href='booking.html':err('Enter demo OTP 123456.'));Q('#guest')?.addEventListener('click',()=>location.href='booking.html')}
function booking(){
 let trip='toAirport',cab='shared',passengers=1,terminal='',pickupCoords=null,dropCoords=null,selectedDropAddress='',suggestTimer=null,suggestRequest=0;
 const setSelected=(selector,attr,value)=>document.querySelectorAll(selector).forEach(el=>el.classList.toggle('selected',el.getAttribute(attr)===value));
 const photonBase='https://photon.komoot.io';
 // Keep every forward Photon lookup inside the Bengaluru service area.
 const bengaluruBounds={west:77.35,south:12.75,east:77.95,north:13.25};
 const photonSearchUrl=(query,limit=20)=>photonBase+'/api/?limit='+limit+'&lang=en&countrycode=IN&bbox='+[bengaluruBounds.west,bengaluruBounds.south,bengaluruBounds.east,bengaluruBounds.north].join(',')+'&q='+encodeURIComponent(query);
 const inBengaluruIndia=(feature)=>{
  const coords=feature&&feature.geometry&&feature.geometry.coordinates,p=feature&&feature.properties||{};
  if(!coords||!Number.isFinite(Number(coords[0]))||!Number.isFinite(Number(coords[1])))return false;
  const lng=Number(coords[0]),lat=Number(coords[1]);
  if(lng<bengaluruBounds.west||lng>bengaluruBounds.east||lat<bengaluruBounds.south||lat>bengaluruBounds.north)return false;
  const country=String(p.country||'').trim().toLowerCase(),countryCode=String(p.countrycode||p.country_code||'').trim().toLowerCase();
  const state=String(p.state||'').trim().toLowerCase();
  if(country&&country!=='india'&&country!=='भारत')return false;
  if(countryCode&&countryCode!=='in')return false;
  if(state&&!['karnataka','ಕರ್ನಾಟಕ'].includes(state))return false;
  return true;
 };
 const normalizeAddress=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const bestPhotonMatch=(features,query)=>{
  const words=[...new Set(normalizeAddress(query).split(/\s+/).filter(Boolean))];
  const ranked=(features||[]).filter(inBengaluruIndia).map((feature,index)=>{
   const p=feature.properties||{},label=formatPhotonAddress(p),searchable=normalizeAddress([label,...Object.values(p)].join(' '));
   const matchedWords=words.reduce((n,word)=>n+(searchable.includes(word)?1:0),0);
   const exactPhrase=normalizeAddress(label).includes(normalizeAddress(query))?1:0;
   return {feature,coords:feature.geometry.coordinates,label,index,matchedWords,exactPhrase};
  }).filter(item=>item.label).sort((a,b)=>b.matchedWords-a.matchedWords||b.exactPhrase-a.exactPhrase||a.index-b.index);
  const best=ranked[0];
  // Do not attach a pin to an unrelated result when Photon lacks the typed shop/address.
  if(!best||best.matchedWords<Math.max(2,Math.ceil(words.length*0.3)))return null;
  return best;
 };
 const geocodeTypedDrop=async(address)=>{
  let q=String(address||'').trim();if(!q)return null;
  if(!/bengaluru|bangalore/i.test(q))q+=', Bengaluru, Karnataka, India';
  const response=await fetch(photonSearchUrl(q,20),{mode:'cors',cache:'no-store'});
  if(!response.ok)throw new Error('Photon typed-address lookup failed');
  const data=await response.json();
  let match=bestPhotonMatch(data.features||[],address);
  if(!match&&q!==address){
   const retry=await fetch(photonSearchUrl(address,20),{mode:'cors',cache:'no-store'});
   if(retry.ok){const retryData=await retry.json();match=bestPhotonMatch(retryData.features||[],address)}
  }
  return match;
 };
 const showMap=(target,lat,lng)=>{
  const map=Q(target);if(!map)return;
  const pad=0.008,bbox=[lng-pad,lat-pad,lng+pad,lat+pad].join('%2C');
  map.src='https://www.openstreetmap.org/export/embed.html?bbox='+bbox+'&layer=mapnik&marker='+lat+'%2C'+lng;
  map.hidden=false;
 };
 const hideMap=target=>{const map=Q(target);if(map){map.hidden=true;map.removeAttribute('src')}};
 const formatPhotonAddress=(p)=>{
  const street=[p.housenumber,p.street].filter(Boolean).join(' ');
  return [street,p.name&&p.name!==street?p.name:'',p.locality,p.district,p.city,p.state,p.postcode,p.country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(', ');
 };
 const setCoords=(which,lat,lng)=>{
  const target=which==='pickup'?'#pickupMap':'#dropMap';
  if(which==='pickup')pickupCoords={lat:Number(lat),lng:Number(lng)};
  else dropCoords={lat:Number(lat),lng:Number(lng)};
  showMap(target,Number(lat),Number(lng));
 };
 const clearSuggestions=()=>{const list=Q('#dropSuggestions');if(list){list.innerHTML='';list.hidden=true}};
 const draw=()=>{
  setSelected('[data-trip]','data-trip',trip);setSelected('[data-cab]','data-cab',cab);
  document.querySelectorAll('.terminal-choice').forEach(el=>el.classList.toggle('selected',el.dataset.terminal===terminal));
  Q('#pickupInputWrap').hidden=trip!=='toAirport';Q('#pickupTerminalWrap').hidden=trip!=='fromAirport';
  Q('#dropInputWrap').hidden=trip!=='fromAirport';Q('#dropTerminalWrap').hidden=trip!=='toAirport';
  Q('#useLocation').hidden=trip!=='toAirport';
  if(trip==='toAirport'){
   hideMap('#dropMap');clearSuggestions();
   if(pickupCoords)showMap('#pickupMap',pickupCoords.lat,pickupCoords.lng);
  }else{
   hideMap('#pickupMap');
   if(dropCoords)showMap('#dropMap',dropCoords.lat,dropCoords.lng);
  }
  Q('#passengerCount').textContent=passengers;Q('#minus').disabled=passengers<=1;Q('#plus').disabled=passengers>=3;
 };
 document.querySelectorAll('[data-trip]').forEach(el=>el.addEventListener('click',()=>{trip=el.dataset.trip;terminal='';draw()}));
 document.querySelectorAll('[data-cab]').forEach(el=>el.addEventListener('click',()=>{cab=el.dataset.cab;draw()}));
 document.querySelectorAll('.terminal-choice').forEach(el=>el.addEventListener('click',()=>{terminal=el.dataset.terminal;draw()}));
 Q('#minus').addEventListener('click',()=>{passengers=Math.max(1,passengers-1);draw()});
 Q('#plus').addEventListener('click',()=>{passengers=Math.min(3,passengers+1);draw()});
 const geocodeForMap=async(address,target,which)=>{
  try{
   let q=String(address||'').trim();if(!q)return;
   if(!/bengaluru|bangalore/i.test(q))q+=', Bengaluru, Karnataka, India';
   const response=await fetch(photonSearchUrl(q,20),{mode:'cors'});
   if(!response.ok)return;
   const data=await response.json(),match=bestPhotonMatch(data.features||[],address),coords=match&&match.coords;
   if(!coords||!Number.isFinite(Number(coords[0]))||!Number.isFinite(Number(coords[1])))return;
   if(which==='pickup'&&trip==='toAirport'&&Q('#pickup').value.trim()===address){pickupCoords={lat:Number(coords[1]),lng:Number(coords[0])};showMap(target,pickupCoords.lat,pickupCoords.lng)}
   if(which==='drop'&&trip==='fromAirport'&&Q('#drop').value.trim()===address){dropCoords={lat:Number(coords[1]),lng:Number(coords[0])};showMap(target,dropCoords.lat,dropCoords.lng)}
  }catch(error){console.warn('KAVILO Photon map lookup failed:',error)}
 };
 Q('#pickup').addEventListener('input',()=>{pickupCoords=null;hideMap('#pickupMap')});
 Q('#pickup').addEventListener('blur',()=>{const value=Q('#pickup').value.trim();if(value&&!pickupCoords)geocodeForMap(value,'#pickupMap','pickup')});
 Q('#drop').addEventListener('input',()=>{
  dropCoords=null;selectedDropAddress='';hideMap('#dropMap');clearSuggestions();
  const query=Q('#drop').value.trim(),token=++suggestRequest;
  if(suggestTimer)clearTimeout(suggestTimer);
  if(query.length<3)return;
  suggestTimer=setTimeout(async()=>{
   try{
    let q=query;
    if(!/bengaluru|bangalore/i.test(q))q+=', Bengaluru, Karnataka, India';
    else if(!/karnataka/i.test(q))q+=', Karnataka, India';
    else if(!/india/i.test(q))q+=', India';
    const response=await fetch(photonSearchUrl(q,20),{mode:'cors'});
    if(!response.ok)throw new Error('Photon request failed');
    const data=await response.json();if(token!==suggestRequest||trip!=='fromAirport')return;
    let features=(data.features||[]).filter(inBengaluruIndia);
    if(features.length<5){
     try{
      const broadResponse=await fetch(photonSearchUrl(query,20),{mode:'cors'});
      if(broadResponse.ok){
       const broadData=await broadResponse.json();
       if(token!==suggestRequest||trip!=='fromAirport')return;
       const seen=new Set(features.map(feature=>JSON.stringify(feature.geometry&&feature.geometry.coordinates)));
       features=features.concat((broadData.features||[]).filter(feature=>{
        if(!inBengaluruIndia(feature))return false;
        const key=JSON.stringify(feature.geometry.coordinates);
        if(seen.has(key))return false;
        seen.add(key);return true;
       }));
      }
     }catch(error){console.warn('KAVILO Photon broad address lookup failed:',error)}
    }
    const list=Q('#dropSuggestions');list.innerHTML='';
    const typedWords=[...new Set(normalizeAddress(query).split(/\s+/).filter(Boolean))];
    const ranked=features.map((feature,index)=>{
     const coords=feature.geometry&&feature.geometry.coordinates,p=feature.properties||{},label=formatPhotonAddress(p);
     if(!coords||!label||!Number.isFinite(Number(coords[0]))||!Number.isFinite(Number(coords[1])))return null;
     const searchable=normalizeAddress([label,...Object.values(p)].join(' '));
     const matchedWords=typedWords.reduce((count,word)=>count+(searchable.includes(word)?1:0),0);
     const exactPhrase=normalizeAddress(label).includes(normalizeAddress(query))?1:0;
     return {feature,coords,label,index,matchedWords,exactPhrase};
    }).filter(Boolean).sort((a,b)=>b.matchedWords-a.matchedWords||b.exactPhrase-a.exactPhrase||a.index-b.index).slice(0,5);
    ranked.forEach(item=>{
     const option=document.createElement('button');option.type='button';option.className='address-suggestion';option.textContent=item.label;
     option.addEventListener('click',()=>{
      Q('#drop').value=item.label;selectedDropAddress=item.label;dropCoords={lat:Number(item.coords[1]),lng:Number(item.coords[0])};
      showMap('#dropMap',dropCoords.lat,dropCoords.lng);clearSuggestions();
     });
     list.appendChild(option);
    });
    list.hidden=!list.children.length;
   }catch(error){console.warn('KAVILO Photon address suggestions failed:',error)}
  },300);
 });
 Q('#useLocation').addEventListener('click',()=>{
  if(!navigator.geolocation){err('Could not get location. Please type address manually.');return}
  const button=Q('#useLocation');button.disabled=true;button.textContent='Getting your location…';
  navigator.geolocation.getCurrentPosition(async position=>{
   try{
    const lat=Number(position.coords.latitude),lng=Number(position.coords.longitude);
    const response=await fetch(photonBase+'/reverse?lat='+encodeURIComponent(lat)+'&lon='+encodeURIComponent(lng)+'&lang=en',{mode:'cors'});
    if(!response.ok)throw new Error('Reverse geocoding failed');
    const data=await response.json(),feature=data&&data.features&&data.features[0];
    const address=feature?formatPhotonAddress(feature.properties||{}):'';
    if(!address)throw new Error('Address not found');
    Q('#pickup').value=address;pickupCoords={lat,lng};showMap('#pickupMap',lat,lng);
   }catch(error){err('Could not get location. Please type address manually.')}
   finally{button.disabled=false;button.textContent='Use my current location'}
  },()=>{
   err('Could not get location. Please type address manually.');
   button.disabled=false;button.textContent='Use my current location';
  },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
 });
 Q('#bookingForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const pickup=trip==='toAirport'?Q('#pickup').value.trim():'Terminal '+(terminal==='T1'?'1':'2');
  const drop=trip==='toAirport'?'Terminal '+(terminal==='T1'?'1':'2'):Q('#drop').value.trim();
  if(!terminal)return err('Please choose Terminal 1 or Terminal 2.');
  if(trip==='toAirport'&&!pickup)return err('Enter pickup address in Bengaluru.');
  if(trip==='fromAirport'&&!drop)return err('Enter drop address in Bengaluru.');
  if(trip==='fromAirport'&&selectedDropAddress!==drop){
   // Preserve the user's typed destination; only attach coordinates for a relevant Bengaluru match.
   dropCoords=null;hideMap('#dropMap');
   try{
    const best=await geocodeTypedDrop(drop);
    if(best&&Q('#drop').value.trim()===drop){
     dropCoords={lat:Number(best.coords[1]),lng:Number(best.coords[0])};
     showMap('#dropMap',dropCoords.lat,dropCoords.lng);
    }
   }catch(error){console.warn('KAVILO typed destination geocoding failed:',error)}
  }
  const row={trip,cab:cab==='shared'?'shared':'personal',vehicle:cab==='shared'?null:cab,passengers:cab==='shared'?passengers:(cab==='sedan'?4:5),pickup,drop,terminal};
  if(trip==='toAirport'&&pickupCoords){row.pickupLat=pickupCoords.lat;row.pickupLng=pickupCoords.lng}
  if(trip==='fromAirport'&&dropCoords){row.dropLat=dropCoords.lat;row.dropLng=dropCoords.lng}
  localStorage.setItem(D,JSON.stringify(row));location.href='details.html';
 });
 draw();
}
function money(n){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n)}
function details(){
 const d=JSON.parse(localStorage.getItem(D)||'null');if(!d)return location.href='booking.html';
 Q('#summaryTrip').textContent=d.trip==='toAirport'?'City to Airport':'Airport to City';Q('#summaryRoute').textContent=d.pickup+' → '+d.drop;Q('#summaryCab').textContent=d.cab==='shared'?'Shared Cab':(d.vehicle==='suv'?'Personal Cab · SUV':'Personal Cab · Sedan');Q('#summaryPassengers').textContent=d.passengers+' passenger'+(d.passengers===1?'':'s');
 const slots=['5:00–6:00 AM','6:00–7:00 AM','7:00–8:00 AM','8:00–9:00 AM','9:00–10:00 AM','10:00–11:00 AM','11:00 AM–12:00 PM','12:00–1:00 PM','1:00–2:00 PM','2:00–3:00 PM','3:00–4:00 PM','4:00–5:00 PM','5:00–6:00 PM','6:00–7:00 PM','7:00–8:00 PM','8:00–9:00 PM','9:00–10:00 PM','10:00–11:00 PM','11:00 PM–12:00 AM'];
 const slot=Q('#timeChoice'),shared=d.cab==='shared',cityShared=shared&&d.trip==='toAirport';
 let routePromise=null,routeInfo=null,slotStartMs=null,slotEndMs=null,slotReady=false,requestToken=0;
 slot.innerHTML='';
 const fmt=x=>x.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'});
 const showTimingWarning=(message)=>{
  const note=Q('#timingNote');note.hidden=false;note.textContent=message;note.classList.add('warning');
 };
 const clearTimingWarning=()=>{
  const note=Q('#timingNote');note.hidden=false;note.textContent='We will take care of your flight timing.';note.classList.remove('warning');
 };
 const getRouteMinutes=async()=>{
  if(routePromise)return routePromise;
  routePromise=(async()=>{
   try{
    let address=String(d.pickup||'').trim();
    if(!address)throw new Error('Pickup address is empty');
    if(!/bengaluru|bangalore/i.test(address))address+=', Bengaluru, Karnataka, India';
    // Photon is used for browser-friendly OpenStreetMap geocoding; Nominatim's public
    // service can reject browser-origin requests under its usage policy.
    let coords;
    if(Number.isFinite(Number(d.pickupLat))&&Number.isFinite(Number(d.pickupLng))){
     coords=[Number(d.pickupLng),Number(d.pickupLat)];
    }else{
     const geoUrl='https://photon.komoot.io/api/?limit=1&lang=en&lat=12.9716&lon=77.5946&q='+encodeURIComponent(address);
     const geoResponse=await fetch(geoUrl,{mode:'cors',cache:'no-store'});
     if(!geoResponse.ok)throw new Error('OpenStreetMap geocoding HTTP '+geoResponse.status);
     const geo=await geoResponse.json();
     coords=geo&&geo.features&&geo.features[0]&&geo.features[0].geometry&&geo.features[0].geometry.coordinates;
     if(!coords||!Number.isFinite(Number(coords[0]))||!Number.isFinite(Number(coords[1])))throw new Error('Pickup address could not be geocoded');
    }
    const routeUrl='https://router.project-osrm.org/route/v1/driving/'+Number(coords[0])+','+Number(coords[1])+';77.7066,13.1986?overview=false&alternatives=false&steps=false';
    const routeResponse=await fetch(routeUrl,{mode:'cors',cache:'no-store'});
    if(!routeResponse.ok)throw new Error('OSRM HTTP '+routeResponse.status);
    const route=await routeResponse.json();
    if(route.code!=='Ok'||!route.routes||!route.routes.length||!Number.isFinite(Number(route.routes[0].duration)))throw new Error('OSRM returned no drivable route');
    const roadMinutes=Math.max(1,Math.ceil(Number(route.routes[0].duration)/60));
    return {roadMinutes,totalMinutes:roadMinutes+30,source:'OSRM'};
   }catch(error){
    console.warn('KAVILO OSRM route lookup failed:',error);
    return {roadMinutes:90,totalMinutes:90,source:'fallback',reason:error&&error.message?error.message:'Network/CORS error'};
   }
  })();
  return routePromise;
 };
 const updateSlot=async()=>{
  const token=++requestToken;
  slot.innerHTML='';slotReady=false;slotStartMs=null;slotEndMs=null;clearTimingWarning();
  const date=Q('#date').value,flight=Q('#departureTime').value;
  if(!date||!flight){
   slot.add(new Option('Pickup slot will appear here',''));slot.value='';
   Q('#timeHelp').textContent='Enter Flight Departure Time to calculate your pickup slot.';
   return;
  }
  slot.add(new Option('Calculating pickup slot…',''));slot.value='';
  Q('#timeHelp').textContent='Calculating road travel time from your pickup address to Bengaluru airport…';
  const route=await getRouteMinutes();
  if(token!==requestToken)return;
  const flightMs=new Date(date+'T'+flight+':00').getTime();
  const target=flightMs-(120+route.totalMinutes)*60000;
  const startDate=new Date(target);startDate.setMinutes(0,0,0);
  slotStartMs=startDate.getTime();slotEndMs=slotStartMs+3600000;
  const label=fmt(new Date(slotStartMs))+'–'+fmt(new Date(slotEndMs));
  slot.innerHTML='';slot.add(new Option(label,label));slot.value=label;slotReady=true;
  const routeText=route.source==='OSRM'?'OSRM road estimate: '+route.roadMinutes+' min + 30 min extra buffer.':'Route lookup unavailable ('+route.reason+'); using 90-minute fallback travel time.';
  Q('#timeHelp').textContent=routeText+' Your cab may arrive anytime in this 1-hour slot. The driver will call 10–15 minutes before arrival.';
  if(slotStartMs<=Date.now())showTimingWarning('This pickup slot has already passed. Please select a later flight.');
 };
 if(cityShared){
  slot.add(new Option('Pickup slot will appear here',''));
  updateSlot();Q('#date').addEventListener('change',updateSlot);Q('#departureTime').addEventListener('input',updateSlot);
 }else{slots.forEach(s=>slot.add(new Option(s,s)))}
 slot.hidden=!shared;slot.required=shared;Q('#exactTime').hidden=shared;Q('#exactTime').required=!shared;Q('#timeLabel').textContent=shared?'Pickup time slot':'Exact pickup time';
 if(!cityShared)Q('#timeHelp').textContent=shared?'Your cab may arrive anytime within this 1-hour window. The driver will call 10–15 minutes before arrival.':'Your personal cab is scheduled for the exact time you select.';
 Q('#departureField').hidden=d.trip!=='toAirport';Q('#departureTime').required=d.trip==='toAirport';
 const today=new Date();Q('#date').min=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);if(G().phone)Q('#phone').value=G().phone;
 Q('#detailsForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const date=Q('#date').value,name=Q('#name').value.trim(),phone=Q('#phone').value.trim(),flight=Q('#flightNumber').value.trim(),departureTime=Q('#departureTime').value;
  if(!name){Q('#name').focus();return err('Enter passenger name.')}
  if(!date||!phone)return err('Please complete the required travel and passenger details.');
  if(!/^[6-9]\d{9}$/.test(phone))return err('Enter a valid 10-digit mobile number.');
  if(date<new Date().toISOString().slice(0,10))return err('Choose today or a future travel date.');
  if(d.trip==='toAirport'&&!departureTime)return err('Enter your Flight Departure Time.');
  let timeChoice=shared?slot.value:Q('#exactTime').value,travelMinutes=0,roadTravelMinutes=0,travelTimeSource='not-applicable';
  if(cityShared){
   if(!slotReady){await updateSlot();if(!slotReady)return err('Pickup slot is still being calculated. Please try Continue again.')}
   timeChoice=slot.value;
   const route=routeInfo||await getRouteMinutes();travelMinutes=route.totalMinutes;roadTravelMinutes=route.roadMinutes;travelTimeSource=route.source;
   if(slotEndMs<=Date.now()){
    const message='This pickup slot has already passed. Please select a later flight.';
    showTimingWarning(message);
    window.alert(message);
    return;
   }
   if(slotStartMs-Date.now()<120*60000){
    const message='Shared cab must be booked at least 2 hours before pickup time.';
    showTimingWarning(message);
    window.alert(message);
   }
  }
  if(!timeChoice)return err('Please select a pickup time.');
  const id='KVL'+Date.now().toString().slice(-8);
  const row={...d,id,date,name,phone,flight,departureTime,flightStatus:'onTime',flightLandingTime:'',timeMode:shared?'slot':'exact',timeChoice,travelMinutes,roadTravelMinutes,travelTimeSource,createdAt:new Date().toISOString()};
  window.KaviloBackend.upsert(row);S({bookingId:id,phone});localStorage.removeItem(D);location.href='confirmation.html';
 });
}
function confirmation(){const b=()=>window.KaviloBackend.get(G().bookingId);function render(){const row=b();if(!row)return location.href='booking.html';const computed=window.KaviloBackend.calculate(window.KaviloBackend.all()).find(x=>x.id===row.id)||row;Q('#bookingId').textContent=row.id;Q('#trip').textContent=row.trip==='toAirport'?'City to Airport':'Airport to City';Q('#route').textContent=row.pickup+' → '+row.drop;Q('#cab').textContent=row.cab==='shared'?'Shared Cab':('Personal Cab · '+String(row.vehicle||'sedan').toUpperCase());Q('#pax').textContent=row.passengers+' passenger'+(row.passengers===1?'':'s');Q('#terminal').textContent=row.terminal;Q('#when').textContent=computed.updatedPickupLabel;Q('#flight').textContent=row.flight||'Not provided';Q('#name').textContent=row.name;Q('#phone').textContent=row.phone;Q('#travelDate').textContent=row.date;Q('#vehicle').textContent=row.vehicle?row.vehicle.toUpperCase():'—'}
 render();Q('#refreshBooking').onclick=render;window.addEventListener('storage',render);Q('#again').onclick=()=>{S({bookingId:null});location.href='booking.html'}}
document.addEventListener('DOMContentLoaded',()=>({splash,login,booking,details,confirmation})[document.body.dataset.page]?.());