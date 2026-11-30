/* 210 searchable Bengaluru address entries: 30 localities x 7 road/landmark entries. */
(()=>{
const groups=[
["HSR Layout",["1st Cross","7th Cross","14th Cross"],["27th Main Road","24th Main Road"],["1st Sector 5th Street"],["MBR Dum Biryani County"]],
["Koramangala",["5th Cross","6th Cross","8th Cross"],["80 Feet Road","100 Feet Road"],["5th Block 1st Main Road"],["Forum Mall"]],
["BTM Layout",["2nd Stage 16th Cross","1st Stage 7th Cross","2nd Stage 6th Cross"],["16th Main Road","BTM Water Tank Road"],["2nd Stage 4th Main Road"],["Udupi Garden"]],
["Bellandur",["Green Glen Layout 1st Cross","Kasavanahalli 3rd Cross","AECS Layout 2nd Cross"],["Outer Ring Road","Bellandur Main Road"],["Green Glen Layout 5th Street"],["RMZ Ecospace"]],
["Whitefield",["Hope Farm 1st Cross","Varthur Road 2nd Cross","Brookefield 1st Cross"],["Whitefield Main Road","ITPL Main Road"],["Prashanth Extension 3rd Street"],["Phoenix Marketcity"]],
["Electronic City",["Phase 1 1st Cross","Phase 2 Service Road","Neeladri Nagar 5th Cross"],["Hosur Road","Electronic City Flyover Road"],["Phase 2 8th Street"],["Infosys Campus"]],
["JP Nagar",["15th Cross","7th Cross","24th Cross"],["15th Cross Main Road","Bannerghatta Road"],["5th Phase 3rd Street"],["JP Nagar Mini Forest"]],
["Jayanagar",["4th Block 3rd Cross","9th Block 2nd Cross","3rd Block 5th Cross"],["11th Main Road","4th Block 30th Cross Road"],["9th Block 2nd Main Road"],["Ganesha Temple"]],
["Indiranagar",["100 Feet Road 1st Cross","12th Main 2nd Cross","CMH Road 3rd Cross"],["100 Feet Road","Old Airport Road"],["HAL 2nd Stage 13th Main Road"],["Indiranagar Metro Station"]],
["Malleshwaram",["8th Cross","Sampige Road 10th Cross","18th Cross"],["Sampige Road","Margosa Road"],["8th Cross 2nd Main Road"],["Mantri Square Mall"]],
["Rajajinagar",["1st Block 3rd Cross","2nd Block 5th Cross","6th Block 4th Cross"],["Dr Rajkumar Road","Chord Road"],["West of Chord Road 2nd Stage"],["Orion Mall"]],
["Vijayanagar",["RPC Layout 2nd Cross","Attiguppe 4th Cross","Govindarajanagar 3rd Cross"],["Vijayanagar Main Road","Chord Road"],["RPC Layout 5th Main Road"],["Vijayanagar Metro Station"]],
["Yelahanka",["New Town 4th Cross","5th Phase 2nd Cross","Attur Layout 3rd Cross"],["Yelahanka New Town Main Road","Doddaballapur Road"],["Judicial Layout 2nd Street"],["Yelahanka Railway Station"]],
["Hebbal",["Kempapura 2nd Cross","Sahakara Nagar 5th Cross","Amruthahalli 3rd Cross"],["Hebbal Flyover Road","Bellary Road"],["Sahakara Nagar 1st Main Road"],["Esteem Mall"]],
["Marathahalli",["Munnekollal 2nd Cross","Karthik Nagar 4th Cross","Spice Garden 3rd Cross"],["Marathahalli Bridge Road","Varthur Main Road"],["Karthik Nagar 5th Street"],["Kalamandir"]],
["Sarjapur Road",["Kaikondrahalli 2nd Cross","Carmelaram 1st Cross","Kodathi 3rd Cross"],["Sarjapur Main Road","Carmelaram Road"],["Kasavanahalli Main Road 4th Street"],["Wipro Corporate Office"]],
["Banashankari",["2nd Stage 5th Cross","3rd Stage 7th Cross","Kathriguppe 4th Cross"],["100 Feet Ring Road","Kanakapura Road"],["2nd Stage 6th Main Road"],["Banashankari Temple"]],
["Basavanagudi",["Gandhi Bazaar 2nd Cross","NR Colony 4th Cross","DVG Road 1st Cross"],["Bull Temple Road","DVG Road"],["NR Colony 3rd Main Road"],["Bull Temple"]],
["RT Nagar",["Ganganagar 3rd Cross","Dinnur 2nd Cross","Sultanpalya 5th Cross"],["RT Nagar Main Road","Dinnur Main Road"],["Ganganagar 5th Main Road"],["RT Nagar Post Office"]],
["Frazer Town",["Cox Town 2nd Cross","Pulikeshi Nagar 4th Cross","Wheeler Road 3rd Cross"],["Coles Road","Mosque Road"],["Wheeler Road 2nd Street"],["St John's Church"]],
["Cunningham Road",["Vasanth Nagar 3rd Cross","Palace Road 2nd Cross","High Grounds 1st Cross"],["Cunningham Road","Millers Road"],["Vasanth Nagar 4th Main Road"],["Bangalore Golf Club"]],
["Shivajinagar",["Russell Market 2nd Cross","Tasker Town 3rd Cross","Benson Town 1st Cross"],["Commercial Street","Infantry Road"],["Queens Road 2nd Street"],["Russell Market"]],
["Kengeri",["Kengeri Satellite Town 2nd Cross","Ullal 4th Cross","Kommaghatta 3rd Cross"],["Mysore Road","Kengeri Main Road"],["Satellite Town 5th Main Road"],["Kengeri Metro Station"]],
["Nagarbhavi",["1st Stage 3rd Cross","2nd Stage 5th Cross","Vinayaka Layout 2nd Cross"],["Nagarbhavi Main Road","Outer Ring Road"],["2nd Stage 4th Main Road"],["Ambedkar Institute of Technology"]],
["Peenya",["1st Stage 2nd Cross","2nd Stage 4th Cross","3rd Phase 5th Cross"],["Tumkur Road","Peenya Industrial Road"],["Peenya 2nd Stage 3rd Main Road"],["Peenya Metro Station"]],
["Bommanahalli",["Hongasandra 2nd Cross","Mangammanapalya 4th Cross","Begur Road 3rd Cross"],["Begur Road","Bommanahalli Main Road"],["Hongasandra 5th Main Road"],["Bommanahalli Metro Station"]],
["Hoodi",["Hoodi Circle 2nd Cross","Ayyappa Nagar 3rd Cross","Seetharampalya 1st Cross"],["Hoodi Main Road","ITPL Road"],["Ayyappa Nagar 4th Street"],["Hoodi Railway Station"]],
["Kadubeesanahalli",["Panathur 2nd Cross","Devarabeesanahalli 3rd Cross","Kadubeesanahalli 1st Cross"],["Outer Ring Road","Panathur Main Road"],["Panathur 5th Main Road"],["RMZ Ecoworld"]],
["Domlur",["Amarjyoti Layout 2nd Cross","Domlur 2nd Stage 5th Cross","NAL Layout 3rd Cross"],["100 Feet Road","Old Airport Road"],["Domlur 2nd Stage 3rd Main Road"],["Domlur Flyover"]],
["Hennur",["Hennur Gardens 2nd Cross","Kalyan Nagar 3rd Cross","HRBR Layout 5th Cross"],["Hennur Main Road","Thanisandra Main Road"],["HRBR Layout 2nd Block 5th Main Road"],["Elements Mall"]]
];
const entries=[];
for(const [area,crosses,roads,streets,landmarks] of groups){
 for(const detail of crosses)entries.push({area,type:"cross",name:area+" "+detail,detail,fullAddress:area+", "+detail+(area==="HSR Layout"&&detail==="7th Cross"?", 27th Main Road":""),query:area+", "+detail+", Bengaluru, Karnataka, India"});
 for(const detail of roads)entries.push({area,type:"main-road",name:area+" "+detail,detail,fullAddress:area+", "+detail,query:area+", "+detail+", Bengaluru, Karnataka, India"});
 for(const detail of streets)entries.push({area,type:"street",name:area+" "+detail,detail,fullAddress:area+", "+detail,query:area+", "+detail+", Bengaluru, Karnataka, India"});
 for(const detail of landmarks)entries.push({area,type:"landmark",name:detail,detail,fullAddress:detail+", "+area+(detail==="MBR Dum Biryani County"?", Hosur Road":""),query:detail+", "+area+", Bengaluru, Karnataka, India"});
}
window.KAVILO_BENGALURU_ADDRESSES=entries;
})();