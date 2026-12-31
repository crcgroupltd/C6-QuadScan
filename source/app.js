"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const hx=(n,l=2)=>n.toString(16).toUpperCase().padStart(l,"0");
const hex=a=>a.map(b=>hx(b)).join("");
const unhex=s=>(s.match(/../g)||[]).map(x=>parseInt(x,16));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

const w=d=>d[0]*256+d[1];
const PIDS={
0x04:["Engine load","%",1,d=>d[0]*100/255],0x05:["Coolant temp","°C",1,d=>d[0]-40],
0x06:["Short fuel trim 1","%",1,d=>d[0]*100/128-100],0x07:["Long fuel trim 1","%",1,d=>d[0]*100/128-100],
0x08:["Short fuel trim 2","%",1,d=>d[0]*100/128-100],0x09:["Long fuel trim 2","%",1,d=>d[0]*100/128-100],
0x0A:["Fuel pressure","kPa",1,d=>d[0]*3],0x0B:["Manifold pressure","kPa",1,d=>d[0]],
0x0C:["Engine speed","rpm",2,d=>w(d)/4],0x0D:["Vehicle speed","km/h",1,d=>d[0]],
0x0E:["Timing advance","°",1,d=>d[0]/2-64],0x0F:["Intake air temp","°C",1,d=>d[0]-40],
0x10:["Air flow","g/s",2,d=>w(d)/100],0x11:["Throttle position","%",1,d=>d[0]*100/255],
0x14:["O2 sensor 1-1","V",2,d=>d[0]/200],0x15:["O2 sensor 1-2","V",2,d=>d[0]/200],
0x18:["O2 sensor 2-1","V",2,d=>d[0]/200],0x19:["O2 sensor 2-2","V",2,d=>d[0]/200],
0x1F:["Run time","s",2,w],0x21:["Distance with light on","km",2,w],
0x23:["Fuel rail pressure","kPa",2,d=>w(d)*10],0x2F:["Fuel level","%",1,d=>d[0]*100/255],
0x30:["Warm-ups since clear","",1,d=>d[0]],0x31:["Distance since clear","km",2,w],
0x33:["Barometric pressure","kPa",1,d=>d[0]],0x34:["Lambda sensor 1-1","λ",4,d=>w(d)/32768],
0x3C:["Catalyst temp","°C",2,d=>w(d)/10-40],0x42:["ECU voltage","V",2,d=>w(d)/1000],
0x43:["Absolute load","%",2,d=>w(d)*100/255],0x44:["Commanded lambda","λ",2,d=>w(d)/32768],
0x45:["Relative throttle","%",1,d=>d[0]*100/255],0x46:["Ambient temp","°C",1,d=>d[0]-40],
0x47:["Throttle position B","%",1,d=>d[0]*100/255],0x49:["Throttle lever D","%",1,d=>d[0]*100/255],
0x4A:["Throttle lever E","%",1,d=>d[0]*100/255],0x4C:["Commanded throttle","%",1,d=>d[0]*100/255],
0x4D:["Time with light on","min",2,w],0x4E:["Time since clear","min",2,w],
0x5C:["Oil temp","°C",1,d=>d[0]-40],0x5E:["Fuel rate","L/h",2,d=>w(d)/20],
0x61:["Demanded torque","%",1,d=>d[0]-125],0x62:["Actual torque","%",1,d=>d[0]-125],0x63:["Reference torque","Nm",2,w]};
PIDS[0x2E]=["Purge valve command","%",1,d=>d[0]*100/255];PIDS[0x3D]=["Catalyst temp, bank 2","°C",2,d=>w(d)/10-40];
const PN={"4": "Calculated engine load", "5": "Engine coolant temperature (ECT)", "6": "Short term fuel trim, bank 1 (STFT1)", "7": "Long term fuel trim, bank 1 (LTFT1)", "8": "Short term fuel trim, bank 2 (STFT2)", "9": "Long term fuel trim, bank 2 (LTFT2)", "11": "Intake manifold absolute pressure (MAP)", "12": "Engine speed (RPM)", "13": "Vehicle speed (VSS)", "14": "Ignition timing advance", "15": "Intake air temperature (IAT)", "16": "Mass air flow (MAF)", "17": "Absolute throttle position (TP)", "20": "O2 (oxygen) sensor voltage, bank 1 sensor 1 (B1S1)", "24": "O2 (oxygen) sensor voltage, bank 2 sensor 1 (B2S1)", "31": "Run time since engine start", "33": "Distance with check engine light (MIL) on", "46": "Commanded fuel vapour (EVAP) purge", "48": "Warm-ups since codes (DTC) cleared", "49": "Distance since codes (DTC) cleared", "51": "Barometric pressure (BARO)", "60": "Catalyst temperature, bank 1 sensor 1 (B1S1)", "61": "Catalyst temperature, bank 2 sensor 1 (B2S1)", "66": "Control module (engine computer) voltage", "67": "Absolute load value", "68": "Commanded air/fuel ratio (lambda)", "69": "Relative throttle position", "70": "Ambient air temperature (AAT)", "71": "Absolute throttle position B", "73": "Throttle lever position 1 (APP1)", "74": "Throttle lever position 2 (APP2)", "76": "Commanded throttle actuator"};
const bits=n=>{let c=0;for(;n;n>>=1)c+=n&1;return c};
const TXT={
0x01:["Self-checks",d=>{const sup=bits(d[1]&7)+bits(d[2]),inc=bits((d[1]>>4)&7&d[1])+bits(d[3]&d[2]);return "Light "+(d[0]&128?"on":"off")+", "+(d[0]&127)+" codes, "+(sup-inc)+" of "+sup+" self-checks complete"}],
0x03:["Fuel system status",d=>({0:"Off",1:"Open loop, warming up",2:"Closed loop",4:"Open loop, load or fuel cut",8:"Open loop, system fault",16:"Closed loop, sensor fault"}[d[0]]||"Code "+hx(d[0]))],
0x13:["O2 sensors declared",d=>[0,1,2,3,4,5,6,7].filter(i=>d[0]>>i&1).map(i=>"bank "+(i>3?2:1)+" sensor "+(i%4+1)).join(", ")||"None"],
0x1C:["OBD standard",d=>({1:"OBD-II (CARB)",2:"OBD (EPA)",3:"OBD and OBD-II",4:"OBD-I",5:"Not OBD compliant",6:"EOBD"}[d[0]]||"Code "+d[0])]};
const MODS=[["731","EPS (power steering)"],["715","BCM (body control)"],["72B","FAMD (4WD / diff lock motor)"],["7D4","IMU (tilt sensor)"],["714","MMI (display)"],["718","PEPS (keyless start)"],["72D","GSM (shifter)"]];
const modName=a=>a==="7E0"?"ECM (engine computer)":(MODS.find(m=>m[0]===a)||[])[1]||"";
const FTB={"01":"electrical fault","02":"signal fault","04":"internal fault","09":"component fault","11":"short to ground","12":"short to battery","13":"open circuit","14":"short to ground or open circuit","15":"short to battery or open circuit","16":"voltage too low","17":"voltage too high","18":"current too low","19":"current too high","1C":"voltage out of range","21":"signal too small","22":"signal too large","29":"signal not valid","42":"memory fault","43":"special memory fault","47":"watchdog (processor timeout) fault","48":"supervision software fault","49":"internal electronic fault","4B":"too hot","55":"not configured","61":"signal calculation fault","62":"signals don't match","64":"signal not plausible","79":"mechanical linkage fault","82":"message counter wrong","83":"message checksum (error check) wrong","86":"invalid data from another module","87":"missing message","88":"CAN bus (data network) off","92":"works incorrectly","96":"internal component fault","97":"blocked","98":"too hot","9E":"stuck on"};
const [CODES,CPAGE]=[{"ALL":{"B111716":["Supply (battery) voltage low","batt"],"B111717":["Supply (battery) voltage high","batt"],"U007388":["CAN bus (data network) off","can"],"U220D00":["Limp home active","can"],"U010087":["Lost communication with ECM (engine computer)","can"],"U118287":["Lost communication with MMI (display)","can"],"U11C087":["Lost communication with BCM (body control)","can"],"U110787":["Lost communication with GSM (shifter)","can"],"U110B87":["Lost communication with FAMD (4WD / diff lock motor)","can"],"U110C87":["Lost communication with RAMD (rear axle motor)","can"],"U11C487":["Lost communication with PEPS (keyless start)","can"]},"72D":{"P1D4009":["Position sensor 1 fault","swr"],"P1D4109":["Position sensor 2 fault","swr"],"P1D4209":["Position sensors 1 and 2 disagree","swr"],"P1D4301":["Shift motor stuck","swr"],"P1D4401":["Motor driver bridge fault","rep"],"P1D4786":["Lost communication with the motor driver chip","rep"],"P1D4816":["Motor driver supply low","rep"],"P1D4916":["Motor driver boost voltage low, seen by the driver","rep"],"P1D4A98":["Motor driver too hot","rep"],"P1D4B14":["Shift motor open circuit","swr"],"P1D4C04":["No stored gear positions","rep"],"P1D4D04":["Stored gear positions are wrong","rep"],"P1D4E17":["Position sensor voltage high","hwr"],"P1D4F16":["Position sensor voltage low","hwr"],"P1D5016":["Motor driver boost voltage low, seen by the controller","rep"],"P1D5109":["Internal analog supply fault","rep"],"P1D5209":["Internal digital supply fault","rep"],"P1D5313":["Safety switch open circuit","rep"],"P1D5411":["Safety switch short circuit","rep"],"P1D5516":["Shift motor voltage low","swr"],"P1D5812":["Shift motor shorted to power","swr"],"P1D5911":["Shift motor shorted to ground","swr"],"P16019E":["Park button stuck","rep"],"P16029E":["Reverse button stuck","rep"],"P16039E":["Neutral button stuck","rep"],"P16059E":["High/Low button stuck","rep"],"P160679":["Only one of the two Reverse button contacts works","rep"],"P160779":["Only one of the two High/Low button contacts works","rep"]},"72B":{"P1B4019":["Motor drawing too much current","act"],"P1B4100":["Failed its self-check","board"],"P1B4209":["Position sensor fault","sens"],"U141E83":["Bad checksum (error check) on the drive mode message","can"],"U121E82":["Bad counter on the drive mode message","can"]},"715":{"B110101":["Front left signal, open circuit","load"],"B110102":["Front left signal, short circuit","load"],"B110201":["Front right signal, open circuit","load"],"B110202":["Front right signal, short circuit","load"],"B110301":["Rear left signal, open circuit","load"],"B110302":["Rear left signal, short circuit","load"],"B110401":["Rear right signal, open circuit","load"],"B110402":["Rear right signal, short circuit","load"],"B110403":["Trailer left signal, open circuit","load"],"B110404":["Trailer left signal, short circuit","load"],"B110405":["Trailer right signal, open circuit","load"],"B110406":["Trailer right signal, short circuit","load"],"B110501":["Low beam, open circuit","load"],"B110502":["Low beam, short circuit","load"],"B110601":["High beam, open circuit","load"],"B110602":["High beam, short circuit","load"],"B111113":["Brake light, open circuit","load"],"B111111":["Brake light, short circuit","load"],"B111713":["Trailer brake light, open circuit","load"],"B111711":["Trailer brake light, short circuit","load"],"B100913":["Ignition relay, open circuit","load"],"B100911":["Ignition relay, short circuit","load"],"B101513":["Horn, open circuit","load"],"B101511":["Horn, short circuit","load"],"B111813":["Position light, open circuit","load"],"B111811":["Position light, short circuit","load"]},"731":{"C130304":["Can't read or write its memory","depot"],"C130491":["Main torque sensor disconnected","epsw"],"C130591":["Main torque sensor output wrong","epsw"],"C130691":["Second torque sensor disconnected","epsw"],"C130791":["Second torque sensor output wrong","epsw"],"C130891":["The two torque sensors disagree too much","epsw"],"C130A96":["No motor power, broken wire or low battery at start","epsm"],"C130B19":["Too much supply current","depot"],"C130B96":["No motor power, driver chip failed","repe"],"C130C96":["No motor power, supply problem","epsp"],"C130D96":["Motor phase current wrong","depot"],"C1315A6":["Motor angle signal 1 lost (recorded only, assist keeps working)","depot"],"C1315B6":["Motor angle signal 2 lost (recorded only, assist keeps working)","depot"],"C1315D6":["Both motor angle signals lost","depot"],"C1315E6":["Motor driver failed to start, battery too low","epsl"],"C1315F6":["Motor driver failed while running, battery too low","epsl"],"C130004":["Torque sensor centre point not stored","depot"]},"714":{"B110011":["Menu Up button shorted to ground","key"],"B111011":["Menu Down button shorted to ground","key"],"B112011":["Menu Left button shorted to ground","key"],"B113011":["Menu Right button shorted to ground","key"],"B114000":["Voice button shorted to ground","key"]},"7E0":{"P010817":["Intake pressure sensor 1 high"],"P010716":["Intake pressure sensor 1 low"],"P2A0D17":["Intake pressure sensor 2 high"],"P2A0C16":["Intake pressure sensor 2 low"],"P011317":["Intake air temperature sensor high"],"P011216":["Intake air temperature sensor low"],"P011817":["Coolant temperature sensor high"],"P011716":["Coolant temperature sensor low"],"P069212":["Cooling fan control high"],"P069111":["Cooling fan control low"],"P048013":["Cooling fan control open circuit"],"P062912":["Fuel pump control high"],"P062811":["Fuel pump control low"],"P062713":["Fuel pump control open circuit"],"P026212":["Injector 1 circuit high"],"P026111":["Injector 1 circuit low"],"P020113":["Injector 1 circuit open"],"P026512":["Injector 2 circuit high"],"P026411":["Injector 2 circuit low"],"P020213":["Injector 2 circuit open"],"P056317":["System voltage high"],"P056216":["System voltage low"],"P05601C":["System voltage not believable"],"P050129":["Vehicle speed signal failed"],"P064100":["Sensor 5 V supply 1 fault"],"P065100":["Sensor 5 V supply 2 fault"],"P012317":["Throttle plate sensor 1 high"],"P012216":["Throttle plate sensor 1 low"],"P012129":["Throttle plate sensor 1 not believable"],"P022317":["Throttle plate sensor 2 high"],"P022216":["Throttle plate sensor 2 low"],"P022129":["Throttle plate sensor 2 not believable"],"P210612":["Power limited: throttle motor short circuit"],"P210619":["Power limited: throttle motor overheated or drew too much"],"P210692":["Power limited: throttle motor signal not believable"],"P210613":["Power limited: throttle motor open circuit"],"P210629":["Power limited by the throttle system"],"P156800":["Throttle plate mechanical fault"],"P154500":["Throttle position control fault"],"P154522":["Throttle control hit its upper limit"],"P154521":["Throttle control hit its lower limit"],"P155900":["Throttle position learning failed"],"P155929":["Throttle position learning failed"],"P157900":["Throttle position learning didn't start"],"P156400":["Voltage too low during throttle learning"],"P156500":["Throttle closed position not reached"],"P212317":["Throttle lever sensor 1 high"],"P212216":["Throttle lever sensor 1 low"],"P212817":["Throttle lever sensor 2 high"],"P212716":["Throttle lever sensor 2 low"],"P213829":["Throttle lever sensors 1 and 2 disagree"],"P060694":["ECM (engine computer) safety check: torque"],"P060692":["ECM (engine computer) safety check: engine speed"],"P060664":["ECM (engine computer) safety check: load signal, wiring or ECM (engine computer)"],"P060661":["ECM (engine computer) safety check: ignition timing, wiring or ECM (engine computer)"],"P060667":["ECM (engine computer) safety check: error response"],"P06061C":["ECM (engine computer) safety check: throttle signal, wiring or ECM (engine computer)"],"P060655":["ECM (engine computer) safety check: variant code"],"P060600":["ECM (engine computer) safety check: fuelling"],"P060662":["ECM (engine computer) safety check: throttle lever signal"],"P060696":["ECM (engine computer) internal analog converter fault, load test"],"P060697":["ECM (engine computer) internal analog converter fault, test voltage"],"P060647":["ECM (engine computer) internal monitoring fault"],"P060617":["ECM (engine computer) internal 5 V too high"],"P060616":["ECM (engine computer) internal 5 V too low"],"P060649":["ECM (engine computer) safety shutdown active"],"P060648":["ECM (engine computer) safety shutdown: internal communication"],"P060691":["ECM (engine computer) safety shutdown: overvoltage"],"P003212":["O2 sensor heater high"],"P003111":["O2 sensor heater low"],"P003013":["O2 sensor heater open circuit"],"P013217":["O2 sensor voltage high"],"P013116":["O2 sensor voltage low"],"P013413":["O2 sensor no signal"],"P005212":["O2 sensor heater, bank 2, high"],"P005111":["O2 sensor heater, bank 2, low"],"P005013":["O2 sensor heater, bank 2, open circuit"],"P015217":["O2 sensor, bank 2, voltage high"],"P015116":["O2 sensor, bank 2, voltage low"],"P015413":["O2 sensor, bank 2, no activity"],"P045912":["Fuel vapour purge valve high"],"P045811":["Fuel vapour purge valve low"],"P044413":["Fuel vapour purge valve open circuit"],"P062F42":["ECM (engine computer) memory can't be read"],"P062F43":["ECM (engine computer) memory can't be written"],"P032617":["Knock sensor circuit high"],"P032517":["Knock sensor circuit low"],"P032800":["Knock sensor A shorted to power"],"P032700":["Knock sensor A shorted to ground"],"P032815":["Knock sensor B shorted to power"],"P032714":["Knock sensor B shorted to ground"],"P138600":["Knock control check failed"],"P161000":["ECM (engine computer) hasn't learned the security key"],"P161100":["Security code entered wrong"],"P161200":["No reply from keyless entry"],"P161300":["Key not accepted, or keyless entry stayed busy"],"P161400":["Wrong reply from keyless entry, anti-theft check failed"]}},{"ALL":"","72D":"12-37","72B":"12-44","715":"12-63","731":"12-67","714":"12-84","7E0":"13-132"}];
const FIX={batt:"Check the battery and charging",can:"Check the CAN (data network) wiring and connectors at that module",swr:"Check the sensor or motor wiring, or replace the shifter controller",rep:"Replace the shifter controller",hwr:"Check the wiring, or replace the shifter controller",act:"Check the motor",board:"Check the circuit board",sens:"Check the position sensor",load:"Check the wiring and the part itself",depot:"Turn the key off and on. If it comes back, replace the power steering unit",epsw:"Check the torque sensor wiring, or replace the unit",epsm:"Check battery (12.5 V or more) and motor wiring, or replace the motor",repe:"Replace the power steering controller",epsp:"Check the power wiring and connectors",epsl:"Get the battery voltage back up, then turn the key off and on",key:"Check the handlebar menu switch wiring"};
const EXTRA={P041212:["7E0","Secondary air valve circuit fault (standard meaning)"],P041411:["7E0","Secondary air valve, short circuit (standard meaning)"],P041313:["7E0","Secondary air valve, open circuit (standard meaning)"],P230000:["7E0","Ignition coil A control low (standard meaning)"],P230300:["7E0","Ignition coil B control low (standard meaning)"],C130C97:["731","No motor power, close relative of C130C-96, exact cause not published"],C130C98:["731","No motor power, close relative of C130C-96, exact cause not published"],C130C99:["731","No motor power, close relative of C130C-96, exact cause not published"],C14804B:["7D4","Tilt sensor too hot, going by its ending"],C148101:["7D4","Tilt sensor electrical fault, going by its ending"],B140000:["718","Keyless entry fault, meaning not published"],B140100:["718","Keyless entry fault, meaning not published"],B140200:["718","Keyless entry fault, meaning not published"]};
function codeInfo(code,addr){
  {const q=code.replace("-",""),k=Object.keys(EXTRA).find(k=>EXTRA[k][0]===addr&&(q.length===5?k.startsWith(q):k===q));if(k)return{text:EXTRA[k][1],fix:"",page:""}}
  const c=code.replace("-","");let m=addr,e;
  if(addr&&CODES[addr])e=c.length===5?Object.entries(CODES[addr]).filter(([k])=>k.startsWith(c)).map(x=>x[1])[0]:CODES[addr][c];
  if(!e){e=c.length===5?Object.entries(CODES.ALL).filter(([k])=>k.startsWith(c)).map(x=>x[1])[0]:CODES.ALL[c];if(e&&!CPAGE[addr])m=null}
  return e?{text:e[0],fix:FIX[e[1]]||"",page:CPAGE[m]||""}:null;
}
const ftb=c=>FTB[c.slice(-2)]||"";

