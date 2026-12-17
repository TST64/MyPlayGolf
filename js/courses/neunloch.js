// Testplatz mit 9 Löchern, Par 35: gerade Par 4, Doglegs links und rechts, Par 3 über Wasser,
// Par 5 mit Graben, erhöhter Abschlag. Gebaut mit dem Lochbaukasten (builder.js).
import {makeHole} from './builder.js';

export default {
 id:'neunloch',
 name:'Testplatz, 9 Loch',
 description:'9 Löcher, Par 35, gut 3,2 km. Doglegs links und rechts, Teiche, Gräben, Bunker und ein erhöhter Abschlag.',
 seed:9,
 holes:[
  // 1 Par 4, gerade, Bunker an der Landezone
  makeHole({par:4,legs:[[400,0]],fairway:32,bunkers:[{s:270,side:14,r:6},{s:415,side:-11,r:5}]}),
  // 2 Par 3 über den Teich
  makeHole({par:3,legs:[[160,5]],green:13,ponds:[{s:90,side:-2,r:17}],bunkers:[{s:175,side:11,r:5}]}),
  // 3 Par 4, Dogleg links
  makeHole({par:4,legs:[[250,0],[160,-45]],fairway:30,corner:35,bunkers:[{s:272,side:17,r:7},{s:400,side:-12,r:5}]}),
  // 4 Par 5, leichte S-Kurve, Wassergraben quer
  makeHole({par:5,legs:[[240,0],[170,12],[150,-14]],fairway:32,creek:{s:360,width:6},bunkers:[{s:290,side:-15,r:7},{s:548,side:12,r:5}]}),
  // 5 Par 3, kurz, Grün von Bunkern umringt
  makeHole({par:3,legs:[[130,-6]],green:11,from:60,bunkers:[{s:117,side:-11,r:5},{s:131,side:12,r:5},{s:145,side:-5,r:5}]}),
  // 6 Par 4, Dogleg rechts, Teich in der Außenkurve
  makeHole({par:4,legs:[[250,0],[160,50]],fairway:30,corner:35,ponds:[{s:272,side:-24,r:12}],bunkers:[{s:400,side:10,r:5}]}),
  // 7 Par 5, Dogleg links, Teich in der Innenkurve
  makeHole({par:5,legs:[[300,0],[250,-35]],fairway:34,corner:25,ponds:[{s:302,side:-34,r:14}],bunkers:[{s:520,side:-12,r:6},{s:230,side:16,r:7}]}),
  // 8 Par 3 vom erhöhten Abschlag bergab
  makeHole({par:3,legs:[[185,0]],green:13,from:70,profile:[[0,9],[30,9],[100,0]],bunkers:[{s:173,side:-12,r:6},{s:197,side:9,r:5}]}),
  // 9 Par 4, Teich links an der Bahn, Graben vor dem Grün
  makeHole({par:4,legs:[[410,-4]],fairway:32,ponds:[{s:270,side:-27,r:14}],creek:{s:362,width:5,span:30},bunkers:[{s:425,side:11,r:5}]}),
 ],
};
