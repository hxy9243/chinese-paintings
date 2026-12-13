export const pigmentGlazes=`
vec3 glaze(vec3 color,vec3 pigment,float amount){return mix(color,pigment,clamp(amount*layerAmount,0.,.65));}
vec3 layeredPigment(vec3 color,vec3 n,float form,float broad,float medium,float mark){
 vec3 p=restPoint;float pool=noise(p*.65+vec3(4.,8.,2.));
 if(category<.5){
  float rel=detailKind>8.5&&detailKind<9.5?.20+broad*.55:mineralField.x+mineralField.z*.22;
  if(rangeLevel>.5){
   float wash=noise(p*vec3(.018,.026,.033));
   return glaze(color,natural_rock,.07)*(.91+wash*.15+.045*pool);
  }
  if(rockField.w<-.5){
   float tip=smoothstep(.55,.95,rel);
   return mix(color,natural_cleft,tip*tip*(.045+.14*pool));
  }
  float light=smoothstep(-.45,.75,dot(n,normalize(vec3(-.72,.20,.66))));
  float rough=noise(p*vec3(.42,.17,.36));
  float paintedShade=.75+.12*smoothstep(.27,.40,light+(rough-.5)*.35)+.13*smoothstep(.62,.74,light+(pool-.5)*.28);
  color*=mix(mix(.58,1.06,light),paintedShade,clamp(washAmount,0.,1.));
  color=glaze(color,natural_sage,smoothstep(.24,.60,rel)*(1.-smoothstep(.72,.95,rel))*light*pool*.13);
  color=glaze(color,natural_sandstone,(1.-smoothstep(.18,.49,rel))*medium*.24);
  float earthBreak=smoothstep(.54,.76,noise(p*vec3(.16,.095,.19)+vec3(8.,3.,2.)))*smoothstep(.26,.51,rel)*(1.-smoothstep(.68,.86,rel));
  color=glaze(color,natural_earth,earthBreak*.28);
  float coarse=noise(p*vec3(.92,.44,.86)),deposit=smoothstep(.64,.82,coarse)*smoothstep(.46,.70,noise(p*.18));
  float footprint=max(length(dFdx(p)),length(dFdy(p)));deposit*=1.-smoothstep(.35,1.0,footprint);
  color=glaze(color,vec3(.010,.040,.020),deposit*brushAmount*.42);
  float rimMoss=smoothstep(.65,.82,noise(p*3.7))*smoothstep(.53,.72,noise(p*.29))*smoothstep(.64,.84,rel)*(1.-smoothstep(.91,1.02,rel));
  color=glaze(color,vec3(.009,.032,.016),rimMoss*brushAmount*.30*(1.-smoothstep(.15,.4,footprint)));
  // Connected fields of spring grass with damp banks and drier outcrops.
  // Slope, height and soil moisture lead the color instead of random spots.
  float shelfMask=smoothstep(.46,.92,n.y);
  float low=1.-smoothstep(3.,14.,p.y);
  float wet=1.-smoothstep(.25,4.2,p.y);
  float meadow=low*(.22+.78*shelfMask);
  float meadowNoise=noise(p*vec3(.045,.10,.074)+.34*rough);
  vec3 turf=mix(natural_rush,natural_meadow,smoothstep(.05,.93,.73*meadowNoise+.27*light));
  turf=mix(turf,natural_rock,wet*.24);
  turf*=.76+.31*broad+.12*medium;
  float grass=meadow*(.68+.29*smoothstep(.18,.64,meadowNoise+.16*(rough-.5)));
  float dry=smoothstep(.59,.83,meadowNoise+.16*(rough-.5));
  color=mix(color,turf,grass*(1.-.56*dry)*clamp(layerAmount,0.,1.));
  color=glaze(color,natural_leaves,wet*(.05+.21*pool));
  float pooled=smoothstep(.43,.76,noise(p*vec3(.29,.085,.24)+vec3(3.,6.,9.)))*(1.-abs(n.y))*smoothstep(.19,.49,rel);
  color=glaze(color,vec3(.007,.018,.012),pooled*(.28+.30*(1.-light)));
  float broken=smoothstep(.35,.75,rough);
  color=glaze(color,vec3(.005,.022,.017),mark*brushAmount*(.55+.35*broken));
  float vein=noise(vec3(p.x*.84+p.y*.23,p.y*.14,p.z*.56));
  float rib=smoothstep(.54,.87,vein)*(1.-abs(n.y))*smoothstep(.08,.53,rel);
  color*=1.-brushAmount*(rib*.36+.17*rockField.x);
  float toe=(1.-smoothstep(.12,2.3,p.y))*smoothstep(.12,.84,pool);
  color*=1.-toe*.41;

 }else if(category<1.5){
  color=glaze(color,natural_leafTips,broad*.15);color=glaze(color,vec3(.024,.060,.030),mark*brushAmount*.34);
 }else if(category<2.5){color=glaze(color,vec3(.034,.034,.012),mark*brushAmount*.35);
 }else if(category<3.5){color=glaze(color,vec3(.031,.030,.014),mark*brushAmount*.20);color=glaze(color,natural_earth,broad*.05);
 }else if(category<4.5){
  vec2 flow=advectLake(p.xz,clockSeconds);
  float bank=1.-smoothstep(1.,16.,abs(landDistance(p.xz)));
  float jade=noise(vec3(flow.x*.027+sin(flow.y*.046)*.32,0.,flow.y*.10+sin(flow.x*.032)*.22));
  float shallows=bank*(.22+.54*jade);
  float light=noise(vec3(flow.x*.016,flow.y*.048,4.));
  float ripple=noise(vec3(flow.x*.126,flow.y*1.74+.85*jade,2.));
  float line=smoothstep(.64,.85,ripple)*smoothstep(.40,.76,jade);
  float footprint=length(vec2(dFdx(flow.y),dFdy(flow.y)));
  line*=1.-smoothstep(.23,1.25,footprint);
  color*=.80+.27*light+.12*jade+.055*(ripple-.5);
  color=glaze(color,natural_rock,shallows*.31);
  color=glaze(color,natural_horizon,line*.083+smoothstep(.54,.95,light)*.069);
  color=glaze(color,natural_cleft,mark*brushAmount*.46+bank*.24);
  // A discontinuous damp edge. Broad shallows stay light beyond it.
  float lip=1.-smoothstep(.2,2.9,abs(landDistance(p.xz))+.8*(ripple-.5));
  color*=1.-lip*(.18+.28*pool);

 }
 return color;
}
`;