function splitSnap(h){
  const d=unhex(h),n=d[1];if(!n||n>60||d.length<2+n*3)return null;
  const memo=new Map();
  const go=(p,k,prev)=>{
    if(k===n)return p===d.length?{c:0,l:null}:null;
    if(p+3>d.length)return null;
    const key=p+","+k+","+prev;if(memo.has(key))return memo.get(key);
    const id=d[p]*256+d[p+1];let best=null;
    let c=0;if(prev>=0){if(id>>8!==prev>>8)c+=10;else if(id<=prev)c+=60;else if(id-prev>32)c+=6}
    for(let L=1;L<=8&&p+2+L<=d.length;L++){const x=go(p+2+L,k+1,id);if(x&&(!best||x.c+c+L*.1<best.c))best={c:x.c+c+L*.1,l:{id:hx(id,4),d:hex(d.slice(p+2,p+2+L)),next:x.l}}}
    memo.set(key,best);return best;
  };
  const b=go(2,0,-1);if(!b||b.c>60)return null;
  const o=[];for(let x=b.l;x;x=x.next)o.push({id:x.id,d:x.d});return o;
}
function udsCodes(d,addr){
  const all=[];for(let i=0;i+3<d.length;i+=4)all.push({code:dtcName(d[i],d[i+1])+"-"+hx(d[i+2]),raw:hex(d.slice(i,i+3)),status:d[i+3]});
  const bad=all.filter(x=>x.status&0x2F),never=all.filter(x=>x.status&0x10).length;
  const why=n=>[[1,"failing now"],[8,"confirmed"],[4,"pending"],[2,"failed this key cycle"],[32,"failed since last clear"]].filter(x=>n&x[0]).map(x=>x[1]).join(", ");
  return{all,bad,text:bad.length?bad.map(x=>x.code+" ("+(x.status&1?why(x.status):why(x.status)+", not failing now")+(!codeInfo(x.code,addr)&&ftb(x.code)?"; "+ftb(x.code):"")+")"+(i=>i?": "+i.text+". "+(i.fix?i.fix+". ":"")+(i.page?"Manual page "+i.page+".":""):"")(codeInfo(x.code,addr))).join("; "):"No failures."+(all.length?" "+all.length+" checks listed":"")+(never?", "+never+" not run since the last clear":"")};
}
const DEFAULT_LIVE=[0x0C,0x0D,0x05,0x11,0x04,0x42,0x0B,0x0F];
const DTC={P0030:"O2 heater control circuit, bank 1 sensor 1",P0031:"O2 heater circuit low, bank 1 sensor 1",P0032:"O2 heater circuit high, bank 1 sensor 1",
P0105:"Manifold pressure circuit",P0106:"Manifold pressure range or performance",P0107:"Manifold pressure circuit low",P0108:"Manifold pressure circuit high",
P0110:"Intake air temp circuit",P0111:"Intake air temp range or performance",P0112:"Intake air temp circuit low",P0113:"Intake air temp circuit high",
P0115:"Coolant temp circuit",P0116:"Coolant temp range or performance",P0117:"Coolant temp circuit low",P0118:"Coolant temp circuit high",
P0120:"Throttle position A circuit",P0121:"Throttle position A range or performance",P0122:"Throttle position A circuit low",P0123:"Throttle position A circuit high",
P0130:"O2 sensor circuit, bank 1 sensor 1",P0131:"O2 sensor low voltage, bank 1 sensor 1",P0132:"O2 sensor high voltage, bank 1 sensor 1",P0133:"O2 sensor slow response, bank 1 sensor 1",P0134:"O2 sensor no activity, bank 1 sensor 1",
P0171:"System too lean, bank 1",P0172:"System too rich, bank 1",P0174:"System too lean, bank 2",P0175:"System too rich, bank 2",
P0201:"Injector circuit, cylinder 1",P0202:"Injector circuit, cylinder 2",P0217:"Engine overheating",P0219:"Engine overspeed",
P0220:"Throttle position B circuit",P0222:"Throttle position B circuit low",P0223:"Throttle position B circuit high",
P0230:"Fuel pump primary circuit",P0231:"Fuel pump secondary circuit low",P0232:"Fuel pump secondary circuit high",
P0261:"Injector circuit low, cylinder 1",P0262:"Injector circuit high, cylinder 1",P0264:"Injector circuit low, cylinder 2",P0265:"Injector circuit high, cylinder 2",
P0300:"Random or multiple misfire",P0301:"Misfire, cylinder 1",P0302:"Misfire, cylinder 2",
P0335:"Crankshaft position sensor A circuit",P0336:"Crankshaft position sensor A range or performance",P0340:"Camshaft position sensor A circuit",
P0350:"Ignition coil primary or secondary circuit",P0351:"Ignition coil A circuit",P0352:"Ignition coil B circuit",
P0420:"Catalyst efficiency below threshold, bank 1",P0444:"Purge valve circuit open",P0458:"Purge valve circuit low",P0459:"Purge valve circuit high",
P0480:"Cooling fan 1 control circuit",P0500:"Vehicle speed sensor A",P0505:"Idle air control system",P0506:"Idle speed lower than expected",P0507:"Idle speed higher than expected",
P0560:"System voltage",P0562:"System voltage low",P0563:"System voltage high",P0601:"ECM (engine computer) memory checksum error",P0602:"ECM (engine computer) programming error",P0606:"ECM (engine computer) processor fault",
P0627:"Fuel pump control circuit open",P0628:"Fuel pump control circuit low",P0629:"Fuel pump control circuit high",P0650:"Check engine light circuit",
P0685:"Main relay control circuit open",P0705:"Gear position sensor circuit",
P2122:"Throttle lever sensor D circuit low",P2123:"Throttle lever sensor D circuit high",P2127:"Throttle lever sensor E circuit low",P2128:"Throttle lever sensor E circuit high",P2135:"Throttle position A/B voltage mismatch",P2138:"Throttle lever D/E voltage mismatch",
U0001:"High speed CAN bus (data network)",U0100:"Lost communication with ECM (engine computer)",U0121:"Lost communication with ABS (anti-lock brake) module",U0131:"Lost communication with power steering module",U0155:"Lost communication with instrument cluster"};
const PROTO={"1":"J1850 PWM","2":"J1850 VPW","3":"ISO 9141-2 (K-line)","4":"KWP2000 slow init (K-line)","5":"KWP2000 fast init (K-line)","6":"CAN (data network), 500k 11-bit","7":"CAN (data network), 500k 29-bit","8":"CAN (data network), 250k 11-bit","9":"CAN (data network), 250k 29-bit"};
const isCan=p=>"6789".includes(p||"x");
const idLen=p=>p==="7"||p==="9"?8:3;
function dtcName(a,b){return "PCBU"[a>>6]+((a>>4)&3)+hx(a&15,1)+hx(b)}

function parseResp(text,proto){
  const msgs=[],asm={};let err=null;
  for(let l of text.split(/[\r\n]+/)){
    l=l.replace(/\s/g,"").toUpperCase().replace(/^SEARCHING\.*/,"").replace(/^BUSINIT:?\.*(OK)?/,"");
    if(!l)continue;
    if(!/^[0-9A-F]+$/.test(l)){err=l;continue}
    if(isCan(proto)){
      const n=idLen(proto),id=l.slice(0,n),b=unhex(l.slice(n));
      if(!b.length)continue;
      const t=b[0]>>4;
      if(t===0)msgs.push({ecu:id,data:b.slice(1,1+(b[0]&15))});
      else if(t===1)asm[id]={len:((b[0]&15)<<8)|b[1],data:b.slice(2),seq:1};
      else if(t===2&&asm[id]){
        const a=asm[id];
        if((b[0]&15)!==(a.seq&15)){err="MISSED FRAME";delete asm[id];continue}
        a.seq++;a.data.push(...b.slice(1));
        if(a.data.length>=a.len){msgs.push({ecu:id,data:a.data.slice(0,a.len)});delete asm[id]}
      }
    }else{
      const b=unhex(l);
      if(b.length>4)msgs.push({ecu:hx(b[2]),data:b.slice(3,-1)});
    }
  }
  if(Object.keys(asm).length)err="INCOMPLETE REPLY";
  return{msgs,err};
}
function parseDtcs(msgs,mode,proto){
  const out=[];
  for(const m of msgs){
    if(m.data[0]!==mode+0x40)continue;
    const d=m.data.slice(isCan(proto)?2:1);
    for(let i=0;i+1<d.length;i+=2)if(d[i]||d[i+1])out.push({ecu:m.ecu,code:dtcName(d[i],d[i+1])});
  }
  return out;
}
function parseInfoText(msgs,pid,proto){
  const by={};
  for(const m of msgs){
    if(m.data[0]!==0x49||m.data[1]!==pid)continue;
    (by[m.ecu]=by[m.ecu]||[]).push(...m.data.slice(3));
  }
  return Object.entries(by).map(([ecu,d])=>({ecu,text:d.filter(c=>c>31&&c<127).map(c=>String.fromCharCode(c)).join("").trim()}));
}

const ALLOW=[/^ATZ$/,/^ATI$/,/^STI$/,/^ATE0$/,/^ATL0$/,/^ATS0$/,/^ATH1$/,/^ATAT1$/,/^ATST[0-9A-F]{2}$/,/^ATSP[0-9]$/,/^ATDPN$/,/^ATRV$/,/^ATCAF[01]$/,/^ATCSM1$/,/^ATMA$/,/^ATSH(7[0-9A-F]{2}|DB33F1|DA[0-9A-F]{2}F1)$/,/^ATWS$/,/^ATAR$/,/^ATCRA(7XX|22E)$/,/^ATFCSH7[0-9A-F]{2}$/,/^ATFCSD300000$/,/^ATFCSM[01]$/,/^STBRT\d+$/,
/^0[12][0-9A-F]{2}(00)?$/,/^01[0-9A-F]{2}1$/,/^0[37A]$/,/^09[0-9A-F]{2}$/,/^3E00$/,/^22F1[0-9A-F]{2}$/,/^1902FF$/,/^190A$/,/^22[0-9A-F]{4}1?$/,/^01([0-9A-F]{2}){2,6}$/,/^06[0-9A-F]{2}$/,/^190[46][0-9A-F]{6}FF$/,/^1A90$/,/^1800FF00$/];

class Elm{
  constructor(t){this.t=t;this.buf="";this.wait=null;this.mon=null;this.q=Promise.resolve();this.quiet=false;t.onData=s=>this.rx(s)}
  rx(s){
    s=s.replace(/\0/g,"");
    if(this.mon){this.buf+=s;let i;
      while((i=this.buf.search(/[\r\n>]/))>=0){const l=this.buf.slice(0,i),c=this.buf[i];this.buf=this.buf.slice(i+1);if(l.trim())this.mon.line(l.trim());if(c===">"){const m=this.mon;this.mon=null;this.buf="";m.end();return}}
      return}
    this.buf+=s;
    const i=this.buf.indexOf(">");
    if(i>=0&&this.wait){const r=this.buf.slice(0,i);this.buf=this.buf.slice(i+1);const f=this.wait;this.wait=null;f(r)}
  }
  cmd(c,ms=5000,clearOk=false){
    if(!(ALLOW.some(r=>r.test(c))||(clearOk===true&&(c==="04"||c==="14FFFFFF"))))return Promise.reject(new Error("Blocked command: "+c));
    const run=async()=>{
      if(this.dead)throw new Error("Adapter disconnected");
      this.buf="";
      let timer;
      const p=new Promise(r=>{this.wait=r;timer=setTimeout(()=>{this.wait=null;r(null)},ms)});
      await this.t.write(c+"\r");
      let r=await p;clearTimeout(timer);
      if(this.dead)throw new Error("Adapter disconnected");
      if(r===null){await this.t.write(" ");await sleep(300);this.buf="";r="TIMEOUT"}
      r=r.replace(/[\r\n]+/g,"\n").trim();
      if(!this.quiet)addLog(c,r);
      return r;
    };
    const p=this.q.then(run);this.q=p.catch(()=>{});return p;
  }
  async speedUp(baud,old){
    addLog("STBR"+baud,"(switching link speed)");
    this.buf="";await this.t.write("STBR"+baud+"\r");
    for(let i=0;i<40&&!/OK|\?/.test(this.buf);i++)await sleep(25);
    if(!/OK/.test(this.buf)){await sleep(100);this.buf="";return false}
    await this.t.close();await this.t.open(baud);await sleep(150);
    this.buf="";await this.t.write("\r");
    for(let i=0;i<20&&!this.buf.includes(">");i++)await sleep(25);
    if(/ELM/.test(await this.cmd("ATI",800)))return true;
    await this.t.close();await sleep(4200);await this.t.open(old);
    await this.cmd("ATI",1000);
    if(!/ELM/.test(await this.cmd("ATI",1500)))throw new Error("The adapter stopped answering. Unplug it from the quad and the computer, plug it back in and connect again.");
    return false;
  }
  async monitor(onLine){
    addLog("ATMA","(listening)");
    this.buf="";
    const done=new Promise(r=>{this.mon={line:onLine,end:r}});
    await this.t.write("ATMA\r");
    return done;
  }
  // The stop byte can arrive just before listening starts, or the adapter's prompt can get lost. Ask again, then move on.
  async stopMonitor(){
    const m=this.mon;if(!m||m.ending)return;m.ending=true;
    for(let i=0;i<4&&this.mon===m&&!this.dead;i++){try{await this.t.write(" ")}catch(e){break}for(let k=0;k<12&&this.mon===m;k++)await sleep(50)}
    if(this.mon===m&&!this.dead){this.mon=null;this.buf="";addLog("ATMA","(stop not confirmed)");m.end();}
  }
  kill(){this.dead=true;if(this.wait){const f=this.wait;this.wait=null;f("")}if(this.mon){const m=this.mon;this.mon=null;m.end()}}
}

class SerialT{
  constructor(port){this.port=port}
  async open(baud){await this.port.open({baudRate:baud,bufferSize:65536});this.run=true;this.loop=this.read()}
  async read(){
    const dec=new TextDecoder("latin1");
    while(this.run&&this.port.readable){
      this.rd=this.port.readable.getReader();
      try{for(;;){const{value,done}=await this.rd.read();if(done)break;this.onData&&this.onData(dec.decode(value))}}
      catch(e){if(e.name==="NetworkError"){this.run=false;this.onLost&&this.onLost()}}
      finally{this.rd.releaseLock()}
    }
  }
  async write(s){const wr=this.port.writable.getWriter();try{await wr.write(new TextEncoder().encode(s))}finally{wr.releaseLock()}}
  async close(){this.run=false;try{await this.rd.cancel()}catch(e){}try{await this.loop}catch(e){}try{await this.port.close()}catch(e){}}
}

