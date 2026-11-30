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
  const normalize=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const tokens=normalize(q).split(/\s+/).filter(Boolean);
  const local=(window.KAVILO_BENGALURU_ADDRESSES||[]).filter(entry=>{
   const words=normalize([entry.name,entry.area,entry.detail,entry.fullAddress,entry.type].join(' ')).split(/\s+/);
   return tokens.every(token=>words.some(word=>word.startsWith(token)||word.includes(token)));
  }).slice(0,5).map(entry=>({localEntry:entry,label:entry.fullAddress,lat:null,lon:null}));
  const params=new URLSearchParams({format:'jsonv2',q,addressdetails:'1',limit:'10',viewbox:'77.30,12.70,77.85,13.20',bounded:'1',countrycodes:'in',lat:'12.97',lon:'77.59'});
  const rows=await request('https://nominatim.openstreetmap.org/search?'+params.toString());
  const remote=(Array.isArray(rows)?rows:[]).filter(item=>inside(item&&item.lat,item&&item.lon)&&inIndiaBengaluru(item)).sort((a,b)=>distanceFromBengaluru(a.lat,a.lon)-distanceFromBengaluru(b.lat,b.lon)).map(item=>({...item,label:suggestionLabel(item)}));
  const combined=[...local,...remote],seen=new Set();
  return combined.filter(item=>{const key=normalize(item.label);if(seen.has(key))return false;seen.add(key);return true}).slice(0,5);
 };
 const reverseLabel=item=>{
  const a=item.address||{},building=a.building||a.amenity||a.shop||a.tourism||a.office||a.leisure;
  const road=a.road||a.pedestrian||a.residential||a.footway;
  const area=a.neighbourhood||a.suburb||a.quarter||a.city_district||a.town||a.city;
  const parts=[building,road,area].map(x=>String(x||'').trim()).filter(Boolean);
  return parts.filter((x,i)=>parts.findIndex(y=>y.toLowerCase()===x.toLowerCase())===i).join(', ')||String(item.display_name||'');
 };
 const reverse=async(lat,lon)=>{
  if(!inside(lat,lon))throw new Error('Choose a pickup location within Bengaluru.');
  const params=new URLSearchParams({format:'jsonv2',lat:String(lat),lon:String(lon),zoom:'18',addressdetails:'1'});
  const item=await request('https://nominatim.openstreetmap.org/reverse?'+params.toString());
  if(!item||!inIndiaBengaluru(item)||!item.display_name)throw new Error('Address not found within Bengaluru.');
  return item;
 };
 const geocode=async query=>{
  const q=String(query||'').trim();if(!q)return null;
  const params=new URLSearchParams({format:'jsonv2',q,addressdetails:'1',limit:'5',viewbox:'77.30,12.70,77.85,13.20',bounded:'1',countrycodes:'in'});
  const rows=await request('https://nominatim.openstreetmap.org/search?'+params.toString());
  return (Array.isArray(rows)?rows:[]).filter(item=>inside(item&&item.lat,item&&item.lon)&&inIndiaBengaluru(item))[0]||null;
 };async(lat,lon)=>{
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
    input.value=reverseLabel(item);coords={lat:Number(lat),lng:Number(lon)};notify();return true;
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
       button.addEventListener('click',async()=>{
        const expected=++token;clearList();
        if(item.localEntry){
         button.disabled=true;button.textContent='Locating '+label+'…';
         try{const located=await geocode(item.localEntry.query);if(expected!==token)return;if(!located)throw new Error('This address could not be located within Bengaluru.');input.value=label;setPosition(Number(located.lat),Number(located.lon),{address:label});}
         catch(error){if(expected===token){button.disabled=false;button.textContent=label;err(error.message||'Could not locate this address. Try another suggestion.')}}
        }else{input.value=label;setPosition(Number(item.lat),Number(item.lon),{address:label})}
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
function login(){Q('#loginButton')?.addEventListener('click',()=>{const phone=Q('#phone').value.trim(),otp=Q('#otp').value.trim();if(!/^[6-9]\d{9}$/.test(phone))return err('Enter a valid 10-digit mobile number starting with 6, 7, 8 or 9.');if(!/^\d{4}$/.test(otp)||otp!=='1234')return err('Enter demo OTP 1234.');localStorage.setItem('kavilo_user',JSON.stringify({phone}));S({phone});location.href='booking.html'});Q('#guest')?.addEventListener('click',()=>{localStorage.setItem('kavilo_user',JSON.stringify({phone:''}));location.href='booking.html'})}
function booking(){
 const user=JSON.parse(localStorage.getItem('kavilo_user')||'{"name":"Guest","phone":""}');
 const welcome=Q('#bookingWelcome');if(welcome)welcome.textContent='Hi, '+(user.name||'Guest');
 Q('#logout')?.addEventListener('click',()=>{localStorage.removeItem('kavilo_user');location.href='login.html'});
 const saved=JSON.parse(localStorage.getItem(D)||'null');
 let trip=saved?.trip||'toAirport',cab=saved?.cab==='personal'?(saved.vehicle||'sedan'):(saved?.cab||'shared'),passengers=saved?.passengers||1,terminal=saved?.terminal||'',pickupCoords=saved?.pickupLat&&saved?.pickupLng?{lat:saved.pickupLat,lng:saved.pickupLng}:null,dropCoords=saved?.dropLat&&saved?.dropLng?{lat:saved.dropLat,lng:saved.dropLng}:null;
 const setSelected=(selector,attr,value)=>document.querySelectorAll(selector).forEach(el=>el.classList.toggle('selected',el.getAttribute(attr)===value));
 const pickupPicker=window.KaviloLocationPicker.create({inputId:'pickup',suggestionsId:'pickupSuggestions',mapId:'pickupMap',onChange:value=>{pickupCoords=value}});
 const dropPicker=window.KaviloLocationPicker.create({inputId:'drop',suggestionsId:'dropSuggestions',mapId:'dropMap',onChange:value=>{dropCoords=value}});
 if(saved){Q('#pickup').value=saved.trip==='toAirport'?saved.pickup||'':'';Q('#drop').value=saved.trip==='fromAirport'?saved.drop||'':'';Q('#airportFlightNumber').value=saved.flightNumber||'';if(pickupCoords)pickupPicker.setPosition(pickupCoords.lat,pickupCoords.lng,saved.pickup||'');if(dropCoords)dropPicker.setPosition(dropCoords.lat,dropCoords.lng,saved.drop||'')}
 const draw=()=>{
  setSelected('[data-trip]','data-trip',trip);setSelected('[data-cab]','data-cab',cab);
  document.querySelectorAll('.terminal-choice').forEach(el=>el.classList.toggle('selected',el.dataset.terminal===terminal));
  Q('#cityPickupField').hidden=trip!=='toAirport';Q('#cityDropField').hidden=trip!=='toAirport';
  Q('#airportCityFields').hidden=trip!=='fromAirport';
  Q('#pickupInputWrap').hidden=trip!=='toAirport';Q('#pickupTerminalWrap').hidden=trip!=='fromAirport';
  Q('#dropInputWrap').hidden=trip!=='fromAirport';Q('#dropTerminalWrap').hidden=trip!=='toAirport';
  Q('#useLocation').hidden=trip!=='toAirport';
  if(trip==='toAirport'){dropPicker.hide();if(pickupCoords)pickupPicker.show();else pickupPicker.hide();pickupPicker.invalidate()}
  else{pickupPicker.hide();if(dropCoords)dropPicker.show();else dropPicker.hide();dropPicker.invalidate()}
  Q('#passengerCount').textContent=passengers;Q('#minus').disabled=passengers<=1;Q('#plus').disabled=passengers>=3;
  document.querySelectorAll('[data-shared-only]').forEach(el=>el.hidden=cab!=='shared');const trolley=Q('#trolleyCount'),backpack=Q('#backpackCount');if(trolley&&backpack){const limits=cab==='shared'?{t:passengers,b:passengers}:cab==='sedan'?{t:2,b:2}:{t:3,b:2};Q('#luggageRule').textContent=cab==='shared'?'Luggage: 1 Trolley + 1 Backpack per seat':cab==='sedan'?'Luggage: 2 Trolley + 2 Backpack included - Fixed':'Luggage: 3 Trolley + 2 Backpack included - Fixed';trolley.max=limits.t;backpack.max=limits.b;Q('#luggageWarning').hidden=Number(trolley.value)<=limits.t&&Number(backpack.value)<=limits.b;Q('#luggageWarning').textContent=cab==='sedan'?'Extra luggage not allowed in Sedan, please select SUV.':'Luggage exceeds the selected cab capacity.';}
 };
 ['#trolleyCount','#backpackCount'].forEach(s=>Q(s).addEventListener('input',draw));document.querySelectorAll('input[name="tollOption"]').forEach(el=>el.addEventListener('change',()=>{Q('#tollNote').hidden=el.value!=='without_toll'||!el.checked}));document.querySelectorAll('[data-trip]').forEach(el=>el.addEventListener('click',()=>{trip=el.dataset.trip;terminal='';draw()}));
 document.querySelectorAll('[data-cab]').forEach(el=>el.addEventListener('click',()=>{cab=el.dataset.cab;draw()}));
 document.querySelectorAll('.terminal-choice').forEach(el=>el.addEventListener('click',()=>{terminal=el.dataset.terminal;draw()}));
 Q('#minus').addEventListener('click',()=>{passengers=Math.max(1,passengers-1);Q('#trolleyCount').value=passengers;Q('#backpackCount').value=passengers;draw()});
 Q('#plus').addEventListener('click',()=>{passengers=Math.min(3,passengers+1);Q('#trolleyCount').value=passengers;Q('#backpackCount').value=passengers;draw()});
 Q('#useLocation').addEventListener('click',()=>{
  if(!navigator.geolocation){err('Location is not available. Please type your pickup address.');return}
  const button=Q('#useLocation');button.disabled=true;button.textContent='Getting your location…';
  navigator.geolocation.getCurrentPosition(async position=>{
   try{const ok=await pickupPicker.setLocation(position.coords.latitude,position.coords.longitude);if(!ok)throw new Error('Current location is outside Bengaluru.')}
   catch(error){err(error.message||'Could not get location. Please type address manually.')}
   finally{button.disabled=false;button.textContent='Use My Location'}
  },()=>{err('Could not get location. Please allow location access or type your pickup address.');button.disabled=false;button.textContent='Use My Location'},{enableHighAccuracy:true,timeout:15000,maximumAge:0});
 });
 Q('#bookingForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const flightNumber=Q('#airportFlightNumber').value.trim();
  const pickup=trip==='toAirport'?Q('#pickup').value.trim():'Terminal '+(terminal==='T1'?'1':'2');
  const drop=trip==='toAirport'?'Terminal '+(terminal==='T1'?'1':'2'):Q('#drop').value.trim();
  if(!terminal)return err('Please choose Terminal 1 or Terminal 2.');
  if(!flightNumber)return err('Enter your Flight Number.');
  if(trip==='toAirport'&&!pickup)return err('Enter pickup address in Bengaluru.');
  if(trip==='fromAirport'&&!drop)return err('Enter drop address in Bengaluru.');
  const submit=Q('#bookingForm').querySelector('[type="submit"]');submit.disabled=true;
  try{if(trip==='toAirport'&&!pickupCoords)await pickupPicker.geocode(pickup);if(trip==='fromAirport'&&!dropCoords)await dropPicker.geocode(drop)}
  catch(error){console.warn('KAVILO typed location lookup failed:',error)}
  const limits=cab==='shared'?{t:passengers,b:passengers}:cab==='sedan'?{t:2,b:2}:{t:3,b:2};const trolley=Number(Q('#trolleyCount').value),backpack=Number(Q('#backpackCount').value);if(trolley>limits.t||backpack>limits.b)return err(cab==='sedan'?'Extra luggage not allowed in Sedan, please select SUV.':'Luggage exceeds the selected cab capacity.');const row={trip,cab:cab==='shared'?'shared':'personal',vehicle:cab==='shared'?null:cab,passengers:cab==='shared'?passengers:(cab==='sedan'?4:5),pickup,drop,terminal,flightNumber,trolleyCount:trolley,backpackCount:backpack,tollOption:document.querySelector('input[name="tollOption"]:checked')?.value||'with_toll'};
  if(trip==='toAirport'&&pickupCoords){row.pickupLat=pickupCoords.lat;row.pickupLng=pickupCoords.lng}
  if(trip==='fromAirport'&&dropCoords){row.dropLat=dropCoords.lat;row.dropLng=dropCoords.lng}
  localStorage.setItem(D,JSON.stringify(row));location.href='details.html';
 });
 Q('#trolleyCount').value=cab==='shared'?passengers:(cab==='sedan'?2:3);Q('#backpackCount').value=cab==='shared'?passengers:2;draw();
}
function money(n){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n)}
function details(){
 const d=JSON.parse(localStorage.getItem(D)||'null');if(!d)return location.href='booking.html';
 Q('#summaryTrip').textContent=d.trip==='toAirport'?'City to Airport':'Airport to City';
 Q('#summaryRoute').textContent=d.pickup+' → '+d.drop;
 Q('#summaryCab').textContent=d.cab==='shared'?'Shared Cab':(d.vehicle==='suv'?'Personal Cab · SUV':'Personal Cab · Sedan');
 Q('#summaryPassengers').textContent=d.passengers+' passenger'+(d.passengers===1?'':'s');Q('#summaryLuggageRule').textContent=d.cab==='shared'?'🧳 '+(d.trolleyCount||0)+' Trolley + 🎒 '+(d.backpackCount||0)+' Backpack ('+d.passengers+' seats)':d.vehicle==='sedan'?'🧳 2 Trolley + 🎒 2 Backpack included - Fixed':'🧳 3 Trolley + 🎒 2 Backpack included - Fixed';Q('#summaryToll').textContent=d.tollOption==='without_toll'?'Without Toll':'With Toll';Q('#summaryTollNote').hidden=d.tollOption!=='without_toll';
 Q('#flightNumber').value=d.flightNumber||'';
 const city=d.trip==='toAirport';
 Q('#cityAirportTiming').hidden=!city;Q('#airportCityTiming').hidden=city;
 const slots=['12:00 AM – 1:00 AM','1:00 AM – 2:00 AM','2:00 AM – 3:00 AM','3:00 AM – 4:00 AM','4:00 AM – 5:00 AM','5:00 AM – 6:00 AM','6:00 AM – 7:00 AM','7:00 AM – 8:00 AM','8:00 AM – 9:00 AM','9:00 AM – 10:00 AM','10:00 AM – 11:00 AM','11:00 AM – 12:00 PM','12:00 PM – 1:00 PM','1:00 PM – 2:00 PM','2:00 PM – 3:00 PM','3:00 PM – 4:00 PM','4:00 PM – 5:00 PM','5:00 PM – 6:00 PM','6:00 PM – 7:00 PM','7:00 PM – 8:00 PM','8:00 PM – 9:00 PM','9:00 PM – 10:00 PM','10:00 PM – 11:00 PM','11:00 PM – 12:00 AM'];
 const slot=Q('#timeChoice');slots.forEach(s=>slot.add(new Option(s,s)));Q('#timeChoice').required=false;Q('#departureTime').required=city;Q('#flightArrivalTime').required=!city;
 const departure=Q('#departureTime');
 const timeLabel=mins=>{mins=(mins+1440)%1440;const h=Math.floor(mins/60),m=mins%60,ampm=h>=12?'PM':'AM',hour=h%12||12;return String(hour).padStart(2,'0')+':'+String(m).padStart(2,'0')+' '+ampm};
 for(let mins=0;mins<1440;mins+=30){const value=String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');departure.add(new Option(timeLabel(mins),value));}
 const isPersonal=d.cab==='personal';
 const updateCityPickupSlot=()=>{if(!departure.value)return;const [h,m]=departure.value.split(':').map(Number),offset=isPersonal?120:180,pickup=(h*60+m-offset+1440)%1440,start=Math.floor(pickup/60)*60,value=format(start)+' – '+format(start+60);slot.value=value;if(!slot.value){const match=[...slot.options].find(o=>o.value===value);if(match)slot.value=match.value;}};
 departure.addEventListener('change',updateCityPickupSlot);
 const format=mins=>{mins=(mins+1440)%1440;const h=Math.floor(mins/60),m=mins%60,ampm=h>=12?'PM':'AM',hour=h%12||12;return hour+':'+String(m).padStart(2,'0')+' '+ampm};
 if(city)updateCityPickupSlot();
 const personalAirportSlot=Q('#personalAirportPickupSlot');
 slots.forEach(s=>personalAirportSlot.add(new Option(s,s)));personalAirportSlot.hidden=!isPersonal;
 Q('#airportPickupSlot').hidden=isPersonal;
 const updateAirportPickup=()=>{
  const arrival=Q('#flightArrivalTime').value;
  if(!arrival){Q('#airportPickupTime').value='';Q('#airportPickupSlot').value='';personalAirportSlot.value='';return}
  const [h,m]=arrival.split(':').map(Number),pickup=(h*60+m+30)%1440,start=Math.floor(pickup/60)*60,value=format(start)+' – '+format(start+60);
  Q('#airportPickupTime').value=String(Math.floor(pickup/60)).padStart(2,'0')+':'+String(pickup%60).padStart(2,'0');
  Q('#airportPickupSlot').value=format(start)+' - '+format(start+60);personalAirportSlot.value=value;
 };
 Q('#flightArrivalTime').addEventListener('input',updateAirportPickup);
 Q('#pickupPoint').textContent='Pickup Point: '+(d.terminal==='T1'?'Parking 4':'Terminal 2 Basement 2');
 const today=new Date();Q('#date').min=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
 if(G().phone)Q('#phone').value=G().phone;
 Q('#backToBooking').addEventListener('click',()=>{location.href='booking.html'});
 Q('#detailsForm').addEventListener('submit',e=>{
  e.preventDefault();
  const date=Q('#date').value,name=Q('#name').value.trim(),phone=Q('#phone').value.trim();
  const departureTime=city?Q('#departureTime').value:'';
  const arrivalTime=city?'':Q('#flightArrivalTime').value;
  if(!date||!phone)return err('Please complete the required travel date and mobile number.');
  if(!/^[6-9]\d{9}$/.test(phone))return err('Enter a valid 10-digit mobile number.');
  if(date<new Date().toISOString().slice(0,10))return err('Choose today or a future travel date.');
  if(city&&!departureTime)return err('Select your Flight Departure Time.');
  if(!city&&!arrivalTime)return err('Enter your Flight Arrival Time.');
  if(!city)updateAirportPickup();
  if(city&&!slot.value)updateCityPickupSlot();
  const pickupSlot=city?slot.value:(isPersonal?personalAirportSlot.value:Q('#airportPickupSlot').value);
  const pickupTime=city?'':Q('#airportPickupTime').value;
  if(!pickupSlot||(!city&&!pickupTime))return err('Please complete the pickup timing.');
  if(isPersonal){const match=pickupSlot.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)/i);if(!match)return err('Please select a valid Pickup Slot Time.');let hour=Number(match[1])%12;if(match[3].toUpperCase()==='PM')hour+=12;const slotDate=new Date(date+'T'+String(hour).padStart(2,'0')+':'+match[2]+':00');const flight=city?departureTime:arrivalTime,flightMins=Number(flight.slice(0,2))*60+Number(flight.slice(3,5)),slotMins=hour*60+Number(match[2]);if((city&&flightMins<120)||(!city&&flightMins>=1410))slotDate.setDate(slotDate.getDate()+(city?-1:1));if(Date.now()+120*60000>slotDate.getTime()){const toast=Q('#toast');toast.classList.add('personal-cutoff');return err('Personal Cab must be booked at least 2 hours before pickup. Please select a later flight / time.');}}
  const id='KVL'+Date.now().toString().slice(-8);
  const row={...d,id,date,name:name||'Guest',phone,tollOption:d.tollOption||'with_toll',trolleyCount:d.trolleyCount||0,backpackCount:d.backpackCount||0,flight:d.flightNumber||'',departureTime,flightArrivalTime:arrivalTime,pickupTime,pickupTimeValue:pickupTime,pickupSlotTime:pickupSlot,flightStatus:'onTime',flightLandingTime:'',timeMode:city||d.cab==='shared'||isPersonal?'slot':'exact',timeChoice:city||d.cab==='shared'||isPersonal?pickupSlot:pickupTime,createdAt:new Date().toISOString()};
  row.paymentStatus='Pending';row.advancePaid=null;row.driverToPay=null;window.KaviloBackend.upsert(row);S({bookingId:id,phone});localStorage.removeItem(D);location.href='payment.html';
 });
}
function confirmation(){const b=()=>window.KaviloBackend.get(G().bookingId);function render(){const row=b();if(!row)return location.href='booking.html';const computed=window.KaviloBackend.calculate(window.KaviloBackend.all()).find(x=>x.id===row.id)||row;Q('#bookingId').textContent=row.id;Q('#trip').textContent=row.trip==='toAirport'?'City to Airport':'Airport to City';Q('#route').textContent=row.pickup+' → '+row.drop;Q('#cab').textContent=row.cab==='shared'?'Shared Cab':('Personal Cab · '+String(row.vehicle||'sedan').toUpperCase());Q('#pax').textContent=row.passengers+' passenger'+(row.passengers===1?'':'s');Q('#luggage').textContent=row.cab==='shared'?'🧳 '+(row.trolleyCount||0)+' Trolley + 🎒 '+(row.backpackCount||0)+' Backpack':row.vehicle==='sedan'?'🧳 2 Trolley + 🎒 2 Backpack included - Fixed':'🧳 3 Trolley + 🎒 2 Backpack included - Fixed';Q('#tollOption').textContent=row.tollOption==='without_toll'?'Without Toll':'With Toll';Q('#tollRouteNote').hidden=row.tollOption!=='without_toll';Q('#terminal').textContent=row.terminal;Q('#when').textContent=computed.updatedPickupLabel;Q('#flight').textContent=row.flight||'Not provided';Q('#name').textContent=row.name;Q('#phone').textContent=row.phone;Q('#travelDate').textContent=row.date;Q('#vehicle').textContent=row.vehicle?row.vehicle.toUpperCase():'—'}
 render();Q('#refreshBooking').onclick=render;window.addEventListener('storage',render);Q('#again').onclick=()=>{S({bookingId:null});location.href='booking.html'}}
document.addEventListener('DOMContentLoaded',()=>({splash,login,booking,details,confirmation})[document.body.dataset.page]?.());