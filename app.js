/* Shared keyless Bengaluru location picker. Reusable by future panels via KaviloLocationPicker.create(). */
window.KaviloLocationPicker=window.KaviloLocationPicker||(()=>{
 const bounds={west:77.30,south:12.70,east:77.85,north:13.20};
 let queue=Promise.resolve(),lastRequestAt=0;
 const inside=(lat,lon)=>Number.isFinite(Number(lat))&&Number.isFinite(Number(lon))&&Number(lon)>=bounds.west&&Number(lon)<=bounds.east&&Number(lat)>=bounds.south&&Number(lat)<=bounds.north;
 const inIndiaBengaluru=item=>{
  const a=item&&item.address||{},lat=Number(item&&item.lat),lon=Number(item&&item.lon);
  return inside(lat,lon)&&String(a.country_code||'').toLowerCase()==='in'&&(!a.state||/karnataka/i.test(a.state));
 };
 const distanceFromBengaluru=(lat,lon)=>{
  const rad=value=>value*Math.PI/180, dLat=rad(Number(lat)-12.97),dLon=rad(Number(lon)-77.59);
  const a=Math.sin(dLat/2)**2+Math.cos(rad(12.97))*Math.cos(rad(Number(lat)))*Math.sin(dLon/2)**2;
  return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
 };
 const suggestionLabel=item=>{
  const a=item.address||{},name=String(item.name||String(item.display_name||'').split(',')[0]).trim();
  const candidates=[a.suburb,a.neighbourhood,a.quarter,a.residential,a.city_district,a.town,a.village,a.municipality,a.city];
  const areas=[];
  for(const value of candidates){
   const part=String(value||'').trim();
   if(part&&!/^bengaluru$|^bangalore$/i.test(part)&&part.toLowerCase()!==name.toLowerCase()&&!areas.some(x=>x.toLowerCase()===part.toLowerCase()))areas.push(part);
   if(areas.length===2)break;
  }
  const postcode=String(a.postcode||'').trim();
  const suffix=[...areas,...(postcode?[postcode]:[])].join(', ');
  return suffix?name+' - '+suffix:String(item.display_name||name);
 };
 const request=url=>{
  const run=async()=>{
   const wait=Math.max(0,1000-(Date.now()-lastRequestAt));
   if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
   lastRequestAt=Date.now();
   const response=await fetch(url,{mode:'cors',cache:'no-store'});
   if(!response.ok)throw new Error('Nominatim HTTP '+response.status);
   return response.json();
  };
  const task=queue.then(run,run);queue=task.catch(()=>{});return task;
 };
 const search=async query=>{
  const q=String(query||'').trim();if(!q)return [];
  const params=new URLSearchParams({format:'jsonv2',q,addressdetails:'1',limit:'10',viewbox:'77.30,12.70,77.85,13.20',bounded:'1',countrycodes:'in',lat:'12.97',lon:'77.59'});
  const rows=await request('https://nominatim.openstreetmap.org/search?'+params.toString());
  return (Array.isArray(rows)?rows:[])
   .filter(item=>inside(item&&item.lat,item&&item.lon)&&inIndiaBengaluru(item))
   .sort((a,b)=>distanceFromBengaluru(a.lat,a.lon)-distanceFromBengaluru(b.lat,b.lon))
   .slice(0,5);
 };
 const reverse=async(lat,lon)=>{
  if(!inside(lat,lon))throw new Error('Choose a pickup location within Bengaluru.');
  const params=new URLSearchParams({format:'jsonv2',lat:String(lat),lon:String(lon),zoom:'18',addressdetails:'1'});
  const item=await request('https://nominatim.openstreetmap.org/reverse?'+params.toString());
  if(!item||!inIndiaBengaluru(item)||!item.display_name)throw new Error('Address not found within Bengaluru.');
  return item;
 };
 const geocode=async query=>{const rows=await search(query);return rows[0]||null};
 const create=options=>{
  const input=document.getElementById(options.inputId),list=document.getElementById(options.suggestionsId),mapEl=document.getElementById(options.mapId);
  if(!input||!list||!mapEl||!window.L)throw new Error('Location picker elements or Leaflet are unavailable.');
  let coords=null,marker=null,timer=null,token=0,visible=false;
  const map=L.map(mapEl,{zoomControl:true}).setView([12.97,77.59],12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,tileSize:256,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
  const markerIcon=L.divIcon({className:'kavilo-location-marker',html:'<span></span>',iconSize:[22,22],iconAnchor:[11,11]});
  const notify=()=>options.onChange&&options.onChange(coords?{lat:coords.lat,lng:coords.lng}:null);
  const clearList=()=>{list.innerHTML='';list.hidden=true};
  const show=()=>{mapEl.hidden=false;visible=true;requestAnimationFrame(()=>map.invalidateSize())};
  const hide=()=>{mapEl.hidden=true;visible=false;};
  const reverseAt=async(lat,lon,expectedToken)=>{
   try{
    const item=await reverse(lat,lon);
    if(expectedToken!==undefined&&expectedToken!==token)return;
    input.value=item.display_name;coords={lat:Number(lat),lng:Number(lon)};notify();return true;
   }catch(error){if(expectedToken===undefined||expectedToken===token)console.warn('KAVILO Nominatim reverse lookup:',error);return false}
  };
  const setPosition=(lat,lon,{address,zoom=16}={})=>{
   lat=Number(lat);lon=Number(lon);
   if(!inside(lat,lon))return false;
   coords={lat,lng:lon};
   if(!marker)marker=L.marker([lat,lon],{draggable:true,icon:markerIcon}).addTo(map);
   else marker.setLatLng([lat,lon]);
   marker.off('dragend').on('dragend',()=>{
    const p=marker.getLatLng();if(!inside(p.lat,p.lng)){if(coords)marker.setLatLng([coords.lat,coords.lng]);return}
    const current=++token;coords={lat:p.lat,lng:p.lng};notify();reverseAt(p.lat,p.lng,current);
   });
   show();map.setView([lat,lon],zoom);if(address)input.value=address;notify();
   return true;
  };
  map.on('click',event=>{const p=event.latlng;if(!inside(p.lat,p.lng))return;setPosition(p.lat,p.lng);const current=++token;reverseAt(p.lat,p.lng,current)});
  input.addEventListener('input',()=>{
   token++;coords=null;notify();clearList();if(timer)clearTimeout(timer);
   if(marker){map.removeLayer(marker);marker=null}hide();
   const q=input.value.trim();if(q.length<3)return;
   const current=token;
   timer=setTimeout(async()=>{
    try{
     const rows=await search(q);if(current!==token)return;
     if(rows.length){
      rows.forEach(item=>{
       const label=suggestionLabel(item);
       const button=document.createElement('button');button.type='button';button.className='address-suggestion';button.textContent=label;button.setAttribute('role','option');
       button.addEventListener('click',()=>{
        token++;input.value=label;clearList();setPosition(Number(item.lat),Number(item.lon),{address:label});
       });
       list.appendChild(button);
      });
     }else{
      const message=document.createElement('div');message.className='address-suggestion';message.textContent='No results in Bengaluru. Try short building name';message.setAttribute('role','status');list.appendChild(message);
      const useAddress=document.createElement('button');useAddress.type='button';useAddress.className='address-suggestion';useAddress.textContent='Use this address: '+q;useAddress.setAttribute('role','option');
      useAddress.addEventListener('click',async()=>{
       const expected=++token;useAddress.disabled=true;useAddress.textContent='Checking address…';
       try{
        const item=await geocode(q);
        if(expected!==token)return;
        if(item){const label=suggestionLabel(item);input.value=label;clearList();setPosition(Number(item.lat),Number(item.lon),{address:label})}
        else{useAddress.disabled=false;useAddress.textContent='Use this address: '+q;err('This address could not be located within Bengaluru. Try a shorter building or area name.')}
       }catch(error){if(expected===token){useAddress.disabled=false;useAddress.textContent='Use this address: '+q;err('Could not check this address. Please try again.')}}
      });
      list.appendChild(useAddress);
     }
     list.hidden=false;
    }catch(error){if(current===token)console.warn('KAVILO Nominatim suggestions failed:',error)}
   },500);
  });
  input.addEventListener('keydown',event=>{if(event.key==='Escape')clearList()});
  return {
   getCoords:()=>coords?{lat:coords.lat,lng:coords.lng}:null,
   setLocation:async(lat,lon)=>{
    if(!setPosition(lat,lon))return false;
    const current=++token;return await reverseAt(Number(lat),Number(lon),current);
   },
   setPosition:(lat,lon,address)=>setPosition(lat,lon,{address}),
   geocode:async address=>{const item=await geocode(address);if(item)setPosition(Number(item.lat),Number(item.lon),{address});return item},
   clear:()=>{token++;coords=null;notify();clearList();if(marker){map.removeLayer(marker);marker=null}hide()},
   show,hide,invalidate:()=>{if(visible)map.invalidateSize()}
  };
 };
 return {create,search,reverse,geocode,inside,bounds};
})();
const K='kavilo',D='kavilo_booking_draft',G=()=>JSON.parse(localStorage.getItem(K)||'{}'),S=o=>localStorage.setItem(K,JSON.stringify({...G(),...o})),Q=s=>document.querySelector(s);
function err(t){const e=Q('#toast');if(e){e.textContent=t;e.classList.add('show')}}
function splash(){setTimeout(()=>location.href='login.html',2000)}
function login(){Q('#loginButton')?.addEventListener('click',()=>{const name=Q('#fullName').value.trim(),phone=Q('#phone').value.trim(),otp=Q('#otp').value.trim();if(!name)return err('Enter your full name.');if(!/^[6-9]\d{9}$/.test(phone))return err('Enter a valid 10-digit mobile number starting with 6, 7, 8 or 9.');if(otp!=='1234')return err('Enter demo OTP 1234.');localStorage.setItem('kavilo_user',JSON.stringify({name,phone}));S({phone});location.href='booking.html'});Q('#guest')?.addEventListener('click',()=>{localStorage.setItem('kavilo_user',JSON.stringify({name:'Guest',phone:''}));location.href='booking.html'})}
function booking(){
 const user=JSON.parse(localStorage.getItem('kavilo_user')||'{"name":"Guest","phone":""}');
 const welcome=Q('#bookingWelcome');if(welcome)welcome.textContent='Hi, '+(user.name||'Guest');
 Q('#logout')?.addEventListener('click',()=>{localStorage.removeItem('kavilo_user');location.href='login.html'});
 let trip='toAirport',cab='shared',passengers=1,terminal='',pickupCoords=null,dropCoords=null;
 const setSelected=(selector,attr,value)=>document.querySelectorAll(selector).forEach(el=>el.classList.toggle('selected',el.getAttribute(attr)===value));
 const pickupPicker=window.KaviloLocationPicker.create({inputId:'pickup',suggestionsId:'pickupSuggestions',mapId:'pickupMap',onChange:value=>{pickupCoords=value}});
 const dropPicker=window.KaviloLocationPicker.create({inputId:'drop',suggestionsId:'dropSuggestions',mapId:'dropMap',onChange:value=>{dropCoords=value}});
 const draw=()=>{
  setSelected('[data-trip]','data-trip',trip);setSelected('[data-cab]','data-cab',cab);
  document.querySelectorAll('.terminal-choice').forEach(el=>el.classList.toggle('selected',el.dataset.terminal===terminal));
  Q('#cityPickupField').hidden=trip!=='toAirport';Q('#cityDropField').hidden=trip!=='toAirport';
  Q('#airportCityFields').hidden=trip!=='fromAirport';
  Q('#pickupInputWrap').hidden=trip!=='toAirport';Q('#pickupTerminalWrap').hidden=trip!=='fromAirport';
  Q('#dropInputWrap').hidden=trip!=='fromAirport';Q('#dropTerminalWrap').hidden=trip!=='toAirport';
  Q('#useLocation').hidden=trip!=='toAirport';
  const point=terminal==='T1'?'Parking 4':terminal==='T2'?'Terminal 2 Basement 2':'Select a terminal to see the pickup point.';
  Q('#airportPickupPoint').textContent=terminal?'Pickup Point: '+point:point;
  if(trip==='toAirport'){dropPicker.hide();if(pickupCoords)pickupPicker.show();else pickupPicker.hide();pickupPicker.invalidate()}
  else{pickupPicker.hide();if(dropCoords)dropPicker.show();else dropPicker.hide();dropPicker.invalidate()}
  Q('#passengerCount').textContent=passengers;Q('#minus').disabled=passengers<=1;Q('#plus').disabled=passengers>=3;
 };
 document.querySelectorAll('[data-trip]').forEach(el=>el.addEventListener('click',()=>{trip=el.dataset.trip;terminal='';draw()}));
 document.querySelectorAll('[data-cab]').forEach(el=>el.addEventListener('click',()=>{cab=el.dataset.cab;draw()}));
 document.querySelectorAll('.terminal-choice').forEach(el=>el.addEventListener('click',()=>{terminal=el.dataset.terminal;draw()}));
 const updateAirportPickupTime=()=>{
  const arrival=Q('#flightArrivalTime').value;
  if(!arrival){Q('#airportPickupSlot').value='';Q('#airportPickupTime').value='';return}
  const parts=arrival.split(':').map(Number);
  if(parts.length!==2||parts.some(n=>!Number.isFinite(n))){Q('#airportPickupSlot').value='';Q('#airportPickupTime').value='';return}
  const total=(parts[0]*60+parts[1]+30)%(24*60),start=Math.floor(total/60)*60,end=(start+60)%(24*60);
  const format=mins=>{const h=Math.floor(mins/60),m=mins%60,ampm=h>=12?'PM':'AM',hour=h%12||12;return hour+':'+String(m).padStart(2,'0')+' '+ampm};
  Q('#airportPickupTime').value=format(total);Q('#airportPickupSlot').value=format(start)+' - '+format(end);
 };
 Q('#flightArrivalTime').addEventListener('input',updateAirportPickupTime);
 Q('#minus').addEventListener('click',()=>{passengers=Math.max(1,passengers-1);draw()});
 Q('#plus').addEventListener('click',()=>{passengers=Math.min(3,passengers+1);draw()});
 Q('#useLocation').addEventListener('click',()=>{
  if(!navigator.geolocation){err('Location is not available. Please type your pickup address.');return}
  const button=Q('#useLocation');button.disabled=true;button.textContent='Getting your location…';
  navigator.geolocation.getCurrentPosition(async position=>{
   try{
    const ok=await pickupPicker.setLocation(position.coords.latitude,position.coords.longitude);
    if(!ok)throw new Error('Current location is outside Bengaluru.');
   }catch(error){err(error.message||'Could not get location. Please type address manually.')}
   finally{button.disabled=false;button.textContent='Use My Location'}
  },()=>{
   err('Could not get location. Please allow location access or type your pickup address.');
   button.disabled=false;button.textContent='Use My Location';
  },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
 });
 Q('#bookingForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const pickup=trip==='toAirport'?Q('#pickup').value.trim():'Terminal '+(terminal==='T1'?'1':'2');
  const drop=trip==='toAirport'?'Terminal '+(terminal==='T1'?'1':'2'):Q('#drop').value.trim();
  if(!terminal)return err('Please choose Terminal 1 or Terminal 2.');
  if(trip==='toAirport'&&!pickup)return err('Enter pickup address in Bengaluru.');
  if(trip==='fromAirport'&&!drop)return err('Enter drop address in Bengaluru.');
  if(trip==='fromAirport'&&!Q('#airportFlightNumber').value.trim())return err('Enter your Flight Number.');
  if(trip==='fromAirport'&&!Q('#flightArrivalTime').value)return err('Enter your Flight Arrival Time.');
  if(trip==='fromAirport')updateAirportPickupTime();
  const submit=Q('#bookingForm').querySelector('[type="submit"]');submit.disabled=true;
  try{
   if(trip==='toAirport'&&!pickupCoords)await pickupPicker.geocode(pickup);
   if(trip==='fromAirport'&&!dropCoords)await dropPicker.geocode(drop);
  }catch(error){console.warn('KAVILO typed location lookup failed:',error)}
  const row={trip,cab:cab==='shared'?'shared':'personal',vehicle:cab==='shared'?null:cab,passengers:cab==='shared'?passengers:(cab==='sedan'?4:5),pickup,drop,terminal};
  if(trip==='toAirport'&&pickupCoords){row.pickupLat=pickupCoords.lat;row.pickupLng=pickupCoords.lng}
  if(trip==='fromAirport'&&dropCoords){row.dropLat=dropCoords.lat;row.dropLng=dropCoords.lng}
  if(trip==='fromAirport'){row.flightNumber=Q('#airportFlightNumber').value.trim();row.flightArrivalTime=Q('#flightArrivalTime').value;row.pickupPoint=terminal==='T1'?'Parking 4':'Terminal 2 Basement 2';row.pickupTime=Q('#airportPickupTime').value;row.pickupTimeValue=Q('#flightArrivalTime').value?String((Number(Q('#flightArrivalTime').value.slice(0,2))*60+Number(Q('#flightArrivalTime').value.slice(3,5))+30)%(24*60)/60|0).padStart(2,'0')+':'+String((Number(Q('#flightArrivalTime').value.slice(3,5))+30)%60).padStart(2,'0'):'';row.pickupSlotTime=Q('#airportPickupSlot').value}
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
    // Use the same bounded Nominatim geocoder as the booking location picker.
    let coords;
    if(Number.isFinite(Number(d.pickupLat))&&Number.isFinite(Number(d.pickupLng))){
     coords=[Number(d.pickupLng),Number(d.pickupLat)];
    }else{
     const geo=await window.KaviloLocationPicker.geocode(address);
     coords=geo?[Number(geo.lon),Number(geo.lat)]:null;
     if(!coords||!Number.isFinite(coords[0])||!Number.isFinite(coords[1]))throw new Error('Pickup address could not be geocoded within Bengaluru');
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
 if(d.trip==='fromAirport'){
  Q('#flightNumber').value=d.flightNumber||'';
  if(shared){slot.innerHTML='';slot.add(new Option(d.pickupSlotTime||'Pickup slot unavailable',d.pickupSlotTime||''));slot.value=d.pickupSlotTime||'';slot.required=true;Q('#exactTime').hidden=true;Q('#exactTime').required=false}
  else{Q('#exactTime').value=d.pickupTimeValue||'';Q('#exactTime').readOnly=true;Q('#exactTime').hidden=false;Q('#exactTime').required=true;slot.hidden=true;slot.required=false}
  Q('#timeLabel').textContent=shared?'Pickup slot time':'Pickup time';
  Q('#timeHelp').textContent='Calculated as 30 minutes after flight arrival. '+(d.pickupPoint?'Pickup Point: '+d.pickupPoint+'. ':'')+'Driver will inform you 15 min before your Pickup Time.';
 }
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