class SimT{
  constructor(){this.in="";this.t0=Date.now();this.hdr="7DF";this.clear=false}
  async write(s){
    if(this.mon){clearInterval(this.mon);this.mon=null;this.out("STOPPED\r\r>");return}
    this.in+=s;let i;
    while((i=this.in.indexOf("\r"))>=0){const c=this.in.slice(0,i).trim();this.in=this.in.slice(i+1);setTimeout(()=>this.reply(c),8)}
  }
  out(s){this.onData&&this.onData(s)}
  iso(id,d){
    if(d.length<8)return[id+hx(d.length)+hex(d)+"00".repeat(7-d.length)];
    const o=[id+hx(0x10|(d.length>>8))+hx(d.length&255)+hex(d.slice(0,6))];
    for(let i=6,s=1;i<d.length;i+=7,s++){const c=d.slice(i,i+7);while(c.length<7)c.push(0);o.push(id+hx(0x20|(s&15))+hex(c))}
    return o;
  }
  shifter(t){
    const P=[4843,11507,15925,20123,27619],k=Math.floor(t/3),f=t%3,i=k%5,j=(k+4)%5,m=Math.min(1,f/.7),a=Math.round(P[j]+(P[i]-P[j])*m+Math.sin(t*9)*4),w=v=>[v>>8,v&255];
    let g=2*i;if(m<1){g=0;for(let q=0;q<5;q++)if(a>=P[q]-200)g=2*q;if(a>P[g/2]+200)g++}
    return{0x3100:w(a),0x3101:w(a-60),0x3102:[m<1?40:0],0x3103:[g],0x3122:w(m<1?13200:1122),0x3123:[0],0x3124:[18,0xDF,0x2D,1,0x3E,0x36,0x4E,0xC1,0x6C,0x24],0xCF00:[m<1?122:128],0xCF01:[0,0],0xCF02:[0,0],0xCF03:[0,4,0x91]};
  }
  pid(p){
    const t=(Date.now()-this.t0)/1000,rpm=1350+Math.max(0,Math.sin(t/4))*3600+Math.sin(t*3)*30,th=8+Math.max(0,Math.sin(t/4))*55;
    const b=v=>[Math.max(0,Math.min(255,Math.round(v)))],z=v=>{v=Math.round(v);return[v>>8&255,v&255]};
    const sup=ps=>{const a=[0,0,0,0];ps.forEach(n=>a[n>>3]|=128>>(n&7));return a};
    return({0x00:()=>sup([0,3,4,5,6,10,11,12,13,14,16,19,30,31]),0x20:()=>sup([18,31]),0x40:()=>sup([1,5]),
    0x01:()=>[this.clear?0:0x81,7,0,0],0x04:()=>b(th*1.9),0x05:()=>b(40+Math.min(88,30+t)),0x06:()=>b(128+Math.sin(t)*4),0x07:()=>b(131),0x0B:()=>b(35+th*.9),0x0C:()=>z(rpm*4),0x0D:()=>b(Math.max(0,(rpm-1700)/60)),0x0E:()=>b((12+th/4+64)*2),0x0F:()=>b(0),0x11:()=>b(th*2.55),0x14:()=>[Math.round(90+Math.sin(t*5)*70),128],0x1F:()=>z(t),0x33:()=>b(93),0x42:()=>z(14050+Math.sin(t)*90),0x46:()=>b(28)}[p]||(()=>null))();
  }
  reply(c){
    const say=a=>this.out((Array.isArray(a)?a.join("\r"):a)+"\r\r>");
    if(c==="ATZ"||c==="ATI")return say("ELM327 v1.4b (simulator)");
    if(c==="STI")return say("SIMULATOR");
    if(c==="ATDPN")return say("A6");
    if(c==="ATRV"){const q=Date.now();if(!this.bl||q-this.bl>2000)this.bt=q;this.bl=q;const t=(q-this.bt)/1000;return say((t<6?12.7:t<7?10.6:14.2).toFixed(1)+"V")}
    if(/^ATSH/.test(c)){this.hdr=c.slice(4);return say("OK")}
    if(c==="ATMA"){
      let n=0;this.mon=setInterval(()=>{n++;const t=(Date.now()-this.t0)/1000,st=Math.round(128+Math.sin(t)*90);
        const th=Math.round(125+Math.sin(t)*125),m=Math.floor(t/4)%3,q=Math.floor(t*1.5),on=(k,z=12)=>q%z===k,L=[0,0x10,0x12,0x13][Math.floor(t/2)%4],F=t%.8<.4,W=(q%24<4&&F?4:0)|(q%24>7&&q%24<12&&F?8:0),z=on(8),rp=Math.round((1500+th*8)*4);
        let s="082"+hex([th<8?0:th>242?250:th,0,0,0x40,0,0,n&15,0])+"\r";
        if(n%2)s+="130"+hex([0x0A,0xD9+Math.round(Math.sin(t)*20),(on(3)?0x80:0)|(z?1:0),L|(z&&F?12:W),0,255,0,st])+"\r"+"110"+hex([0x24,0x54,rp>>8,rp&255,0x90,0,0,1])+"\r";
        if(n%4===0)s+="111"+(m===2?"0DAC":"4074")+hex([0x21|(on(5)?4:0),0,0,0,on(1)||on(2)?1:0,0])+"\r129"+hex([[9,10,11,13,12][Math.floor(t/2)%5],0,0,0,0,0,0,0])+"\r151"+hex([0,0,Math.floor(t/3)%2?16:0,0,4,0x91,0,0])+"\r";
        if(n%10===0)s+="22E"+hex([0x20*(m+1),0,0,0,0,0,0,0])+"\r202"+hex([0,0,0,0x10*(m+1),0x40,0,0,0])+"\r282"+hex([Math.abs(st-128),0,0,0,142,0,0,0])+"\r114"+hex([2,0,0,0,0,0,0,0])+"\r119"+hex([0,0,0,0,0,45,0,0])+"\r";
        this.out(s)},20);return}
    if(/^AT/.test(c))return say("OK");
    if(/^22....1$/.test(c))c=c.slice(0,6);
    const d=unhex(c),R=x=>say(this.iso("7E8",x)),str=s=>[...s].map(x=>x.charCodeAt(0));
    if(this.hdr==="712"||MODS.some(m=>m[0]===this.hdr)){
      const h=this.hdr,z=x=>say(this.iso({"714":"794","715":"795","718":"798","72B":"7AB","72D":"7AD","731":"739","7D4":"7DC"}[h]||"71A",x)),k=[0xD1,0x82,0x87],t=(Date.now()-this.t0)/1000,has=h==="72D"&&!this.modClear;
      if(d[0]===0x3E)return z([0x7E,0]);
      if(d[0]===0x10)return z([0x50,d[1],0,50,1,0xF4]);
      if(d[0]===0x14){this.modClear=true;return z([0x54])}
      if(d[0]===0x19){if(d[1]===2)return z([0x59,2,9,...(has?[...k,8]:[])]);if(d[1]===0x0A)return z([0x59,0x0A,9,...k,8,0xC1,0,0x87,0,0xC1,0x55,0x87,0]);if(d[1]===6)return z([0x59,6,...k,8,1,3]);return z([0x7F,0x19,0x12])}
      if(d[0]===0x22){const id=d[1]*256+d[2],cur=Math.round(Math.sin(t)*300)&0xFFFF,v={0xCF00:[127],0xCF02:[0,0],0xCF03:[0,4,0x91],...(h==="714"?{0xF201:[0,4,0x91],0xF206:[1,0x86],0xF207:[0,2,0x5C]}:{}),...(h==="715"?{0x0012:[17]}:{}),0xF187:str("DEMO-"+h),0xF197:str("DEMO"),...(h==="72D"?this.shifter(t):{}),0xF193:str("HW.DEMO"),0xF195:str("SW.DEMO"),0x0101:h==="731"&&[cur>>8,cur&255],0x0102:h==="731"&&[70+Math.round(t%20)],0x0103:h==="731"&&[5,30,0],...(h==="731"?{0xCF0F:[0,Math.round(110+110*Math.sin(t))],0xCF10:[0,Math.round(110+110*Math.sin(t))],0xCF09:[128+Math.round(20*Math.sin(t)),0],0xCF0A:[128,0],0xCF00:[127],0xCF11:[42],0xCF12:[63],0xCF0B:[Math.round(110+110*Math.sin(t))*13>>8,Math.round(110+110*Math.sin(t))*13&255],0xCF0C:[24,0],0xCF0D:[7,0],0xCF08:[3],0xCF0E:[42],0xCF02:[0x15,0x18],0xCF0A:[128,Math.cos(t)>0?60:0]}:{})}[id];
        if(id===0x0200&&h==="731")return z([0x7F,0x22,0x33]);return z(v?[0x62,d[1],d[2],...v]:[0x7F,0x22,0x31])}
      return z([0x7F,d[0],0x11])}
    if(this.hdr!=="7DF"&&this.hdr!=="7E0")return say("NO DATA");
    if(d[0]===0x22&&d[1]===1&&this.hdr==="7E0"){const x=Math.max(0,Math.sin((Date.now()-this.t0)/1500)),w2=n=>[n>>8,n&255],a=Math.round(76+344*x),pl=Math.round(643+2884*x),q={0x10:w2(Math.round(65535*x)),0x62:w2(2*a+1),0x63:w2(a),0x5B:w2(pl),0x5C:w2(4090-pl)}[d[2]];if(q)return R([0x62,1,d[2],...q])}
    if(d[0]===6){if(d[1]===0)return R([0x46,0,0x80,0,0,1]);if(d[1]===0x20)return R([0x46,0x20,0x80,0,0,0]);if(d[1]===1)return R([0x46,1,1,0x0A,0,90,0,0,0,200]);if(d[1]===0x21)return R([0x46,0x21,0x80,0x84,0,40,0,50,0,99]);return say("NO DATA")}
    if(d[0]===1&&d.length>2){const o=[0x41];for(const p of d.slice(1)){const v=this.pid(p);if(v)o.push(p,...v)}return R(o)}
    if(d[0]===1){const v=this.pid(d[1]);return v?R([0x41,d[1],...v]):say("NO DATA")}
    if(d[0]===2){if(this.clear)return say("NO DATA");if(d[1]===0)return R([0x42,0,0,0x58,0x18,0,0]);if(d[1]===2)return R([0x42,2,0,0x01,0x13]);const v={4:[70],5:[122],0xC:[0x17,0x70],0xD:[0]}[d[1]];return v?R([0x42,d[1],0,...v]):say("NO DATA")}
    if(d[0]===3)return R(this.clear?[0x43,0]:[0x43,1,1,0x13]);
    if(d[0]===7)return R(this.clear?[0x47,0]:[0x47,1,5,0x62]);
    if(d[0]===10)return say("NO DATA");
    if(d[0]===4){this.clear=true;return R([0x44])}
    if(d[0]===9&&d[1]===2)return R([0x49,2,1,...str("DEMO0000000000001")]);
    if(d[0]===9&&d[1]===4)return R([0x49,4,1,...str("DEMO-CAL-0001\0\0\0")]);
    if(d[0]===0x3E)return R([0x7E,0]);
    if(d[0]===0x22&&d[2]===0x90)return R([0x62,0xF1,0x90,...str("DEMO0000000000001")]);
    if(d[0]===0x22&&[0x87,0x93,0x95].includes(d[2]))return R([0x62,0xF1,d[2],...str(d[2]===0x87?"DEMO-7E0":d[2]===0x93?"HW.DEMO":"SW.DEMO")]);if(d[0]===0x22&&d[2]===0x89)return R([0x62,0xF1,0x89,...str("SW-DEMO-1")]);
    if(d[0]===0x19)return R([0x59,2,0xFF,1,0x13,0x1C,0x2F]);
    if(d[0]===0x22)return R([0x7F,0x22,0x31]);
    return R([0x7F,d[0],0x11]);
  }
  async close(){clearInterval(this.mon)}
}

const S={log:[],live:{},samples:[],can:null,rep:{}};
let elm=null,task=null,stopTask=null;
function addLog(tx,rx){S.log.push({t:new Date().toISOString(),tx,rx});if(S.log.length>8000)S.log.splice(1000,1)}

function status(s,c=""){$("status").textContent=s;$("status").className=c;if(typeof drawHome==="function"&&S.connecting)drawHome()}
function prog(s){$("prog").textContent=s}

const GROUPS=[["home","System scan",[["home"]]],["codes","Trouble codes (DTC)",[["codes","Read / clear"],["ref","Code (DTC) database and specs"]]],["live","Live data",[["live"]]],["test","Tests",[["shift","Shift actuator (shifter)"],["steer","EPS (power steering)"],["thr","APP / TPS (throttle)"],["bat","Battery / charging"],["inp","Switch inputs"],["self","Mode 06 (engine self-tests)"]]],["rep","Reports",[["rep"]]],["info","Info",[["mod","ECU (module) identification"],["conn","Communication (data link)"],["about","About"]]]];
let cur="home";const lastIn={};
function tab(k){
  const g=GROUPS.find(g=>g[2].some(s=>s[0]===k)),was=cur;cur=k;lastIn[g[0]]=k;
  document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("on",s.id==="t-"+k));
  $("nav").innerHTML=GROUPS.map(x=>`<button data-g="${x[0]}" ${x===g?'aria-current="page"':""}>${x[1]}</button>`).join("");
  $("sub").innerHTML=g[2].length>1?g[2].map(s=>`<button data-k="${s[0]}" ${s[0]===k?'aria-current="page"':""}>${s[1]}</button>`).join(""):"";
  if(k==="live")pickLive(S.lm||"72D");else if(was==="live"&&S.lvOn&&stopTask)stopTask();
}
$("nav").onclick=e=>{const g=e.target.dataset.g;if(g){tab(lastIn[g]||GROUPS.find(x=>x[0]===g)[2][0][0]);$("nav").querySelector("[aria-current]").focus()}};
$("sub").onclick=e=>{const k=e.target.dataset.k;if(k){tab(k);$("sub").querySelector("[aria-current]").focus()}};

function ui(){
  const live=!!elm,on=live&&!S.scanning,ecu=on&&!!S.proto;
  $("bUsb").disabled=$("bDemo").disabled=live||S.connecting;$("bOff").disabled=!live;$("bReport").disabled=$("bShare").disabled=$("bPrint").disabled=!S.log.length;$("bBat").disabled=!on;for(const b of["gGo","thGo","epGo","inGo"])$(b).disabled=!(on&&S.proto==="6");
  $("bFull").disabled=!on;
  for(const b of["bCodes","bLive","bMod","b06"])$(b).disabled=!ecu;
  $("bClear").disabled=!(ecu&&$("unlock").checked);
  $("bCsv").disabled=!S.samples.length;
  $("bUsb").hidden=live||!("serial"in navigator);$("bOff").hidden=!live;uiX();
}
async function runTask(fn,loop=false){
  if(stopTask)stopTask();
  if(task)await task;
  if(!elm)return;
  const p=(async()=>{try{S.scanning=!loop;ui();await fn()}catch(e){if(elm)status(e.message,"bad")}})();
  task=p;await p;S.scanning=false;if(task===p){task=null;stopTask=null}
  ui();
}

async function connect(kind){
  S.connecting=true;S.log=[];S.rep={};S.glance=null;S.proto=null;S.samples=[];S.live={};S.can=null;S.pids=[];S.demo=kind==="demo";S.shiftLog=null;Object.assign(G,{shifts:[],gear:null,a:null,gi:0,res:{},fin:false,run:false});drawShift();S.thrLog=S.epsLog=null;for(const x of["thT","epT","t06","batT","batS","inT","inS","mTiles"])$(x).textContent="";
  $("modP").textContent=$("info").innerHTML=$("mods").innerHTML=$("tiles").innerHTML="";$("codes").innerHTML='<p class="note">No codes read yet.</p>';
  let t=null;
  try{
    if(kind==="demo"){t=new SimT();elm=new Elm(t);S.adapter="Simulator"}
    else{
      const port=S.testPort||await navigator.serial.requestPort();
      ui();
      let found=false;
      for(const baud of[115200,500000,230400,1000000,38400,9600]){
        status("Adapter search, "+baud+" baud");
        t=new SerialT(port);await t.open(baud);
        const e=new Elm(t);
        await e.cmd("ATI",900);
        const r=await e.cmd("ATI",1200);
        if(/ELM|STN|OBD/i.test(r)){elm=e;S.baud=baud;found=true;break}
        await t.close();
      }
      if(!found)throw new Error("That port isn't answering like an OBD adapter. Unplug it, plug it back in and pick it again.");
      t.onLost=()=>lost("Adapter disconnected");
    }
    $("demo").style.display=S.demo?"block":"none";
    status("Adapter init");
    const id=await elm.cmd([230400,500000,1000000].includes(S.baud)&&!S.demo?"ATWS":"ATZ",4000);
    for(const c of["ATE0","ATL0","ATS0","ATH1","ATAT1"])await elm.cmd(c);
    const st=await elm.cmd("STI");
    S.adapter=(id.split("\n").pop()+(st&&st!=="?"?" / "+st:"")).trim();
    if(!S.demo&&S.baud===115200&&/STN/.test(st)){
      let known=null;try{known=localStorage.getItem("c6qs-link")}catch(e){}
      for(const b of known?known.split(",").map(Number):[500000,230400]){
        if(!b)break;
        status("Link speed negotiation");await elm.cmd("STBRT4000");
        if(await elm.speedUp(b,115200)){S.baud=b;break}
      }
      try{localStorage.setItem("c6qs-link",S.baud===115200?"0":String(S.baud))}catch(e){}
    }
    await findEcu();
  }catch(e){
    if(elm){await disconnect()}else if(t){await t.close()}
    status(e.name==="NotFoundError"?"No adapter selected":/open serial port/i.test(e.message)?"Couldn't open the adapter. Close any other app using it, then try again.":e.message,"bad");
  }
  S.connecting=false;ui();if(elm&&S.proto)await runTask(checkup);
}
async function findEcu(){
  S.volt=await elm.cmd("ATRV");
  status("Protocol search");
  await elm.cmd("ATSP0");
  let r=await elm.cmd("0100",25000);
  let p=(await elm.cmd("ATDPN")).replace(/^A(?=.)/,"");
  let ok=parseResp(r,p).msgs.some(m=>m.data[0]===0x41);
  S.tried=[{proto:"auto",reply:r}];
  if(!ok)for(p of["6","8","7","9","5","4","3"]){
    status("Protocol search: "+PROTO[p]);
    await elm.cmd("ATSP"+p);r=await elm.cmd("0100",9000);S.tried.push({proto:PROTO[p],reply:r});
    if(parseResp(r,p).msgs.some(m=>m.data[0]===0x41)){ok=true;break}
  }
  if(ok){S.proto=p;await elm.cmd("ATSP"+p);
    await readPids();status(S.demo?"Demo, CAN (data network)":PROTO[p]||"Protocol "+p,"ok");buildPick();
  }else{S.proto=null;status("Adapter OK, no ECM (engine computer) response","bad")}
  renderInfo();
}
async function disconnect(){
  if(stopTask)stopTask();if(task)await Promise.race([task,sleep(1500)]);
  const e=elm;elm=null;if(e){e.kill();await e.t.close()}
  S.proto=null;task=stopTask=null;status("Not connected");$("demo").style.display="none";ui();
}
function lost(m){const e=elm;elm=null;S.proto=null;if(e){e.kill();e.t.close()}status(m,"bad");ui()}

const ask=async(c,ms)=>parseResp(await elm.cmd(c,ms),S.proto);
async function readPids(){
  const set=new Set();S.ecus=new Set();
  for(let base=0;base<=0xC0;base+=0x20){
    const r=await ask("01"+hx(base));let more=false;
    for(const m of r.msgs){if(m.data[0]!==0x41||m.data[1]!==base)continue;S.ecus.add(m.ecu);
      for(let i=0;i<32;i++)if(m.data[2+(i>>3)]&(128>>(i&7))){set.add(base+i+1);if(i===31)more=true}}
    if(!more)break;
  }
  S.pids=[...set].filter(p=>p%0x20).sort((a,b)=>a-b);
}
async function readPid(p){
  const r=await ask("01"+hx(p),3000);
  const m=r.msgs.find(m=>m.data[0]===0x41&&m.data[1]===p);if(!m)return null;
  const raw=m.data.slice(2),def=PIDS[p];
  return{raw:hex(raw),text:TXT[p]?TXT[p][1](raw):undefined,val:def&&raw.length>=def[2]?def[3](raw):null};
}
const fmt=(v,u)=>v==null?"n/a":(["rpm","kPa","km/h","°C","s","km","min","Nm",""].includes(u)?Math.round(v):u==="V"||u==="λ"?v.toFixed(2):v.toFixed(1));
function tbl(head,rows){return `<div class="tw"><table><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</table></div>`}
function renderInfo(){
  const R=S.rep,rows=[["Adapter",esc(S.adapter)],["DLC (diagnostic port) supply",esc(S.volt)],["Protocol",S.proto?esc(PROTO[S.proto]||S.proto):"No ECU answer"]];
  if(S.proto)rows.push(["OBD (engine diagnostics) responders",esc([...S.ecus].join(", "))],["Mode 01 PIDs (live data values) supported",S.pids.length]);
  if(R.vin)rows.push(["VIN",esc(R.vin.map(v=>v.text).join(", ")||"Not reported")]);
  if(R.cal)rows.push(["Calibration ID (engine software), Mode 09",esc(R.cal.map(v=>v.text).join(", ")||"Not reported")]);
  if(R.mil!=null)rows.push(["MIL (check engine light)",R.mil?"On":"Off"]);
  if(R.codes)rows.push(["ECM (engine computer) trouble codes (DTC)",R.codes.stored.length+R.codes.pending.length+R.codes.permanent.length]);
  let h=tbl(["Parameter","Value"],rows);
  if(!S.proto&&S.tried)h+="<h2>Protocol attempts</h2>"+tbl(["Protocol","Reply"],S.tried.map(x=>[esc(x.proto),`<span class="m">${esc(x.reply)}</span>`]));
  if(R.snapshot)h+="<h2>Mode 01 (live data) snapshot</h2>"+tbl(["PID (data ID)","Value","Raw"],R.snapshot.map(x=>[`<span class="m">${x.pid}</span> `+esc(PN[parseInt(x.pid,16)]||x.name),x.text?esc(x.text):x.val==null?"Not decoded":esc(fmt(x.val,x.unit)+" "+x.unit),`<span class="m">${x.raw}</span>`]));
  $("info").innerHTML=h;
}
async function readCodes(){
  const c={at:new Date().toISOString(),errors:[]};
  for(const[k,m]of[["stored",3],["pending",7],["permanent",10]]){
    const r=await ask("0"+hx(m,1),8000);c[k]=parseDtcs(r.msgs,m,S.proto);
    if(r.err&&!(m===10&&r.err==="NODATA")&&!r.msgs.length)c.errors.push(k+": "+(r.err==="NODATA"?"no reply":r.err));
  }
  c.modules=null;
  if(S.proto==="6"){
    if(!S.demo&&await engineRunning())c.modNote="Other modules were skipped because the engine is running.";
    else{
      c.modules=[];
      try{
        await elm.cmd("ATCRA7XX");await elm.cmd("ATST64");await elm.cmd("ATFCSH700");await elm.cmd("ATFCSD300000");await elm.cmd("ATFCSM1");
        for(const[a,name]of MODS){
          await elm.cmd("ATSH"+a);await elm.cmd("ATFCSH"+a);
          let m,alive=false;for(let n=0;n<2&&!m&&elm;n++)m=(await ask("1902FF",6000)).msgs.filter(m=>!(m.data[0]===0x7F&&m.data[2]===0x78)).pop();alive=!!m||(await ask("3E00",3000)).msgs.length>0;
          const u=m&&m.data[0]===0x59?udsCodes(m.data.slice(3),a):null,mod={address:a,name,text:u?u.text:m?"Refused the request":"No answer",ok:!!u,resp:alive,bad:u?u.bad:[],details:[]};
          for(const x of u?u.bad.slice(0,10):[]){
            const got={};
            for(const[k,sub]of[["history","06"],["snapshot","04"]]){
              const q=(await ask("19"+sub+x.raw+"FF",6000)).msgs.filter(m=>!(m.data[0]===0x7F&&m.data[2]===0x78)).pop();
              got[k]=!q?"no answer":q.data[0]===0x7F?"not supported ("+hx(q.data[2]||0)+")":q.data[0]===0x59&&q.data.length>6?hex(q.data.slice(6)):"none stored";
            }
            const parts=/^[0-9A-F]+$/.test(got.snapshot)?splitSnap(got.snapshot):null;if(parts)got.parts=parts;
            mod.details.push({code:x.code,...got});
          }
          c.modules.push(mod);
        }
      }finally{if(elm)for(const x of["ATFCSM0","ATAR","ATSH7DF","ATST32"])await elm.cmd(x)}
    }
  }
  c.freeze=null;
  const f=(await ask("020200",4000)).msgs.find(m=>m.data[0]===0x42&&m.data[1]===2);
  if(f&&(f.data[3]||f.data[4])){
    c.freeze={code:dtcName(f.data[3],f.data[4]),vals:[]};
    const sup=(await ask("020000",4000)).msgs.find(m=>m.data[0]===0x42&&m.data[1]===0);
    if(sup)for(let i=0;i<32;i++){const p=i+1;if(!(sup.data[3+(i>>3)]&(128>>(i&7)))||!PIDS[p])continue;
      const v=(await ask("02"+hx(p)+"00",3000)).msgs.find(m=>m.data[0]===0x42&&m.data[1]===p);
      if(v&&v.data.length>=3+PIDS[p][2])c.freeze.vals.push({name:PIDS[p][0],unit:PIDS[p][1],val:PIDS[p][3](v.data.slice(3))})}
  }
  S.rep.codes=c;(S.rep.codeHistory=S.rep.codeHistory||[]).push(c);renderCodes();return c;
}
async function fullScan(){
  if(!S.proto){prog("Protocol search");await findEcu();if(!S.proto){prog("No ECM (engine computer) response. See the comm log (adapter traffic).");return}}
  prog("Vehicle information (Mode 09)");
  S.rep.vin=parseInfoText((await ask("0902",8000)).msgs,2,S.proto);
  S.rep.cal=parseInfoText((await ask("0904",8000)).msgs,4,S.proto);
  const m=(await ask("0101")).msgs.find(m=>m.data[0]===0x41&&m.data[1]===1);S.rep.mil=m?!!(m.data[2]&128):null;
  prog("Reading trouble codes (DTC)");await readCodes();
  S.rep.snapshot=[];
  for(const p of S.pids){prog("Live data (Mode 01), PID (data ID) "+(S.rep.snapshot.length+1)+" of "+S.pids.length);const v=await readPid(p);S.rep.snapshot.push({pid:hx(p),name:PIDS[p]?PIDS[p][0]:TXT[p]?TXT[p][0]:"PID "+hx(p),unit:PIDS[p]?PIDS[p][1]:"",val:v?v.val:null,text:v?v.text:undefined,raw:v?v.raw:"no reply"})}
  S.volt=await elm.cmd("ATRV");
  prog("Engine self-tests (Mode 06)");await readTests();
  renderInfo();prog("Module identification");await probe();
  prog("Done. Save the report.");
}
async function engineRunning(){if(!S.pids.includes(0x0C))return null;const v=await readPid(0x0C);return v&&v.val!=null?v.val>0:null}
const UDS=[["3E00","Responds"],["22F190","VIN"],["22F187","Part number"],["22F188","ECU software number"],["22F189","Software version"],["22F18A","Supplier"],["22F18C","Serial number"],["22F191","Hardware number"],["22F193","Hardware version"],["22F195","Supplier software version"],["1902FF","Fault checks (UDS)"],["22F197","System name"],["190A","Codes it can report"]];
const IDN={"Responds":"Tester present, 3E 00 (responds)","VIN":"VIN (vehicle identification number), F190","Part number":"Part number, F187","ECU software number":"ECU (module) software number, F188","Software version":"ECU (module) software version, F189","Supplier":"Supplier, F18A","Serial number":"Serial number, F18C","Hardware number":"ECU (module) hardware number, F191","Hardware version":"Supplier hardware version, F193","Supplier software version":"Supplier software version, F195","Fault checks (UDS)":"Trouble codes (DTC), 19 02 FF","System name":"System name, F197","Codes it can report":"Codes it can set (supported DTCs), 19 0A"};
async function readModule(mod){
    for(const[c,name]of UDS){
      const r=await ask(c,6000);
      const m=r.msgs.filter(m=>!(m.data[0]===0x7F&&m.data[2]===0x78)).pop();
      if(!m){if(c==="3E00"&&!mod.items.length){const r2=await ask("22F190",6000);if(!r2.msgs.length)break}continue}
      const sid=parseInt(c.slice(0,2),16);let v;
      if(m.data[0]===0x7F)v="Refused ("+hx(m.data[2]||0)+")";
      else if(m.data[0]!==sid+0x40)v="Unexpected "+hex(m.data);
      else if(sid===0x3E)v="Yes";
      else if(c==="190A"){const u=[];for(let i=3;i+3<m.data.length;i+=4)u.push(dtcName(m.data[i],m.data[i+1])+"-"+hx(m.data[i+2]));v=u.length?u.length+": "+u.map(c=>{const i=codeInfo(c,mod.address),t=i?i.text:ftb(c);return c+(t?" ("+t+")":"")}).join(", "):"None listed"}
      else if(sid===0x19){const u=udsCodes(m.data.slice(3),mod.address);v=u.text;mod.checks=u.all.map(x=>x.code+":"+hx(x.status))}
      else if(sid===0x18){const d=m.data.slice(2),o=[];for(let i=0;i+2<d.length;i+=3)o.push(dtcName(d[i],d[i+1])+" (status "+hx(d[i+2])+")");v=o.join(", ")||"None"}
      else{const d=m.data.slice(sid===0x22?3:2),tx=d.filter(c=>c).every(c=>c>31&&c<127);v=(tx?String.fromCharCode(...d.filter(c=>c)).trim():hex(d))||"Blank"}
      mod.items.push({name,value:v});
    }
}
async function probe(){
  S.rep.modules=[];
  if(!isCan(S.proto)){$("mods").innerHTML='<p class="note">This quad answered on the K-line, so there are no CAN modules to probe from here.</p>';return}
  if(await engineRunning()&&!S.demo){$("mods").innerHTML='<p class="warn">Skipped, engine running. Set KOEO (key on, engine off) and retry.</p>';return}
  if(S.proto==="6"){
    for(const[a,name]of allMods()){$("modP").textContent="Reading "+name;const mod={address:a,items:[]};await withModule(a,()=>readModule(mod));if(mod.items.length)S.rep.modules.push(mod)}
    $("modP").textContent="";renderMods();return;
  }
  const long=idLen(S.proto)===8;
  const targets=long?[...S.ecus].map(e=>"DA"+e.slice(-2)+"F1"):[0,1,2,3,4,5,6,7].map(i=>"7E"+i);
  try{
    await elm.cmd("ATST64");
    for(const h of targets){
      await elm.cmd("ATSH"+h);
      const mod={address:h,items:[]};
      await readModule(mod);
      if(mod.items.length)S.rep.modules.push(mod);
    }
  }finally{if(elm){await elm.cmd("ATSH"+(long?"DB33F1":"7DF"));await elm.cmd("ATST32")}}
  renderMods();
}
function renderMods(){
  const list=S.rep.modules||[];
  let h=list.map(m=>`<h3>${esc(modName(m.address)||"Unknown module")}, <span class="m">${esc(m.address)}</span>${m.reply?` (response <span class="m">${esc(m.reply)}</span>)`:""}</h3>`+tbl(["Item","Response"],m.items.map(i=>[esc(IDN[i.name]||i.name),`<span class="m">${esc(String(i.value).replace(/^Refused \((..)\)$/,(_,c)=>nrcTxt(c)))}</span>`]))).join("");
  if(S.rep.modules&&!S.rep.modules.length)h+='<p class="note">No modules answered at the standard addresses.</p>';
  $("mods").innerHTML=h;
}

async function clearCodes(){
  const where=$("clrW").value,run=await engineRunning();
  if(run&&!S.demo){status("Engine running. Set KOEO (key on, engine off) before clearing codes","bad");return}
  if(run===null&&S.pids.includes(0x0C)){status("Couldn't confirm the engine is off, so nothing was cleared. Try again.","bad");return}
  status("Reading codes and saving a report first…");await readCodes();
  const seen=a=>{const c=S.rep.codes;if(a==="7E0")return c.errors.some(e=>!e.startsWith("permanent"))?null:[...new Set([...c.stored,...c.pending].map(x=>x.code))];const m=(c.modules||[]).find(m=>m.address===a);return !m||/^(No answer|Refused)/.test(m.text)?null:m.details.map(d=>d.code)};
  const list=where==="all"?allMods():allMods().filter(m=>m[0]===where),before={},log=S.rep.clear={at:new Date().toISOString(),target:where,modules:[]};
  for(const[a]of list)before[a]=seen(a);
  await saveReport();
  for(const[a,name]of list){
    let m;status("Clearing "+name+"…");
    if(a==="7E0"){await elm.cmd("ATSTFF");try{const q=parseResp(await elm.cmd("04",8000,true),S.proto).msgs;m=q.find(m=>m.data[0]===0x44)||q.pop()}finally{if(elm)await elm.cmd("ATST32")}}
    else await withModule(a,async()=>{await elm.cmd("ATSTFF");m=lastReal(parseResp(await elm.cmd("14FFFFFF",8000,true),S.proto))});
    log.modules.push({address:a,name,before:before[a],reply:m?hex(m.data):null,accepted:!!m&&m.data[0]===(a==="7E0"?0x44:0x54)});
  }
  $("unlock").checked=false;status("Checking the codes are gone…");
  await sleep(1500);await readCodes();
  const good=[],bad=[];
  for(const x of log.modules){
    x.after=seen(x.address);
    const why=!x.after?"couldn't check, no answer":x.after.length?(x.accepted?"accepted, but "+x.after.join(", ")+" is still there or came back":x.reply&&x.reply.startsWith("7F")?"refused, reason "+x.reply.slice(4,6):"no reply, "+x.after.join(", ")+" still there"):x.accepted?"":"no codes now, but the command wasn't confirmed";
    x.result=why||"cleared";(why?bad:good).push(x.name+(why?" ("+why+")":""));
  }
  await saveReport();
  status(bad.length?"Not cleared: "+bad.join("; ")+". Codes were read again.":"Codes (DTC) cleared, rescan complete",bad.length?"bad":"ok");
}

function buildPick(){
  const av=S.pids.filter(p=>PIDS[p]);
  $("pick").innerHTML=av.map(p=>`<label><input type="checkbox" value="${p}" ${DEFAULT_LIVE.includes(p)?"checked":""}> ${hx(p)} ${esc(PN[p]||PIDS[p][0])}</label>`).join("")||'<p class="note">The ECU didn\'t list any values this tool can decode.</p>';
}
const picked=()=>[...$("pick").querySelectorAll("input:checked")].map(i=>+i.value);
async function readBatch(ps){
  const out={},m=(await ask("01"+ps.map(p=>hx(p)).join(""),3000)).msgs.find(m=>m.data[0]===0x41);if(!m)return out;
  for(let i=1,d=m.data;i<d.length;){const p=d[i],n=PIDS[p]&&PIDS[p][2];if(!n||!ps.includes(p)||i+1+n>d.length)break;out[p]=PIDS[p][3](d.slice(i+1,i+1+n));i+=1+n}
  return out;
}
async function liveLoop(){
  let on=true;stopTask=()=>{on=false};
  $("bLive").textContent="Pause";S.lvOn=true;S.samples=[];S.live={};elm.quiet=true;
  const t0=performance.now();let n=0,multi=null;
  try{
    while(on&&elm){
      const ps=picked();
      if(!ps.length){await sleep(200);continue}
      const put=(p,val)=>{const t=(performance.now()-t0)/1000,h=S.live[p]=S.live[p]||[];h.push([t,val]);while(h.length&&h[0][0]<t-60)h.shift();S.samples.push([t,p,val]);if(S.samples.length>400000)S.samples.splice(0,1000);n++};
      if(multi===null&&ps.length>1&&isCan(S.proto)){const g=ps.slice(0,6),o=await readBatch(g);multi=g.every(p=>p in o)}
      if(multi)for(let i=0;i<ps.length&&on&&elm;i+=6){const o=await readBatch(ps.slice(i,i+6));for(const p in o)put(+p,o[p])}
      else for(const p of ps){if(!on||!elm)break;const v=await readPid(p);if(v&&v.val!=null)put(p,v.val)}
      drawTiles(ps);$("bCsv").disabled=!S.samples.length;$("rate").textContent=(n/((performance.now()-t0)/1000)).toFixed(0)+" samples/s";
      await sleep(0);
    }
  }finally{S.lvOn=false;if(elm)elm.quiet=false;$("bLive").textContent="Start"}
}

const LAMP={0:"Off",0x10:"Marker",0x12:"Low beam",0x13:"High beam"},GEARC={9:"P",10:"R",11:"N",12:"L",13:"H"},TURN={0:"Off",4:"Left",8:"Right",12:"Both"};
const DEC=[
["Engine speed (RPM)","110",d=>Math.round((d[2]*256+d[3])/4)+" rpm","Confirmed"],
["Vehicle speed","111",d=>((d[3]*256+d[4])/100).toFixed(1)+" km/h","Confirmed"],
["Odometer","151",d=>((d[3]*65536+d[4]*256+d[5])/10).toFixed(1)+" km","Confirmed"],
["Engine coolant temperature (ECT)","110",d=>(d[4]*.75-48).toFixed(0)+" °C","Confirmed"],
["Intake air temperature (IAT)","112",d=>(d[4]*.75-48).toFixed(0)+" °C","Likely"],
["Engine state","114",d=>["Stopped","Starting","Running","Shutting down"][d[0]]||"Code "+hx(d[0]),"Confirmed"],
["Battery voltage","282",d=>(d[4]/10).toFixed(1)+" V","Confirmed"],
["Gear","129",d=>GEARC[d[0]&15]||"Between gears","Confirmed"],
["Drive mode (axles)","22E",d=>({0x20:"2WD",0x40:"4WD",0x60:"4WD, diff locked"}[d[0]]||"Code "+hx(d[0])),"Confirmed"],
["Drive switch","202",d=>({0x10:"2WD",0x20:"4WD",0x30:"Diff lock"}[d[3]]||"Code "+hx(d[3])),"Confirmed"],
["MODE button (ride mode)","151",d=>d[2]&0x10?"Comfort":"Trail","Confirmed"],
["Throttle lever","082",d=>(d[0]/2.5).toFixed(0)+" %","Confirmed"],
["Brake switch (hand or foot)","111",d=>d[6]&1?"Applied":"Released","Confirmed"],
["Override button","111",d=>d[2]&4?"Pressed":"Released","Confirmed"],
["Speed limit","111",d=>(w(d)/100).toFixed(0)+" km/h","Likely"],
["Headlights","130",d=>LAMP[d[3]&0x13]||"Code "+hx(d[3]),"Confirmed"],
["Turn signals","130",d=>TURN[d[3]&12],"Confirmed"],
["Hazard lights","130",d=>d[2]&1?"On":"Off","Confirmed"],
["Horn","130",d=>d[2]&0x80?"On":"Off","Confirmed"],
["Steering effort","282",d=>d[0]+" (raw)","Likely"],
["Fuel level (approx.)","130",d=>{const r=w(d)/10;return Math.max(0,Math.min(100,(445-r)/4.37)).toFixed(0)+" %, sender "+r.toFixed(1)+" Ω"},"Likely"],
["Oil pressure switch","130",d=>d[2]&0x20?"No pressure":"Pressure OK","Likely"],
["Fuel use","110",d=>d[5]*256+d[6]+" (raw)","Unconfirmed"],
["Front to back tilt","119",d=>(d[5]-45)+"°","Unconfirmed"]];

const store={get(k,d){try{return JSON.parse(localStorage.getItem("c6qs-"+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem("c6qs-"+k,JSON.stringify(v))}catch(e){}}};
async function withModule(a,fn){
  try{
    for(const c of["ATCRA7XX","ATST64","ATSH"+a,"ATFCSH"+a,"ATFCSD300000","ATFCSM1"])await elm.cmd(c);
    return await fn();
  }finally{if(elm){elm.quiet=false;for(const c of["ATFCSM0","ATAR","ATSH7DF","ATST32"])await elm.cmd(c)}}
}
const allMods=()=>[["7E0","ECM (engine computer)"],...MODS];
const lastReal=r=>r.msgs.filter(m=>!(m.data[0]===0x7F&&m.data[2]===0x78)).pop();

async function readDid(id,quick){
  let r=await ask("22"+hx(id,4)+(quick?"1":""),3000),m=lastReal(r);
  const ok=m&&(m.data[0]===0x7F?m.data[1]===0x22:m.data[0]===0x62&&m.data[1]*256+m.data[2]===id);
  if(quick&&!ok&&r.err!=="NODATA"){await sleep(15);return readDid(id,false)}
  if(!ok)return{none:true};
  return m.data[0]===0x7F?{nrc:m.data[2]}:{data:m.data.slice(3)};
}
const u16=d=>d[0]*256+d[1],GEARS="PRNHL";
const gearTxt=g=>g%2?"Between "+GEARS[g>>1]+" and "+(GEARS[(g>>1)+1]||"?"):GEARS[g>>1]||"Code "+g;
const SEL={0:"None",1:"Park",4:"Reverse",8:"Neutral",32:"Forward"},selTxt=v=>SEL[v]||"Code "+hx(v);
const KNOW={CF00:["Battery",d=>d[0]===255?"not available":(d[0]/10).toFixed(1)+" V"],CF01:["Vehicle speed*",d=>u16(d)===65535?"not available":u16(d)+" (raw)"],CF02:["Engine speed*",d=>u16(d)===65535?"not available":Math.round(u16(d)/4)+" rpm"],CF03:["Odometer",d=>d.every(x=>x===255)?"not available":((d[0]*65536+u16(d.slice(1)))/10).toFixed(1)+" km"]};
const KNOW72={"3100":["Shift position A",u16],"3101":["Shift position B",u16],"3102":["Motor effort*",d=>d[0]],"3103":["Gear",d=>gearTxt(d[0])],"3122":["Motor voltage*",d=>(u16(d)/1000).toFixed(1)+" V"],"3123":["Selector",d=>selTxt(d[0])]};
const KNOWX={"731:CF0F":["Steering effort A",u16],"731:CF10":["Steering effort B",u16],"731:CF09":["Motor angle",d=>u16(d)-32768+"°"],"731:CF0A":["Motor speed, plus is left",d=>u16(d)-32768],"731:CF0B":["Assist motor current*",d=>(u16(d)/100).toFixed(0)+" A"],"7E0:0110":["Throttle lever",d=>(u16(d)/655.35).toFixed(0)+" %"],"7E0:0162":["Lever sensor A",d=>(u16(d)*5/1023).toFixed(2)+" V"],"7E0:0163":["Lever sensor B",d=>(u16(d)*5/1023).toFixed(2)+" V"],"7E0:015B":["Throttle plate sensor 1",d=>(u16(d)*5/4095).toFixed(2)+" V"],"7E0:015C":["Throttle plate sensor 2",d=>(u16(d)*5/4095).toFixed(2)+" V"],"715:0012":["Light switch",d=>d[0]?"on ("+hx(d[0])+")":"off (00)"],"731:CF11":["Temperature A*",d=>d[0]-40+" °C"],"731:CF12":["Temperature B*",d=>d[0]-40+" °C"],"714:F201":["Odometer",d=>((d[0]*65536+u16(d.slice(1)))/10).toFixed(1)+" km"]};
const LEN={CF11:1,CF12:1,F201:3,CF0F:0,CF10:0,CF09:0,CF0A:0,CF0B:0,"0110":2,"0162":2,"0163":2,"015B":2,"015C":2,"0012":1};
const meaning=(a,k,h)=>{if(a==="72D"&&k==="3124"&&h.length>=20){const d=unhex(h);return"Stored gear positions: "+[...GEARS].map((g,i)=>g+" "+u16(d.slice(i*2))).join(", ")}const x=KNOWX[a+":"+k];if(x&&h&&(!LEN[k]||h.length===LEN[k]*2))return x[0]+": "+x[1](unhex(h));const m=KNOW[k]||(a==="72D"&&KNOW72[k]),n={CF00:1,CF01:2,CF02:2,CF03:3,"3100":2,"3101":2,"3122":2}[k]||1;return m&&h&&h.length===n*2?m[0]+": "+m[1](unhex(h)):""};

const NORMAL={P:[4843,4944],R:[11507,11445],N:[15925,15829],H:[20123,20107],L:[27619,27608]};
const normal=()=>store.get("shift",null)||NORMAL;
const G={shifts:[]};
async function shiftView(){
  let on=true;stopTask=()=>{on=false};$("gGo").textContent="Stop";
  Object.assign(G,{shifts:[],gear:null,a:null,b:null,step:0,settled:{},gi:0,res:{},fin:false,run:true});drawShift();S.rep.shifts=G.shifts;S.shiftLog=[];
  const t0=performance.now(),now=()=>(performance.now()-t0)/1000;let last=null,mv=null,n=0,miss=0,volts=null,press=null;G.sel=null;
  const slow=["CF00","CF02","CF03"];
  try{await withModule("72D",async()=>{
    {const x=await readDid(0x3124,false);G.learn=x.data&&x.data.length>=10?[0,1,2,3,4].map(i=>u16(x.data.slice(i*2))):null}elm.quiet=true;
    while(on&&elm){
      const o={},ta=now();
      for(const k of["3103","3100","3101","3102","3122","3123",mv?"CF00":slow[n%3]]){if(!on||!elm)break;const x=await readDid(parseInt(k,16),true);if(x.data)o[k]=x.data}
      if(!on||!elm)break;
      n++;const t=now();G.step=t/n;
      if(!o["3103"]||!o["3100"]||!o["3101"]){if(++miss>10){$("gS").textContent="GSM (shifter) not responding. Check KOEO (key on, engine off).";break}continue}miss=0;
      G.gear=o["3103"][0];const pa=G.a;G.a=u16(o["3100"]);G.b=u16(o["3101"]);
      if(o["3102"])G.eff=o["3102"][0];if(o["3122"])G.mv=KNOW72["3122"][1](o["3122"]);if(o["3123"]){const v=hx(o["3123"][0]);if(v!==G.sel&&v!=="00")press=t;G.sel=v}
      if(o.CF00){G.v=KNOW.CF00[1](o.CF00);volts=o.CF00[0]===255?null:o.CF00[0]/10}
      if(o.CF02)G.rpm=KNOW.CF02[1](o.CF02);if(o.CF03)G.odo=KNOW.CF03[1](o.CF03);
      if(S.shiftLog.length<20000)S.shiftLog.push([+t.toFixed(2),G.gear,G.a,G.b,G.eff,o["3122"]?u16(o["3122"]):null,G.sel,volts]);
      if(pa==null||Math.abs(G.a-pa)>=60)G.since=ta;const still=t-G.since>=.4,even=G.gear%2===0&&G.gear<=8;
      if(!mv&&last!=null&&(G.gear!==last||(pa!=null&&Math.abs(G.a-pa)>100))){mv={t:ta-G.step,low:volts,peak:0,hi:G.a,lo:G.a,a0:pa,lag:press!=null&&t-press<6?Math.max(0,ta-G.step-press):null};press=null}
      if(mv){if(volts!=null)mv.low=mv.low==null?volts:Math.min(mv.low,volts);mv.peak=Math.max(mv.peak,G.eff||0);mv.hi=Math.max(mv.hi,G.a);mv.lo=Math.min(mv.lo,G.a);
        if(still&&even){if(G.gear!==last)G.shifts.push({from:GEARS[last>>1],to:GEARS[G.gear>>1],s:Math.max(0,G.since-mv.t),a:G.a,b:G.b,low:mv.low,lag:mv.lag,peak:mv.peak,over:Math.max(0,G.a>mv.a0?mv.hi-G.a:G.a-mv.lo)});mv=null;last=G.gear}}
      else if(even&&still)last=G.gear;
      if(even&&still){const g=GEARS[G.gear>>1],x=G.shifts[G.shifts.length-1];G.settled[g]=[G.a,G.b];if(x&&x.to===g){x.a=G.a;x.b=G.b}}
      drawShift();$("gS").textContent=(1/G.step).toFixed(0)+" samples/s";
    }
  });}finally{G.run=false;drawShift();$("gGo").textContent=G.fin?"Repeat test":"Start test";$("gBase").disabled=Object.keys(G.settled||{}).length<5}
}

const t6=(x,v)=>x.u===0x0A?(v*.000122).toFixed(3)+" V":x.u===0x14?v+" Ω":String(v);
async function panel(a,ids,btn,label,st,draw,log){
  let on=true;stopTask=()=>{on=false};$(btn).textContent="Stop";
  const v={},rng={},t0=performance.now();let n=0,miss=0;
  try{await withModule(a,async()=>{
    elm.quiet=true;
    while(on&&elm){
      let got=0;
      for(const k of ids){if(!on||!elm)break;const x=await readDid(parseInt(k,16),true);if(!x.data)continue;got++;const y=v[k]=x.data.reduce((p,c)=>p*256+c,0);const q=rng[k]=rng[k]||[y,y];q[0]=Math.min(q[0],y);q[1]=Math.max(q[1],y)}
      if(!on||!elm)break;
      if(!got){if(++miss>5){$(st).textContent="No response. Check KOEO (key on, engine off).";on=false}continue}
      miss=0;n++;const t=(performance.now()-t0)/1000;if(log.length<20000)log.push([+t.toFixed(2),...ids.map(k=>v[k]??null)]);
      draw(v,rng,false);if(on)$(st).textContent=(n/t).toFixed(0)+" samples/s";
    }
  })}finally{$(btn).textContent=label;if(n)draw(v,rng,true)}
}
const volt10=x=>(x*5/1023).toFixed(2)+" V",volt12=x=>(x*5/4095).toFixed(2)+" V";
function throttleTest(){
  const ids=["0110","0162","0163","015B","015C"],T={a:0,b:0};S.thrLog=[];S.rep.throttle=T;
  return panel("7E0",ids,"thGo","Start test","thS",(v,q,end)=>{
    if(ids.some(k=>v[k]==null)){$("thT").innerHTML='<p class="note">Waiting for data</p>';return}
    const pct=v["0110"]/655.35;if(!end){
      const h=S.thrLog.slice(-3);if(h.length===3&&[h[0],h[2]].every(x=>Math.abs(x[2]-h[1][2])<8&&Math.abs(x[4]-h[1][4])<25)){const m=h[1],sum=m[4]+m[5];T.a=Math.max(T.a,Math.abs(m[2]-2*m[3]));T.lo=Math.min(T.lo??sum,sum);T.hi=Math.max(T.hi??sum,sum);T.n=(T.n||0)+1;if(m[1]>=64800)T.full=true}}
    T.max=q["0110"][1]/655.35;T.min=q["0110"][0]/655.35;
    $("thBar").firstChild.style.width=pct.toFixed(0)+"%";
    const full=T.max>=99&&pct<1,ok=(b,g,w)=>b?g:"<strong>"+w+"</strong>";
    $("thT").innerHTML=tbl(["Parameter","Actual","Range","Result"],[
      ["Throttle demand",pct.toFixed(0)+" %",T.min.toFixed(0)+" to "+T.max.toFixed(0)+" %",full?"Pass, 0 to 100 to 0 %":end?"<strong>Incomplete, full travel not seen</strong>":"Apply to 100 %, release"],
      ["APP1 / APP2 (throttle lever)",volt10(v["0162"])+" / "+volt10(v["0163"]),T.n?"Largest mismatch: "+volt10(T.a):"",!T.n?"Hold steady":ok(T.a<=20,"Pass","Fail, sensors disagree")],
      ["TPS1 / TPS2 (throttle plate)",volt12(v["015B"])+" / "+volt12(v["015C"]),T.n?"Sum "+volt12(T.lo)+" to "+volt12(T.hi):"",!T.n?"Hold steady":!T.full?"Hold 100 % for 2 s":ok(T.lo>=4000&&T.hi<=4180,"Pass","Fail, sensors disagree")]])+'<p class="note">5 V reference assumed. Correlation (sensor agreement) is checked only while the throttle is held still. Limits: APP (throttle lever) 20 counts, TPS (throttle plate) sum 4000 to 4180 counts. Counts are raw sensor units. Project limits based on one C6 Pro Touring, not published by CFMOTO.</p>';
  },S.thrLog);
}
function steerView(){
  const ids=["CF0F","CF10","CF09","CF0A","CF0B","CF0C","CF0D","CF08","CF0E","CF11","CF12","CF02","CF00"];S.epsLog=[];
  const amp=x=>(x/100).toFixed(0)+" A",temp=x=>x-40+" °C";
  const N={CF0F:["Torque sensor T1 (steering effort)*",x=>x],CF10:["Torque sensor T2 (steering effort)*",x=>x],CF0A:["Motor speed (+ is left)",x=>x-32768],CF0B:["Assist motor current*",amp],CF09:["Motor angle",x=>x-32768+"°"],CF12:["Controller temperature*",temp],CF11:["Temperature 2*",temp],CF0C:["Motor drive A*, raw",x=>x],CF0D:["Motor drive B*, raw",x=>x],CF08:["Not decoded",x=>x],CF0E:["Not decoded",x=>x],CF02:["Engine speed*",x=>Math.round(x/4)+" rpm"],CF00:["Battery",x=>(x/10).toFixed(1)+" V"]};
  const order=Object.keys(N),R=S.rep.steering={L:{i:0,e:0},R:{i:0,e:0},mis:0,rpm:0};let side=null;
  return panel("731",ids,"epGo","Start test","epS",(v,q,end)=>{
    if(ids.some(k=>v[k]==null)){$("epT").innerHTML='<p class="note">Waiting for data</p>';return}
    if(!end){const sp=v.CF0A-32768;if(Math.abs(sp)>=24)side=sp>0?"L":"R";else if(v.CF0F<40)side=null;
      if(side){R[side].i=Math.max(R[side].i,v.CF0B);R[side].e=Math.max(R[side].e,v.CF0F)}
      R.mis=Math.max(R.mis,Math.abs(v.CF0F-v.CF10));R.rpm=Math.max(R.rpm,v.CF02/4);R.t0=R.t0??v.CF12;R.t1=Math.max(R.t1??0,v.CF12);R.low=Math.min(R.low??999,v.CF00)}
    const on=R.rpm>400,sd=k=>[k==="L"?"Peak assist current, left (LH)":"Peak assist current, right (RH)",R[k].i?amp(R[k].i)+" at steering effort "+R[k].e:"–",!on?"Engine not running":!R[k].i?"Steer "+(k==="L"?"fully left (LH)":"fully right (RH)"):R[k].i>=500?"Pass":"<strong>Fail, below 5 A</strong>"];
    $("epT").innerHTML=tbl(["Parameter","Peak","Result"],[sd("L"),sd("R"),["Left / right (LH / RH) balance",R.L.i&&R.R.i?amp(R.L.i)+" / "+amp(R.R.i):"",R.L.i&&R.R.i&&on?(Math.min(R.L.i,R.R.i)/Math.max(R.L.i,R.R.i)>=.6?"Pass":"<strong>Fail, ratio below 0.6</strong>"):"Incomplete"],["Lowest battery",(R.low/10).toFixed(1)+" V",""],["Temperature rise*",R.t1-R.t0+" °C",""]])+'<p class="note">Limits: 5 A minimum, balance ratio 0.6. Project limits based on one C6 Pro Touring, not published by CFMOTO. * Decoding not confirmed.</p><h2>EPS (power steering) data</h2>'+tbl(["Parameter","Actual","Min","Max"],order.map(k=>[N[k][0]+` <span class="m">${k}</span>`,"<strong>"+N[k][1](v[k])+"</strong>",N[k][1](q[k][0]),N[k][1](q[k][1])]))},S.epsLog);
}
const SPECS=[["Idle speed","1300 rpm, plus or minus 150","2-5"],["Battery at rest","About 12.75 V. Charge it below 12 V","12-46"],["Battery while starting","8 to 12 V","12-98"],["Charging at 5000 rpm","13.2 to 14.8 V","12-48"],["Battery drain, key off","5 mA or less (EPA, US emissions models)","12-46"],["Fuel pressure","About 400 kPa","13-119"],["Coolant sensor","1.83 to 2.16 kΩ at 25 °C, 0.303 to 0.326 kΩ at 80 °C","13-113"],["CVT (drive belt) temperature sensor","Same as the coolant sensor","12-60"],["Injector resistance","10.5 to 13.5 Ω","13-115"],["Ignition coil, primary","0.7 Ω, plus or minus 0.1","13-115"],["Crank trigger resistance","900 to 1000 Ω","12-61"],["CAN bus (data network) resistance, DLC (diagnostic port) pin 6 to 14, battery disconnected","54 to 66 Ω","12-73"],["Fuel level sensor","445 Ω at one end of travel, 8 Ω at the other","13-119"],["Thermostat","Starts opening at 65 °C, fully open at 85 °C","2-8"],["Oil pressure at 90 °C","Above 75 kPa at 1300 rpm, 300 to 700 kPa at 4000 rpm","2-8"],["Tire pressure","225 kPa front and rear","2-9"],["Power steering fuse","60 A","2-10"],["Main fuse","50 A","2-10"]];
function lookup(){
  const q=$("rfQ").value.trim().toLowerCase().replace("-",""),rows=[];
  if(q.length>=2)for(const a in CODES)for(const c in CODES[a]){const[e,f]=CODES[a][c],n=a==="ALL"?"Several modules":a==="7E0"?"ECM (engine computer)":modName(a);if((c+" "+e+" "+n).toLowerCase().includes(q))rows.push([`<strong class="m">${c.slice(0,5)}-${c.slice(5)}</strong>`,esc(e),esc(n),esc(FIX[f]||"Check the part and its wiring"),CPAGE[a]?CPAGE[a]+"+":""])}
  if(q.length>=2)for(const c in EXTRA){const[a,e]=EXTRA[c],n=a==="7E0"?"ECM (engine computer)":modName(a);if((c+" "+e+" "+n).toLowerCase().includes(q))rows.push([`<strong class="m">${c.slice(0,5)}-${c.slice(5)}</strong>`,esc(e),esc(n),"","Not in the manual"])}
  $("rfT").innerHTML=q.length<2?"":rows.length?tbl(["Code (DTC)","Description","Module","Service action","Manual page"],rows.slice(0,60))+(rows.length>60?'<p class="note">Showing the first 60. Type more to narrow it down.</p>':""):"<p>No match.</p>";
}

async function readTests(){
  const out=[];let base=0;const mids=[];
  for(;base<=0xE0;base+=0x20){
    const m=(await ask("06"+hx(base),4000)).msgs.find(m=>m.data[0]===0x46&&m.data[1]===base);if(!m)break;let more=false;
    for(let i=0;i<32;i++)if(m.data[2+(i>>3)]&(128>>(i&7))){if(i===31)more=true;else mids.push(base+i+1)}
    if(!more)break;
  }
  const nm=i=>i<=0x10?"O2 (oxygen) sensor, bank "+(((i-1)>>2)+1)+" sensor "+(((i-1)&3)+1):i<=0x24&&i>=0x21?"Catalyst":i>=0x31&&i<=0x38?"EGR (exhaust recirculation) or valve timing":i>=0x39&&i<=0x3D?"Fuel vapour system":i>=0x41&&i<=0x50?"O2 (oxygen) sensor heater, bank "+(((i-0x41)>>2)+1)+" sensor "+(((i-0x41)&3)+1):i>=0x81&&i<=0x82?"Fuel system":i===0xA1?"Misfire, all cylinders":i>=0xA2&&i<=0xAD?"Misfire, cylinder "+(i-0xA1):"Monitor";
  for(const id of mids){
    const m=(await ask("06"+hx(id),4000)).msgs.find(m=>m.data[0]===0x46);if(!m)continue;
    for(let i=1;i+8<m.data.length;i+=9){const d=m.data.slice(i,i+9),sg=d[2]>=0x80,n=k=>{const v=d[k]*256+d[k+1];return sg&&v>32767?v-65536:v},v=n(3),lo=n(5),hi=n(7);out.push({name:nm(d[0])+" ("+hx(d[0])+")",test:(d[0]<=0x10&&{1:"Rich to lean threshold",2:"Lean to rich threshold",7:"Lowest voltage",8:"Highest voltage"}[d[1]])||hx(d[1]),v,lo,hi,u:d[2],pass:v>=lo&&v<=hi})}
  }
  S.rep.tests=out;
  $("t06").innerHTML=out.length?tbl(["Monitor (MID)","Test ID (TID)","Value","Min to max","Result"],out.map(x=>[esc(x.name),esc(x.test),t6(x,x.v),t6(x,x.lo)+" to "+t6(x,x.hi),x.pass?"Pass":"<strong>Fail</strong>"]))+'<p class="note">No unit: raw counts. Value equal to both limits: fixed calibration. All zeros: monitor not run since clear.</p>':'<p class="note">Mode 06 (engine self-tests) not supported.</p>';
}
async function batteryTest(){
  let on=true;stopTask=()=>{on=false};$("bBat").textContent="Stop";$("bBat").disabled=false;
  const say=s=>$("batS").textContent=s,R={},V=[];let reset=false;elm.quiet=true;
  const t0=performance.now(),now=()=>(performance.now()-t0)/1000;
  const volt=async()=>{const r=await elm.cmd("ATRV",1500);if(/ELM/.test(r)||r==="TIMEOUT")reset=true;const v=parseFloat(r);if(isNaN(v))return null;V.push([now(),v]);return v};
  const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
  try{
    say("Measuring static (resting) voltage");let a=[];while(on&&elm&&now()<4){const v=await volt();if(v!=null)a.push(v);await sleep(30)}
    if(on&&a.length){R.rest=avg(a);say("Start engine");const t1=now();let low=99,seen=0;
      while(on&&elm&&now()-t1<60){const v=await volt();if(v!=null){if(v<low)low=v;if(!seen&&(v<R.rest-0.5||v>R.rest+0.6))seen=now()}if(seen&&now()-seen>4)break}
      if(!seen)say("No engine start detected. Static (resting) voltage only.");
      else if(on){if(low<R.rest-0.5)R.crank=low;say("Idle 10 s");a=[];const t2=now();while(on&&elm&&now()-t2<10){const v=await volt();if(v!=null)a.push(v);await sleep(30)}if(a.length)R.run=avg(a);say("Complete. Engine off.")}}
  }finally{if(elm)elm.quiet=false;$("bBat").textContent="Start test"}
  if(!on)say("Stopped.");
  const rows=[];
  if(R.rest)rows.push(["Static (at rest)",R.rest,R.rest>=12.6?"Pass, spec 12.75 V":R.rest>=12?"Marginal, 12.0 to 12.6 V":"Fail, below 12.0 V, charge"]);
  if(R.crank)rows.push(["Cranking minimum (lowest while starting)",R.crank,R.crank>=9.6?"Pass":R.crank>=8?"Marginal, spec 8 to 12 V":"Fail, below 8.0 V"]);
  if(R.run)rows.push(["Charging, idle",R.run,R.run>14.9?"Fail, above 14.9 V":R.run>=13.4?"Pass":"Below 13.4 V, recheck at 5000 rpm"]);
  S.rep.battery=R;S.rep.batteryLog=V.filter((x,i)=>i%5===0);
  $("batT").innerHTML=(rows.length?tbl(["Stage","V","Result"],rows.map(r=>[r[0],r[1].toFixed(1),r[2]])):"")+(reset?'<p class="warn">Adapter reset during cranking, supply dropped below its minimum. Reconnect before continuing.</p>':"")+'<p class="note">Static and cranking limits: manual 12-46, 12-98. Charging spec: 13.2 to 14.8 V at 5000 rpm. Idle limit is a general guide.</p>';
}

function facts(r){
  const o={},R=r.results||{},c=R.codes;
  if(c){o["Engine codes"]=[...c.stored.map(x=>x.code),...c.pending.map(x=>x.code+" (pending)"),...(c.permanent||[]).map(x=>x.code+" (permanent)")].join(", ")||"None";
    for(const m of c.modules||[]){const n=m.address==="7E0"?"ECM (engine computer)":modName(m.address)||m.name;o[n+": codes"]=(String(m.text).match(/[PCBU][0-3][0-9A-F]{3}-[0-9A-F]{2} \([^)]*\)/g)||[m.text]).map(x=>x.replace(/;[^)]*\)/,")")).join(", ");for(const d of m.details||[]){o[n+": "+d.code+" history"]=d.history;o[n+": "+d.code+" snapshot"]=d.snapshot}}}
  if(R.vin&&R.vin[0])o.VIN=R.vin[0].text;if(R.cal&&R.cal[0])o["Engine calibration"]=R.cal[0].text;
  for(const m of[...(R.modules||[])])for(const i of m.items)if(/^(Part number|Supplier software version|Hardware version|Serial number)$/.test(i.name)&&!/^Refused/.test(i.value))o[(modName(m.address)||"Module "+m.address)+": "+i.name.toLowerCase().replace("supplier ","")]=i.value;
  for(const x of R.snapshot||[])if(x.val!=null||x.text)o["Reading: "+(PN[parseInt(x.pid,16)]||x.name)]=x.text||fmt(x.val,x.unit)+" "+x.unit;
  return o;
}
async function compare(files){
  const out=$("cmpT");
  try{
    const rs=[];for(const f of files){const j=JSON.parse(await f.text());if(!/^(C[F6]-)?QuadScan/.test(j.tool||""))throw 0;rs.push(j)}
    if(rs.length===1){if(!S.rep.codes&&!S.rep.modules){out.innerHTML='<p class="note">Select two reports, or scan first and select one.</p>';return}rs.push(reportData())}
    rs.sort((a,b)=>a.saved<b.saved?-1:1);
    const A=facts(rs[0]),B=facts(rs[1]),d=o=>new Date(o.saved).toLocaleString(),both=Object.keys(B).filter(k=>k in A),diff=both.filter(k=>A[k]!==B[k]),miss=[...Object.keys(A).filter(k=>!(k in B)),...Object.keys(B).filter(k=>!(k in A))].length;
    diff.sort((a,b)=>a.startsWith("Reading")-b.startsWith("Reading"));
    out.innerHTML=(diff.length?tbl(["Item",esc(d(rs[0])),esc(d(rs[1]))],diff.map(k=>[esc(k),esc(A[k]),esc(B[k])])):both.length?`<p>${both.length===1?"The one item both reports have is":"All "+both.length+" items both reports have are"} the same.</p>`:"<p>No common data. Use two full-scan reports.</p>")+(miss?`<p class="note">${miss} items present in one report only, not compared.</p>`:"");
  }catch(e){out.innerHTML='<p class="warn">Couldn\'t read that file. Pick a report saved by C6-QuadScan.</p>'}
}
function savePrint(){
  const r=reportData(),f=Object.entries(facts(r)),sec=(t,x)=>x.length?"<h2>"+t+"</h2>"+tbl(["Item","Result"],x.map(([k,v])=>[esc(k),esc(v)])):"";
  const is=q=>f.filter(([k])=>q(k));
  save("report-"+stamp()+".html",titleHtml(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>C6-QuadScan report</title><style>body{font:14px/1.45 -apple-system,sans-serif;max-width:800px;margin:24px auto;padding:0 16px;color:#111;background:#fff}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ccc;text-align:left;padding:5px 8px;vertical-align:top;overflow-wrap:anywhere}h2{font-size:17px;margin:22px 0 6px}tr{break-inside:avoid}</style><h1>C6-QuadScan diagnostic report</h1><p>${esc(new Date().toLocaleString())}. Vehicle: CFORCE ${esc($("veh").value)}. Battery ${esc(S.volt||"not read")}.${S.demo?" <strong>DEMO DATA, not a real quad.</strong>":""}</p>${sec("Trouble codes (DTC)",is(k=>/codes|history|snapshot/.test(k)&&!k.startsWith("Reading")))}${sec("Vehicle and modules",is(k=>!/codes|history|snapshot/.test(k)&&!k.startsWith("Reading")))}${sec("Readings",is(k=>k.startsWith("Reading")).map(([k,v])=>[k.slice(9),v]))}</html>`),"text/html");
}

const stamp=()=>{const d=new Date();return d.getFullYear()+"-"+hx10(d.getMonth()+1)+"-"+hx10(d.getDate())+"-"+hx10(d.getHours())+hx10(d.getMinutes())+hx10(d.getSeconds())},hx10=n=>String(n).padStart(2,"0");
let dirH=null;
function idb(v){return new Promise((ok,no)=>{const q=indexedDB.open("c6qs",1);q.onupgradeneeded=()=>q.result.createObjectStore("k");q.onerror=()=>no(q.error);q.onsuccess=()=>{const o=q.result.transaction("k",v?"readwrite":"readonly").objectStore("k"),x=v?o.put(v,"dir"):o.get("dir");x.onsuccess=()=>ok(x.result);x.onerror=()=>no(x.error)}})}
function dirUi(m){$("dirS").textContent=m||(dirH?"Saving to the folder "+dirH.name:"Saving to Downloads")}
async function pickDir(){try{dirH=await window.showDirectoryPicker({mode:"readwrite"});dirUi();await idb(dirH)}catch(e){if(e.name!=="AbortError")dirUi("Couldn't use that folder. Saving to "+(dirH?dirH.name:"Downloads")+".")}}
async function save(name,text,type){
  const full="c6-quadscan-"+(S.demo?"DEMO-":"")+name;
  if(dirH)try{
    if(await dirH.queryPermission({mode:"readwrite"})!=="granted"&&await dirH.requestPermission({mode:"readwrite"})!=="granted")throw 0;
    const sub=/^report/.test(name)?"reports":"logs",d=await dirH.getDirectoryHandle(sub,{create:true}),f=await d.getFileHandle(full,{create:true}),w=await f.createWritable();
    await w.write(text);await w.close();dirUi("Saved "+full+" in "+dirH.name+"/"+sub);return;
  }catch(e){dirUi("Write failed: "+dirH.name+", so "+full+" went to Downloads.")}
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=full;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function reportData(){
  return{tool:"C6-QuadScan @VER@",vehicle:$("veh").value,demo:!!S.demo,saved:new Date().toISOString(),adapter:S.adapter,baud:S.baud||null,battery:S.volt,protocol:S.tried&&S.pids.length?S.tried.length>1?S.tried[S.tried.length-1].proto:"auto":null,protocolInUse:PROTO[S.proto]||null,tried:S.tried,ecus:[...(S.ecus||[])],supportedPids:(S.pids||[]).map(p=>hx(p)),results:S.rep,can:S.can,shiftLog:S.shiftLog||null,throttleLog:S.thrLog||null,steeringLog:S.epsLog||null,shiftNormal:store.get("shift",null),transcript:S.log};
}
function saveReport(){return save("report-"+stamp()+".json",JSON.stringify(reportData(),null,1),"application/json")}
function saveCsv(){
  save("live-"+stamp()+".csv","time_s,name,value,unit\n"+S.samples.map(([t,p,v])=>{const q=Array.isArray(p)?p:[PN[p]||PIDS[p][0],PIDS[p][1]];return[t.toFixed(3),q[0].replace(/,/g,""),+v.toFixed(3),q[1]].join()}).join("\n"),"text/csv;charset=utf-8");
}

const SVGMODS=[["72B","FAMD","4WD / diff lock motor","7AB"],["718","PEPS","Keyless start","798"],["731","EPS","Power steering","739"],["715","BCM","Body control","795"],["714","MMI","Display","794"],["72D","GSM","Shifter","7AD"],["7D4","IMU","Tilt sensor","7DC"],["7E0","ECM","Engine computer","7E8"]];
const low=s=>/^[A-Z][a-z]/.test(s)?s[0].toLowerCase()+s.slice(1):s;
const short=a=>{const m=SVGMODS.find(m=>m[0]===a);return m?m[1]+" ("+low(m[2])+")":modName(a)||a};
const engErr=c=>c.errors.filter(e=>!e.startsWith("permanent")).map(e=>({stored:"Mode 03 (stored codes)",pending:"Mode 07 (pending codes)"})[e.split(":")[0]]||e);
const engCodes=c=>{const m=new Map();for(const[k,n]of [["stored","03"],["pending","07"],["permanent","0A"]])for(const x of c[k]||[]){const o=m.get(x.code)||{code:x.code,modes:[]};if(!o.modes.includes(n))o.modes.push(n);m.set(x.code,o)}return[...m.values()]};
const LOST={U118287:"714",U11C087:"715",U110787:"72D",U110B87:"72B",U11C487:"718"};
const vinKey=()=>{const v=S.rep.vin&&S.rep.vin[0]&&S.rep.vin[0].text;if(!v||S.demo)return null;let h=5381;for(const c of v)h=(h*33^c.charCodeAt(0))>>>0;return h.toString(36)};
function noComm(a){
  const by=[];for(const m of(S.rep.codes&&S.rep.codes.modules)||[])for(const x of m.bad||[])if(LOST[x.code.replace("-","")]===a)by.push(short(m.address));
  if(by.length)return"Lost communication code stored in "+by.join(", ")+".";
  const k=vinKey(),s=k&&store.get("seen",{})[k];return s&&s.includes(a)?"It answered on an earlier scan of this vehicle.":"";
}
function rememberSeen(){
  const k=vinKey(),l=((S.rep.codes&&S.rep.codes.modules)||[]).filter(m=>m.resp).map(m=>m.address);if(!k||!l.length)return;
  const s=store.get("seen",{});s[k]=[...new Set([...(s[k]||[]),...l])];store.set("seen",s);
}
function modState(a){
  const c=S.rep.codes;if(!c)return{t:"Not scanned",c:"q",u:1};
  if(a==="7E0"){const l=engCodes(c),st=l.filter(x=>x.modes.some(m=>m!=="07")).length,p=l.length-st;return l.length?{t:[st&&st+" stored",p&&p+" pending"].filter(Boolean).join(", "),c:"hot",st,p}:engErr(c).length?{t:"Read error",c:"q",u:1}:{t:"0",c:""}}
  const m=c.modules&&c.modules.find(m=>m.address===a);if(!m)return{t:"Not scanned",c:"q",u:1};
  if(m.resp===false){const k=noComm(a);return k?{t:"No comm",c:"hot",nc:k}:{t:"Not fitted / no comm",c:"q",nf:1}}
  if(!m.ok)return{t:"Read error",c:"q",u:1};
  const f=m.bad.filter(x=>x.status&1).length,p=m.bad.filter(x=>!(x.status&9)).length,st=m.bad.length-f-p;
  return m.bad.length?{t:[f&&f+" active",st&&st+" stored",p&&p+" pending"].filter(Boolean).join(", "),c:f?"bad":"hot",f,st,p}:{t:"0",c:""};
}
function verdict(){
  const st=SVGMODS.map(m=>({nm:short(m[0]),...modState(m[0])})),sum=k=>st.reduce((n,x)=>n+(x[k]||0),0),un=st.filter(x=>x.u),nc=st.filter(x=>x.nc),nf=st.filter(x=>x.nf),c=S.rep.codes,ee=engErr(c),nm=l=>l.map(x=>x.nm).join(", ");
  const h=`Trouble codes (DTC): ${sum("f")} active, ${sum("st")} stored, ${sum("p")} pending`+(nc.length?`, ${nc.length} module${nc.length>1?"s":""} no comm`:"");
  return[(un.length||ee.length?"Incomplete scan. ":"")+h,`${8-un.length-nc.length-nf.length}/8 modules scanned.`+(nc.length?` No comm (not responding): ${nm(nc)}.`:"")+(nf.length?` Not fitted or no comm: ${nm(nf)}.`:"")+(ee.length?` ECM (engine computer) ${ee.join(", ")} read error.`:"")+(c.modNote?" Engine running, so only the engine computer was scanned. Set KOEO (key on, engine off) and rescan.":un.length?` No data: ${un.map(x=>x.nm).join(", ")}.`:"")];
}
const cell=v=>v==null||v===""?"–":esc(v);
function drawHome(){
  const g=S.glance||{},say=S.checking,R=S.rep,id=R.ident||{};let h;
  if(!elm&&!S.connecting)h=`<div><h1>No vehicle communication</h1></div>${tbl(["Requirement","Detail"],[["DLC (diagnostic port)","16-pin, under front rack service cover"],["Interface (USB adapter)","ELM327 / STN11xx, 115200 baud"],["Vehicle state","KOEO (key on, engine off)"],["Protocol (data link)","Automatic. CAN bus (vehicle data network), 500k 11-bit on C6 Pro"]])}${"serial"in navigator?"":'<div class="warn">Web Serial (USB access) not available. Requires desktop Chrome, Edge or Opera. Desktop Firefox 151 or later and Chrome 148 or later on Android are not tested. Demo mode works.</div>'}${$("status").className==="bad"?`<div class="warn" role="alert">${esc($("status").textContent)}</div>`:""}<div class="row">${"serial"in navigator?'<button class="p" data-do="usb">Connect</button>':""}<button data-do="demo">Demo mode</button></div>`;
  else if(S.connecting)h=`<div><h1>Initializing</h1><p>${esc($("status").textContent)}</p></div>`;
  else if(!S.proto)h=`<div><h1>No response from ECM (engine computer)</h1><p>Adapter OK, supply ${esc(S.volt||"n/a")}. Check KOEO (key on, engine off), DLC (diagnostic port) plug seating and CAN bus (data network) lines (pins 6 and 14, 54 to 66 Ω with battery disconnected).</p></div><div class="row"><button class="p" data-do="scan">Retry</button><button data-do="conn">Communication (data link)</button></div>`;
  else{
    const v=say?["Scanning",say]:R.codes?verdict():["Ready","Trouble code (DTC) scan not run."],k=x=>(x&&x[0]&&x[0].text)||null;
    h=`<div><h1>${esc(v[0])}</h1><p>${esc(v[1])}</p></div><dl class="kv">${[["VIN (vehicle ID number)",k(R.vin)],["Cal ID (engine software)",k(R.cal)],["Protocol (data link)",PROTO[S.proto]],["DLC supply (battery)",S.volt&&S.volt.replace("V"," V")],["Odometer",g.odo],["Engine hours",g.hrs],["Distance to service",g.svc],["Gear",g.gear],["Drive mode",g.drive],["MIL (check engine light)",R.mil==null?null:R.mil?"On":"Off"],["Readiness (self-checks)",g.ready]].map(x=>`<div><dt>${x[0]}</dt><dd>${cell(x[1])}</dd></div>`).join("")}</dl>`;
  }
  const list=elm&&S.proto?`<div class="tw"><table class="mods"><thead><tr><th>#</th><th>Module</th><th>Address<br>(req / resp)</th><th>Part number</th><th>Hardware<br>(HW)</th><th>Software<br>(SW)</th><th>Codes<br>(DTC)</th></tr></thead><tbody>${SVGMODS.map(([a,n,d,r],i)=>{const s=modState(a),q=id[a]||{};return`<tr data-a="${a}" class="${s.c}"><td>${i+1}</td><td><button>${n}</button><small>${d}</small></td><td>${a} / ${r}</td><td>${cell(q.pn)}</td><td>${cell(q.hw)}</td><td>${cell(q.sw)}</td><td>${say&&!R.codes?"…":s.t}</td></tr>`}).join("")}</tbody></table></div>`:"";
  $("homeP").innerHTML=h+list+`<div class="foot">${elm&&S.proto?`<div class="row"><button class="p" data-do="scan" ${S.scanning?"disabled":""}>Rescan</button><button data-do="codes">Trouble codes (DTC)</button><button data-do="rep">Reports</button></div>`:'<p class="note">For CFORCE C6, C6 Pro and C6 Pro Touring. Verified on the C6 Pro Touring (CF650AZ-L), not yet on the other two. Not affiliated with CFMOTO.</p>'}</div>`;
  document.querySelectorAll("#t-home .mk").forEach(m=>{const c=elm&&S.proto?modState(m.dataset.a).c:"";m.setAttribute("class","mk "+(c==="q"?"":c))});
}
function openMod(a){if(["hot","bad"].includes(modState(a).c))tab("codes");else{S.lm=a;if(cur==="live")pickLive(a);else tab("live")}}
$("t-home").onclick=e=>{const b=e.target.closest("[data-a],[data-do]");if(!b)return;if(b.dataset.a)return elm&&S.proto&&openMod(b.dataset.a);
  const d=b.dataset.do;if(d==="usb"||d==="demo")connect(d);else if(d==="rep")tab("rep");else if(d==="codes")tab("codes");else if(d==="conn")tab("conn");else runTask(checkup)};
async function driveMode(){
  let v=null;
  try{
    for(const c of["ATCAF0","ATCSM1","ATCRA22E"])await elm.cmd(c);
    const t=setTimeout(()=>elm&&elm.stopMonitor(),1200);
    await elm.monitor(l=>{l=l.replace(/\s/g,"").toUpperCase();if(v==null&&/^22E[0-9A-F]{16}$/.test(l)){v=parseInt(l.slice(3,5),16);elm&&elm.stopMonitor()}});
    clearTimeout(t);
  }finally{if(elm){await elm.cmd("ATCAF1");await elm.cmd("ATAR");await elm.cmd("ATSP"+(S.proto||"0"))}}
  return({0x20:"2WD",0x40:"4WD",0x60:"Diff lock"})[v]||null;
}
async function checkup(){
  const say=t=>{S.checking=t;drawHome()};
  try{
    if(!S.proto){say("ECM (engine computer) search");await findEcu();if(!S.proto)return}
    const g=S.glance={};S.volt=await elm.cmd("ATRV");
    say("Vehicle information (Mode 09)");
    S.rep.vin=parseInfoText((await ask("0902",8000)).msgs,2,S.proto);S.rep.cal=parseInfoText((await ask("0904",8000)).msgs,4,S.proto);
    const m1=(await ask("0101")).msgs.find(m=>m.data[0]===0x41&&m.data[1]===1);autoVeh();if(m1){S.rep.mil=!!(m1.data[2]&128);const q=TXT[1][1](m1.data.slice(2)).match(/(\d+) of (\d+)/);g.ready=q?q[1]+"/"+q[2]+" complete":null}
    say("Trouble codes (DTC) on 8 modules");await readCodes();rememberSeen();
    if(S.proto==="6"&&!S.rep.codes.modNote){
      const I=S.rep.ident={},str=d=>d&&d.filter(c=>c).every(c=>c>31&&c<127)?String.fromCharCode(...d.filter(c=>c)).trim():null;
      for(const[a,n]of SVGMODS){const cm=S.rep.codes.modules&&S.rep.codes.modules.find(m=>m.address===a);if(cm&&!cm.resp)continue;say("Part numbers: "+short(a));const o=I[a]={};await withModule(a,async()=>{for(const[k,id]of[["pn",0xF187],["hw",0xF193],["sw",0xF195]]){const x=await readDid(id,false);o[k]=x.data?(str(x.data)||"").replace(/^(HW|SW)\./,""):null}})}
    }
    say("Status: gear, odometer, drive mode");
    if(S.proto==="6"){
      if(!(S.rep.codes.modNote)){
        await withModule("72D",async()=>{const x=await readDid(0x3103,false);if(x.data)g.gear=x.data[0]%2?"In transit":gearN(x.data[0]);const o=await readDid(0xCF03,false);if(o.data&&o.data.length===3&&o.data.some(b=>b!==255))g.odo=KNOW.CF03[1](o.data)});
        await withModule("714",async()=>{const h=await readDid(0xF207,false);if(!h.data||h.data.length!==3)return;g.hrs=KNOWX["714:F207"][1](h.data);const s=await readDid(0xF206,false);if(s.data&&s.data.length===2)g.svc=KNOWX["714:F206"][1](s.data)});
        if(!g.odo)await withModule("714",async()=>{const o=await readDid(0xF201,false);if(o.data&&o.data.length===3)g.odo=KNOWX["714:F201"][1](o.data)});
      }
      g.drive=await driveMode();
    }
  }finally{S.checking=null;S.scanning=false;drawHome()}
}
const NRC={"10":"general reject","11":"service not supported","12":"request type not supported","13":"wrong length","22":"conditions not correct","31":"not available on this module","33":"security locked","7E":"needs extended session","7F":"needs extended session"};
const nrcTxt=c=>"NRC "+c+" ("+(NRC[c]||"refused")+")";
const nrc=v=>{const m=/^not supported \((..)\)$/.exec(v||"");return m?nrcTxt(m[1]):v||"–"};
const BITS=["testFailed (failing now)","testFailedThisOperationCycle (failed since key on)","pendingDTC (failed this or last drive)","confirmedDTC (stored)","testNotCompletedSinceLastClear (not tested since last clear)","testFailedSinceLastClear (failed since last clear)","testNotCompletedThisOperationCycle (not tested since key on)","warningIndicatorRequested (warning light on)"];
const stat=n=>n&1?"Active":n&8?"Stored":n&4?"Pending":"History";
function renderCodes(){
  const c=S.rep.codes,cards=[],ee=engErr(c);
  const badge=x=>`<span class="badge ${x.c||""}">${esc(x.t)}</span>`;
  const card=(code,mod,states,desc,kv,extra,sev)=>cards.push(
    `<div class="dtc${sev?" dtc-bad":""}">`
    +`<div class="dtc-h"><span class="m dtc-code">${esc(code)}</span>${states.map(badge).join("")}<span class="dtc-mod">${esc(mod)}</span></div>`
    +`<p class="dtc-desc">${esc(desc)}</p>`
    +`<dl class="kv">${kv.filter(Boolean).map(r=>`<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join("")}</dl>`
    +(extra||"")+`</div>`);
  const SRC={"03":" (stored)","07":" (pending)","0A":" (permanent)"},BDG={"03":{t:"Stored"},"07":{t:"Pending",c:"amber"},"0A":{t:"Permanent",c:"bad"}};
  for(const x of engCodes(c)){
    const i=codeInfo(x.code,"7E0"),fz=c.freeze&&c.freeze.code===x.code;
    card(x.code,"ECM (engine computer)",x.modes.map(m=>BDG[m]),
      i?i.text:(DTC[x.code]||"Not in database"),
      [["Source",x.modes.map(m=>"Mode "+m+SRC[m]).join(", ")],
       ["Service action",esc(i&&i.fix||"\u2013")],
       ["Manual reference",i&&i.page?esc(i.page)+"+":"\u2013"]],
      fz?`<h3 class="dtc-sub">Freeze frame (engine readings when the code set)</h3>`+tbl(["Parameter","Value","Unit"],c.freeze.vals.map(v=>[esc(Object.keys(PIDS).filter(p=>PIDS[p][0]===v.name).map(p=>PN[p])[0]||v.name),esc(fmt(v.val,v.unit)),esc(v.unit)])):"",
      x.modes.includes("0A"));
  }
  for(const m of c.modules||[])for(const x of m.bad||[]){
    const i=codeInfo(x.code,m.address),d=(m.details||[]).find(d=>d.code===x.code)||{},t=stat(x.status);
    card(x.code,short(m.address),[{t,c:t==="Active"?"bad":t==="Pending"?"amber":""}],
      i?i.text:"Not in database",
      [["Module",`${esc(short(m.address))} <span class="m">${m.address} / ${(SVGMODS.find(q=>q[0]===m.address)||[])[3]||""}</span>`],
       ["Trouble code (DTC) bytes",`<span class="m">${esc((x.raw||"").replace(/../g,"$& ").trim())}</span>`],
       ["Failure type (kind of fault)",`<span class="m">${esc(x.code.slice(-2))}</span> ${esc(ftb(x.code)||"")}`],
       ["Status byte (fault state)",`<span class="m">0x${hx(x.status)} (${x.status.toString(2).padStart(8,"0")})</span><br>${BITS.filter((_,b)=>x.status>>b&1).join("<br>")||"\u2013"}`],
       ["Service action",esc(i&&i.fix||"\u2013")],
       ["Manual reference",esc(i&&i.page||"\u2013")],
       ["Fault history (19 06)",`<span class="m">${esc(nrc(d.history))}</span>`],
       ["Snapshot (19 04)",d.parts?d.parts.length+" data values":`<span class="m">${esc(nrc(d.snapshot))}</span>`]],
      d.parts?`<h3 class="dtc-sub">Snapshot record (values when it set)</h3>`+tbl(["DID (data ID)","Raw","Decimal","Decoded"],d.parts.map(p=>[`<span class="m">${p.id}</span>`,`<span class="m">${p.d}</span>`,parseInt(p.d,16),esc(meaning(m.address,p.id,p.d)||"\u2013")])):"",
      x.status&1);
  }
  const un=SVGMODS.filter(([a])=>modState(a).u).map(x=>short(x[0]));
  const nc=SVGMODS.map(([a])=>({a,...modState(a)})),gone=nc.filter(x=>x.nc),nf=nc.filter(x=>x.nf);
  $("codes").innerHTML=(gone.length?`<p class="warn"><strong>No comm (module not responding)</strong><br>${gone.map(x=>esc(short(x.a)+": "+x.nc)).join("<br>")}<br>Check its fuse, power, ground and CAN (data network) wiring.</p>`:"")+(nf.length?`<p class="note">Not fitted or no comm: ${esc(nf.map(x=>short(x.a)).join(", "))}. These have never answered on this vehicle. If it does have one, treat it as a fault.</p>`:"")+(ee.length?`<p class="warn">ECM (engine computer) ${esc(ee.join(", "))} read error. Code list may be incomplete.</p>`:"")+(un.length?`<p class="warn">No data: ${esc(un.join(", "))}. ${c.modNote?"Engine running, so only the engine computer was scanned. Set KOEO (key on, engine off) and rescan.":"Result is not a clear for these modules."}</p>`:"")
    +(cards.length?cards.join(""):un.length||ee.length?"":`<p>0 trouble codes (DTC), ${8-gone.length-nf.length}/8 modules scanned.</p>`);
  drawHome();
}

const NAMES={P:"Park",R:"Reverse",N:"Neutral",H:"High",L:"Low"},LIMIT=150;
function railX(v){const n=normal();return 9.17+Math.max(-.03,Math.min(1.03,(v-n.P[0])/(n.L[0]-n.P[0])))*81.66}
function drawRail(){
  const X=v=>railX(v)*12,n=normal();let s='<rect x="60" y="100" width="1080" height="56" rx="6" fill="var(--metal)"/><path d="M60 128H26M1140 128h34" stroke-width="14" stroke="var(--arm)"/>';
  for(let i=0;i<=40;i++)s+=`<path d="M${110+i*24.5} 156v${i%5?12:20}" stroke-width="1.3"/>`;
  for(const g of GEARS)s+=`<path fill="var(--bg)" d="M${X(n[g][0])-17} 99q17 30 34 0"/><path d="M${X(n[g][0])} 156v46" stroke-width="2"/>`;
  $("gRail").innerHTML=`<svg viewBox="0 0 1200 206" aria-hidden="true" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round">${s}</svg><svg id="gPtr" viewBox="0 0 34 118" aria-hidden="true" style="top:5%" fill="var(--mark)" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round"><path d="M17 102L2 74V2h30v72z"/></svg>`;
}
function drawShift(){
  if(!$("gPtr"))drawRail();
  const run=G.run,cg=G.gear!=null&&G.gear%2===0?GEARS[G.gear>>1]:null,R=G.res=G.res||{};
  if(run&&cg){
    const g=GEARS[G.gi],p=G.settled&&G.settled[cg];
    if(G.gi<5&&g===cg&&p){const want=G.learn?G.learn[G.gi]:normal()[g][0],off=Math.abs(p[0]-want),agree=Math.abs(p[0]-p[1])<=300;R[g]={off,agree,ok:off<=LIMIT&&agree,a:p[0],b:p[1],d:p[0]-want,want};G.gi++}
    else if(G.gi===5&&cg==="P"&&p&&!G.fin){G.fin=true;S.rep.shiftTest=R;setTimeout(()=>stopTask&&stopTask(),0)}
  }
  const i=G.gi||0,bad=[...GEARS].filter(g=>R[g]&&!R[g].ok),done=Object.keys(R).length;
  $("gCount").textContent="GSM (shifter), 72D / 7AD"+(run||done?", step "+Math.min(6,G.fin?6:i+1)+" of 6":"");
  $("gTitle").textContent=G.fin?(bad.length?"Fail: "+bad.join(", "):"Pass"):!run?(done?"Aborted":"Shift actuator (shift motor) position test"):G.gear==null?"Reading GSM (shifter)":"Select "+(i===5?"P (Park)":GEARS[i]+" ("+NAMES[GEARS[i]]+")");
  $("gHelp").textContent=G.fin?(bad.length?"Deviation (distance from stored position) or sensor correlation (A and B agreement) out of tolerance. Repeat to confirm.":"All positions and sensor correlation within tolerance."):!run?(done&&cg!=="P"?"Shifter is not in P (Park). Select P before releasing the brake.":"Checks where the shift motor stops against the stored calibration, DID (data ID) 3124, and that position sensors A and B correlate (agree)."):"Apply brake, select gear. Advances when position is stable for 0.4 s.";
  $("gLab").innerHTML=[...GEARS].map((g,k)=>`<div style="left:${railX(normal()[g][0])}%" class="${R[g]?R[g].ok?"on":"no":run&&k===i?"on":""}"><b>${g}</b>${R[g]?R[g].ok?"Pass":"Fail":run&&k===i?"Select":(G.learn?G.learn[k]:normal()[g][0])}</div>`).join("");
  const P=$("gPtr");P.style.display=G.a==null?"none":"";if(G.a!=null)P.style.left=railX(G.a)+"%";
  $("gRes").innerHTML=tbl(["Gear","Stored position","Sensor A","Sensor B","Deviation (off by)","A-B (sensor gap)","Result"],[...GEARS].map((g,k)=>{const r=R[g];return[g+" ("+NAMES[g]+")",G.learn?G.learn[k]:"–",r?r.a:"–",r?r.b:"–",r?(r.d>0?"+":"")+r.d:"–",r?r.a-r.b:"–",r?r.ok?"Pass":"<strong>Fail</strong>":"–"]}));
  $("gV").innerHTML=tbl(["DID (data ID)","Parameter","Value"],[["3103","Gear",G.gear==null?"–":esc(gearN(G.gear))],["3100","Position sensor A",G.a??"–"],["3101","Position sensor B",G.b??"–"],["3123","Selector input (shift button)",esc(G.sel==null?"–":selTxt(parseInt(G.sel,16)))],["3122","Motor voltage*",cell(G.mv)],["3102","Motor effort*",G.eff??"–"],["CF00","Module supply (battery)",cell(G.v)]].map(x=>[`<span class="m">${x[0]}</span>`,x[1],x[2]]));
  const n=normal();
  $("gT").innerHTML=G.shifts.length?tbl(["Shift","Response (wait)","Travel time","Final sensor A / B","Off reference by","Overshoot","Lowest battery"],G.shifts.map(x=>{const d=x.a==null?null:x.a-n[x.to][0];return[x.from+" to "+x.to,x.lag==null?"–":x.lag.toFixed(1)+" s",x.s.toFixed(1)+" s",x.a==null?"In transit":x.a+" / "+x.b,d==null?"":(d>0?"+":"")+d,x.over??"",x.low==null?"":x.low.toFixed(1)+" V"]})):"";
}

const gearN=g=>{const t=gearTxt(g);return NAMES[t]?t+" ("+NAMES[t]+")":t};
const LM={
"72D":[["3103","Gear",d=>gearN(d[0])],["3123","Selector input (shift button)",d=>selTxt(d[0])],["3100","Position sensor A",u16,"counts"],["3101","Position sensor B",u16,"counts"],["3102","Motor effort*",d=>d[0],"raw"],["3122","Motor voltage*",d=>u16(d)/1000,"V"]],
"731":[["CF0F","Torque sensor T1 (steering effort)*",u16,"raw"],["CF10","Torque sensor T2 (steering effort)*",u16,"raw"],["CF09","Motor angle",d=>u16(d)-32768,"°"],["CF0A","Motor speed (+ is left)",d=>u16(d)-32768,"raw"],["CF0B","Assist motor current*",d=>u16(d)/100,"A"],["CF0C","Motor drive A*",u16,"raw"],["CF0D","Motor drive B*",u16,"raw"],["CF12","Controller temperature*",d=>d[0]-40,"°C"]],
"715":[["0012","Light switch input",d=>d[0]?"On (0x"+hx(d[0])+")":"Off (0x00)"]],"714":[["F201","Odometer",d=>(d[0]*65536+u16(d.slice(1)))/10,"km"],["F206","Distance to service",u16,"km"],["F207","Engine hours",d=>(d[0]*65536+u16(d.slice(1)))/60,"h",v=>v.toFixed(1)]]};
const COMMON=[["CF00","Module supply (battery)",d=>d[0]===255?null:d[0]/10,"V"],["CF01","Vehicle speed*",d=>u16(d)===65535?null:u16(d),"raw"],["CF02","Engine speed*",d=>u16(d)===65535?null:u16(d)/4,"rpm"],["CF03","Odometer",d=>d.every(b=>b===255)?null:(d[0]*65536+u16(d.slice(1)))/10,"km"]];
function stream(box,rows,key){
  if(box.dataset.k!==key||!box.children.length){box.dataset.k=key;box.innerHTML=`<div class="tw"><table class="ds"><thead><tr><th>${key.startsWith("P")?"PID (data ID)":"DID (data ID)"}</th><th>Parameter</th><th>Value</th><th>Unit</th><th>Min</th><th>Max</th><th>60 s</th></tr></thead><tbody>${rows.map(r=>`<tr><td class="m">${r.id}</td><td>${esc(r.n)}</td><td class="v"></td><td>${esc(r.u||"")}</td><td></td><td></td><td>${r.h?'<canvas aria-hidden="true"></canvas>':""}</td></tr>`).join("")}</tbody></table></div>`}
  box.querySelectorAll("tbody tr").forEach((tr,i)=>{const r=rows[i],c=tr.children;if(!r.h){c[2].textContent=r.t??"n/a";return}
    if(!r.h.length){c[2].textContent="n/a";return}let lo=Infinity,hi=-Infinity;for(const x of r.h){lo=Math.min(lo,x[1]);hi=Math.max(hi,x[1])}
    const f=r.f||(v=>r.u==="V"||r.u==="km"||r.u==="A"?v.toFixed(1):String(Math.round(v)));c[2].textContent=f(r.h[r.h.length-1][1]);c[4].textContent=f(lo);c[5].textContent=f(hi);curve(tr.querySelector("canvas"),r.h,60)});
}
function drawTiles(ps){stream($("tiles"),ps.map(p=>({id:hx(p),n:PN[p]||PIDS[p][0],u:PIDS[p][1],h:S.live[p]||[],f:v=>fmt(v,PIDS[p][1])})),"P"+ps.join())}
const pc=d=>v=>v.toFixed(d);
LM["7E0"]=[["0104","Engine speed (RPM)",d=>u16(d)/4,"rpm"],["0105","Engine run time",d=>u16(d)/10,"s"],["016E","Idle speed target*",d=>d[0]*10,"rpm"],["0149","Battery voltage at ECM*",d=>u16(d)*.0235,"V"],
["012F","Engine coolant temperature (ECT)",d=>d[0]*.75-48,"°C",pc(1)],["017C","Coolant temperature at engine start*",d=>d[0]*.75-48,"°C",pc(1)],["0147","Intake air temperature (IAT)",d=>d[0]*.75-48,"°C",pc(1)],["010E","Ambient (outside) temperature",d=>d[0]*.75-48,"°C",pc(1)],["012B","Temperature, source unknown*",d=>d[0]*.75-48,"°C",pc(1)],
["0145","Intake manifold pressure (MAP)",d=>u16(d)/256,"kPa",pc(1)],["0109","Barometric (outside air) pressure",d=>u16(d)/256,"kPa",pc(1)],["011E","Calculated engine load",d=>d[0]/2.55,"%"],["0125","Air charge*",d=>d[0]*.75,"%",pc(1)],
["0110","Throttle lever position (APP)",d=>u16(d)/655.35,"%"],["0162","Lever sensor 1 (APP1)",d=>u16(d)*5/1023,"V",pc(2)],["0163","Lever sensor 2 (APP2)",d=>u16(d)*5/1023,"V",pc(2)],["012C","Commanded throttle plate",d=>d[0]/2.55,"%"],["015B","Plate sensor 1 (TPS1)",d=>u16(d)*5/4095,"V",pc(2)],["015C","Plate sensor 2 (TPS2)",d=>u16(d)*5/4095,"V",pc(2)],
["0136","Ignition timing advance*",d=>d[0]*.75,"°",pc(1)],["0157","Short term fuel trim (STFT)",d=>u16(d)/327.68-100,"%",pc(1)],["0158","Long term fuel trim (LTFT)*",d=>u16(d)/327.68-100,"%",pc(1)]];
const L1=new Set(["016E","012F","017C","0147","010E","012B","011E","0125","012C","0136"]);
for(const[k,n,f,u,g]of LM["7E0"])if(!KNOWX["7E0:"+k]){KNOWX["7E0:"+k]=[n,d=>(g||pc(u==="V"?1:0))(f(d))+" "+u];LEN[k]=L1.has(k)?1:2}
KNOWX["714:F206"]=["Distance to service",d=>u16(d)+" km"];LEN.F206=2;KNOWX["714:F207"]=["Engine hours",d=>((d[0]*65536+u16(d.slice(1)))/60).toFixed(1)+" h"];LEN.F207=3;
KNOWX["72D:3106"]=["Shift motor travel end stops*",d=>u16(d)+", "+u16(d.slice(2))];
const defs=a=>a==="7E0"?LM[a]:[...(LM[a]||[]),...COMMON.filter(c=>!(LM[a]||[]).some(x=>x[1]===c[1]))];
function curve(c,h,span,lo,hi,grid){
  const r=devicePixelRatio,W=c.width=c.clientWidth*r,H=c.height=c.clientHeight*r,g=c.getContext("2d"),css=getComputedStyle(document.documentElement),end=h.length?h[h.length-1][0]:0,L=grid?92*r:0,pad=(grid?14:4)*r,B=grid?26*r:0;
  if(lo==null){lo=Infinity;hi=-Infinity;for(const x of h){lo=Math.min(lo,x[1]);hi=Math.max(hi,x[1])}}
  const y=v=>hi===lo?H/2:H-B-pad-(v-lo)/(hi-lo)*(H-B-2*pad),x=t=>L+(W-L)*(1-(end-t)/span);
  if(grid){g.font=13*r+"px system-ui, sans-serif";g.fillStyle=css.getPropertyValue("--dim");g.strokeStyle=css.getPropertyValue("--line");g.lineWidth=r;g.textBaseline="middle";
    for(const[n,v]of grid){g.textAlign="right";g.fillText(n,L-12*r,y(v));g.beginPath();g.moveTo(L,y(v));g.lineTo(W,y(v));g.stroke()}
    for(let s=0;s<span;s+=5){g.textAlign=s?"center":"right";g.fillText(s?"-"+s+" s":"Now",W-(W-L)*s/span,H-9*r)}}
  g.strokeStyle=css.getPropertyValue("--acc");g.lineWidth=(grid?3:2)*r;g.lineJoin="round";g.beginPath();h.forEach(([t,v],i)=>i?g.lineTo(x(t),y(v)):g.moveTo(x(t),y(v)));g.stroke();
}
async function modLive(a){
  let on=true;stopTask=()=>{on=false};$("bLive").textContent="Pause";S.lvOn=true;S.samples=[];
  const D=defs(a),H={},T={},none={},t0=performance.now();let n=0,miss=0;
  $("big").style.display=a==="72D"?"":"none";$("mTiles").innerHTML="";
  const draw=()=>{
    const ks=D.filter(d=>H[d[0]]||T[d[0]]!=null);
    stream($("mTiles"),ks.map(d=>({id:d[0],n:d[1],u:d[3],f:d[4],h:H[d[0]],t:T[d[0]]})),a+ks.map(d=>d[0]+(H[d[0]]?1:0)).join());
    if(a==="72D"&&H["3100"]){const N=normal();curve($("big"),H["3100"].filter(x=>x[0]>H["3100"][H["3100"].length-1][0]-30),30,N.P[0],N.L[0],[...GEARS].map(g=>[g+" "+NAMES[g],N[g][0]]))}
    $("rate").textContent=(n/((performance.now()-t0)/1000)).toFixed(0)+" samples/s";$("bCsv").disabled=!S.samples.length;
  };
  try{await withModule(a,async()=>{
    elm.quiet=true;
    while(on&&elm){
      let got=0;
      for(const d of D){if(!on||!elm)break;if(none[d[0]]>2)continue;
        const x=await readDid(parseInt(d[0],16),true);if(!x.data){none[d[0]]=(none[d[0]]||0)+1;continue}
        none[d[0]]=0;got++;n++;const v=d[2](x.data),t=(performance.now()-t0)/1000;if(v==null)continue;
        if(typeof v==="string"){T[d[0]]=v;continue}
        const h=H[d[0]]=H[d[0]]||[];h.push([t,v]);while(h[0][0]<t-60)h.shift();S.samples.push([t,[d[1],d[3]||""],v]);if(S.samples.length>400000)S.samples.splice(0,1000)}
      if(!on||!elm)break;
      if(!got&&++miss>3){$("rate").textContent="";$("mNote").textContent="No response. Check KOEO (key on, engine off).";on=false;break}
      if(got){miss=0;draw()}await sleep(0);
    }
  })}finally{S.lvOn=false;$("bLive").textContent="Start"}
}
function pickLive(a,go=true){
  S.lm=a;$("lvSide").innerHTML=SVGMODS.map(([k,n,d],i)=>`<button data-a="${k}" ${k===a?'aria-current="true"':""}><i>${i+1}</i><span>${n}<small>${d}</small></span></button>`).join("")+`<button data-a="CAN" ${a==="CAN"?'aria-current="true"':""}><i></i><span>CAN Bus<small>Fuel, lights, drive mode</small></span></button>`;
  const eng=a==="7E0"&&!S.ecm;$("ecmM").hidden=a!=="7E0";$("ecmM").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(!!+b.dataset.m===!!S.ecm)));$("lvT").textContent=a==="CAN"?"CAN bus (vehicle data network)":short(a);$("engL").style.display=eng?"":"none";$("modL").style.display=eng?"none":"";$("mTiles").innerHTML="";$("big").style.display="none";$("rate").textContent="";
  $("mNote").textContent=!elm?"Not connected.":LM[a]||eng?"":a==="CAN"?"Values the modules send each other. Read by listening only.":"No values specific to this module decoded yet. Shared DIDs (data IDs) only.";
  if(go&&elm&&S.proto&&(eng||S.proto==="6")&&!S.scanning&&(!task||S.lvOn))startLive();
}
const startLive=()=>runTask(S.lm==="CAN"?canLive:S.lm==="7E0"&&!S.ecm?liveLoop:()=>modLive(S.lm),true);
// Listen on the CAN bus and pass every complete message to hook(id, bytes). Sends nothing to the vehicle.
async function canListen(hook){
  let on=true,last=0,redo=false;stopTask=()=>{on=false;elm&&elm.stopMonitor()};
  const C=S.can={messages:0,gaps:0,restarts:0};
  const line=l=>{
    l=l.replace(/\s/g,"").toUpperCase();if(l==="BUFFERFULL"){C.gaps++;return}
    if(!/^[0-9A-F]{19}$/.test(l))return;last=performance.now();C.messages++;hook(l.slice(0,3),unhex(l.slice(3)));
  };
  // The adapter can go quiet, for example when the winch runs. Restart it after 1.5 s of silence.
  const watch=setInterval(()=>{if(on&&elm&&elm.mon&&!elm.mon.ending&&last&&performance.now()-last>1500){C.restarts++;redo=true;last=performance.now()+3000;elm.stopMonitor()}},300);
  const prep=async()=>{for(const c of["ATE0","ATL0","ATH1","ATS0","ATCAF0","ATCSM1","ATSP6"])await elm.cmd(c,1500)};
  try{
    await prep();
    while(on&&elm){const g=C.gaps;await elm.monitor(line);if(!on||!elm)break;if(redo){redo=false;await prep()}if(C.gaps===g)await sleep(100)}
  }finally{clearInterval(watch);if(elm){await elm.cmd("ATCAF1");await elm.cmd("ATAR");await elm.cmd("ATSP"+(S.proto||"0"))}}
}
async function canLive(){
  const now={},t0=performance.now();$("bLive").textContent="Pause";S.lvOn=true;S.samples=[];
  const draw=()=>{const r=DEC.filter(x=>now[x[1]]);if(r.length)$("mTiles").innerHTML=tbl(["Signal","Value","Confidence"],r.map(x=>[esc(x[0]),"<strong>"+esc(x[2](now[x[1]]))+"</strong>",x[3]]));else if(performance.now()-t0>4000)$("mNote").textContent="No CAN traffic. Check KOEO (key on, engine off).";$("rate").textContent=(S.can.messages/((performance.now()-t0)/1000)).toFixed(0)+" messages/s"};
  const run=canListen((id,d)=>{now[id]=d}),tick=setInterval(draw,300);
  try{await run}finally{clearInterval(tick);draw();S.lvOn=false;$("bLive").textContent="Start"}
}
async function inputTest(){
  const seen=INP.map(()=>({})),now=INP.map(()=>null);
  const res=i=>INP[i][3].every(s=>seen[i][s])?"Pass":Object.keys(seen[i]).length?"Incomplete":"No data";
  const draw=()=>{$("inT").innerHTML=tbl(["Input","Now","States seen","Result"],INP.map((x,i)=>[esc(x[0]),esc(now[i]||"n/a"),x[3].map(s=>`<span class="st${seen[i][s]?" on":""}">${seen[i][s]?"✓ ":""}${esc(s)}</span>`).join(""),res(i)==="Pass"?"<strong>Pass</strong>":res(i)]))};
  const run=canListen((id,d)=>INP.forEach((x,i)=>{if(x[1]===id){const v=x[2](d);if(v!=null){now[i]=v;seen[i][v]=1}}}));
  $("inGo").textContent="Stop";$("inGo").disabled=false;$("inS").textContent="Operate each control through all of its positions.";draw();const tick=setInterval(draw,200);
  try{await run}finally{clearInterval(tick);$("inGo").textContent="Start test";draw();const p=INP.filter((x,i)=>res(i)==="Pass").length;S.rep.inputs=INP.map((x,i)=>({name:x[0],seen:Object.keys(seen[i]),result:res(i)}));$("inS").textContent=p+" of "+INP.length+" inputs passed. Incomplete means a position was not seen: not operated, not fitted or faulty."}
}
$("ecmM").onclick=e=>{const m=e.target.dataset.m;if(m){S.ecm=m==="1";pickLive("7E0")}};
const INP=[["Brake (hand or foot)","111",d=>d[6]&1?"Applied":"Released",["Released","Applied"]],["Throttle lever","082",d=>d[0]<5?"Released":d[0]>240?"Full":"Part",["Released","Full"]],["Gear","129",d=>GEARC[d[0]&15],["P","R","N","H","L"]],["Drive switch","202",d=>({16:"2WD",32:"4WD",48:"Lock"}[d[3]]),["2WD","4WD","Lock"]],["Axles engaged","22E",d=>({32:"2WD",64:"4WD",96:"Lock"}[d[0]]),["2WD","4WD","Lock"]],["MODE button (ride mode)","151",d=>d[2]&16?"Comfort":"Trail",["Trail","Comfort"]],["Override button","111",d=>d[2]&4?"Pressed":"Released",["Released","Pressed"]],["Headlights","130",d=>LAMP[d[3]&0x13],["Off","Marker","Low beam","High beam"]],["Turn signals","130",d=>d[2]&1?null:TURN[d[3]&12],["Off","Left","Right"]],["Hazard lights","130",d=>d[2]&1?"On":"Off",["Off","On"]],["Horn","130",d=>d[2]&128?"On":"Off",["Off","On"]]];

$("inGo").onclick=()=>{if($("inGo").textContent==="Stop"){if(stopTask)stopTask()}else runTask(inputTest,true)};
$("lvSide").onclick=e=>{const b=e.target.closest("[data-a]");if(b)pickLive(b.dataset.a)};

function uiX(){drawHome();vehNote();if(cur==="live"&&!elm)$("mNote").textContent="Not connected."}
const setTheme=t=>{document.documentElement.dataset.theme=t;$("bTheme").textContent=t==="light"?"Dark":"Light";store.set("theme",t)};
$("bTheme").onclick=()=>setTheme(document.documentElement.dataset.theme==="light"?"dark":"light");

const VEH={1:"C6 Pro Touring",2:"C6 Pro",6:"C6"};
function autoVeh(){
  const v=((S.rep.vin&&S.rep.vin[0]&&S.rep.vin[0].text)||"").replace(/[^A-Z0-9]/g,""),m=/^LCEFDVZ([126])/.exec(v),k=vinKey(),own=k&&store.get("vehBy",{})[k];
  S.det=m?VEH[m[1]]:null;if(own||S.det)setVeh(own||S.det);vehNote();
}
function vehNote(){
  const on=elm&&S.rep.vin&&!S.demo;$("vehN").textContent=!on?"":!S.det?"VIN (vehicle ID number) not recognised. Select the vehicle.":$("veh").value===S.det?"Detected from VIN (vehicle ID number)":"Set by hand. VIN (vehicle ID number) says "+S.det+".";
}
const SECRET=/^(VIN|Serial number)$/;
function redact(r){
  r=JSON.parse(JSON.stringify(r));const bad=new Set(),R=r.results||{};
  for(const v of R.vin||[]){if(v.text.length>7)bad.add(v.text);v.text=v.text.slice(0,8)+"*********"}
  for(const m of[...(R.modules||[])])for(const i of m.items||[])if(SECRET.test(i.name)&&!/^Refused|^Blank/.test(i.value)){if(i.value.length>7)bad.add(i.value);i.value="removed"}
  for(const a in r.moduleData||{}){const F=r.moduleData[a].found||{};for(const k of["F190","F18C","F18D","0606"])if(F[k]){const t=F[k].d&&unhex(F[k].d);if(t&&t.length>7&&t.every(c=>c>31&&c<127))bad.add(String.fromCharCode(...t));delete F[k]}}
  delete r.transcript;
  r.shared="VIN shortened to the model characters. Serial numbers, adapter log and CAN data removed.";
  let s=JSON.stringify(r,null,1);const cut=x=>{s=s.split(x).join("*".repeat(Math.min(8,x.length)))};
  for(const b of bad){cut(b);cut(hex([...b].map(c=>c.charCodeAt(0))));if(b.length===17)for(const n of[8,6]){cut(b.slice(-n));cut(hex([...b.slice(-n)].map(c=>c.charCodeAt(0))))}}
  return s;
}
$("bShare").onclick=()=>save("report-share-"+stamp()+".json",redact(reportData()),"application/json");
const setVeh=v=>{const s=$("veh");s.value=v;if(!s.value)s.value="C6 Pro Touring";const long=s.value==="C6 Pro Touring";$("picL").hidden=!long;$("picS").hidden=long;store.set("vehicle",s.value)};
$("veh").onchange=e=>{setVeh(e.target.value);const k=elm&&vinKey();if(k){const o=store.get("vehBy",{});if($("veh").value===S.det)delete o[k];else o[k]=$("veh").value;store.set("vehBy",o)}vehNote()};
/* Web app: only when served over https (or localhost). The downloaded file skips all of this. */
if(/^http/.test(location.protocol)&&"serviceWorker"in navigator){
  for(const[r,u]of[["manifest","manifest.webmanifest"],["icon","icon-192.png"],["apple-touch-icon","icon-192.png"]]){const l=document.createElement("link");l.rel=r;l.href=u;document.head.append(l)}
  navigator.serviceWorker.register("sw.js").catch(()=>{});
  let inst=null;
  addEventListener("beforeinstallprompt",e=>{e.preventDefault();inst=e;$("bInst").hidden=false});
  addEventListener("appinstalled",()=>{inst=null;$("bInst").hidden=true});
  $("bInst").onclick=async()=>{if(!inst)return;const e=inst;inst=null;$("bInst").hidden=true;await e.prompt()};
}

$("bUsb").onclick=()=>connect("usb");$("bDemo").onclick=()=>connect("demo");$("bOff").onclick=disconnect;
$("bReport").onclick=saveReport;$("bCsv").onclick=saveCsv;
$("bFull").onclick=()=>runTask(async()=>{await fullScan();if(elm&&S.proto){await saveReport();prog("Full scan saved.")}});$("bCodes").onclick=()=>runTask(readCodes);$("bMod").onclick=()=>runTask(probe);
$("unlock").onchange=ui;

$("gGo").onclick=()=>$("gGo").textContent==="Stop"?stopTask&&stopTask():runTask(shiftView,true);
$("gBase").onclick=()=>{store.set("shift",{...G.settled});drawShift();$("gS").textContent="Saved. Future shifts are compared with these positions."};
drawShift();

$("clrW").innerHTML=allMods().map(([a,n])=>`<option value="${a}">${esc(n)}</option>`).join("")+'<option value="all">All modules</option>';
$("thGo").onclick=()=>$("thGo").textContent==="Stop"?stopTask&&stopTask():runTask(throttleTest,true);
$("epGo").onclick=()=>$("epGo").textContent==="Stop"?stopTask&&stopTask():runTask(steerView,true);

$("b06").onclick=()=>runTask(readTests);
$("bBat").onclick=()=>$("bBat").textContent==="Stop"?stopTask&&stopTask():runTask(batteryTest);
$("rfQ").oninput=lookup;$("rfS").innerHTML=tbl(["Parameter","Specification","Manual page"],SPECS.map(x=>x.map(esc)));
$("bPrint").onclick=savePrint;
if(window.showDirectoryPicker){$("bDir").onclick=pickDir;idb().then(h=>{if(h){dirH=h;dirUi()}}).catch(()=>{})}else $("bDir").disabled=true;
for(const[b,f]of[["bCmp","cmpF"]])$(b).onclick=()=>$(f).click();
$("cmpF").onchange=e=>{const f=[...e.target.files].slice(0,2);e.target.value="";if(f.length)compare(f)};

$("bClear").onclick=()=>{if(confirm("Clear trouble codes (DTC): "+$("clrW").selectedOptions[0].textContent+". Erases codes and the values saved with them (freeze frame, snapshots). Cannot be undone."))runTask(clearCodes)};
$("bLive").onclick=()=>{if(S.lvOn)stopTask&&stopTask();else startLive()};

if(!("serial"in navigator)){$("unsup").style.display="block";$("bUsb").style.display="none"}
setTheme(store.get("theme","dark"));setVeh(store.get("vehicle","C6 Pro Touring"));tab("home");ui();
/* Title Case for every label on screen: headings, buttons, tabs, table text. Paragraphs and full sentences are left alone. */
const MINOR=new Set("a an and as at but by for from in nor of on or per the to via vs with".split(" ")),UNITS=new Set("rpm km km/h kPa kΩ mΩ mV mA kW kHz mph psi mm cm m ml kg g lb s h k counts raw samples/s messages/s baud min ms n/a".split(" "));
const TCM=new Map();
function titleCase(s,cell){
  const key=(cell?"c":"h")+s;let r=TCM.get(key);if(r!=null)return r;
  const body=s.replace(/^\s*\d+\.\s/,"");
  if(/[.!?\u2026](\s|$)/.test(body)||(cell&&(s.length>110||/^\s*(Check|Replace|Repeat|Turn the|Turn off|Get|Don't)\s/.test(s))))r=s;
  else{
    const w=s.split(/(\s+)/),real=w.map((x,i)=>/[A-Za-z0-9]/.test(x)?i:-1).filter(i=>i>=0),first=real[0],last=real[real.length-1];
    r=w.map((x,i)=>{
      const core=x.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g,"");
      if(!core||/[Ωµ°%]/.test(x)||UNITS.has(core)||/\w\.\w|\d/.test(core))return x;
      if(i!==first&&i!==last&&MINOR.has(core)&&x===core&&!/[\/:]$/.test(w[i-2]||""))return x;
      return x.replace(/(^|[\/(\-"“])([a-z])(?=[a-z']*(?![A-Za-z']))/g,(m,a,b)=>a+b.toUpperCase());
    }).join("");
  }
  if(TCM.size>5000)TCM.clear();TCM.set(key,r);return r;
}
const TCSKIP="p:not(.dtc-desc),pre,code,script,style,textarea,.m,.note,.warn";
function titleNode(n){
  const e=n.parentElement;if(!e||!/[a-z]/.test(n.nodeValue))return;
  if(!e.closest("strong,label")&&e.closest(TCSKIP))return;
  const t=titleCase(n.nodeValue,!!e.closest("td,dd,.dtc-desc"));if(t!==n.nodeValue)n.nodeValue=t;
}
function titleTree(root){
  if(root.nodeType===3)return titleNode(root);if(root.nodeType!==1)return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())titleNode(w.currentNode);
}
function titleHtml(h){const d=new DOMParser().parseFromString(h,"text/html"),w=d.createTreeWalker(d.body,NodeFilter.SHOW_TEXT);while(w.nextNode())titleNode(w.currentNode);return"<!DOCTYPE html>\n"+d.documentElement.outerHTML}
new MutationObserver(L=>{for(const m of L)if(m.type==="characterData")titleNode(m.target);else for(const n of m.addedNodes)titleTree(n)}).observe(document.body,{subtree:true,childList:true,characterData:true});
titleTree(document.body);
