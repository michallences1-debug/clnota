import rails from '../assets/sala/rail.json' with {type:'json'};

// Local +X follows the tracks towards Trnovec, local +Z faces the trains.
// The obstacle and both levels of detail share the same rigid transform.
export const stationYaw=-Math.atan2(.36117832,.93249677);
const c=Math.cos(stationYaw),s=Math.sin(stationYaw),[X,Z]=rails.station;
export const busSize={
  length:12.097,width:2.55,height:3.46,road:.027,
  frontOverhang:2.605,wheelbase:6.2,access:.344,door:.8
};
export const busStands=[-60.53,-33.49],standLength=12.17;
function stand(bay,index,curb,direction){
  // Right doors leave 15 cm to the kerb. These are parked vehicles, off
  // the OSM stop_position centre lines that through traffic would follow.
  const x=busStands[index]+standLength*.5;
  return {bay,x,z:curb-direction*(busSize.width*.5+.15),direction,curb};
}
export const buses=[stand(2,1,-23.91,1),stand(8,0,-51.76,-1)];

// The player checks a disc at the centre, nose and tail. The camera asks
// for a point. Mirrors overhang the kerb above head height and do not block.
export function busObstacle(x,z,radius=0){
  const u=x-X,v=z-Z;
  if(Math.abs(u)>80+radius||Math.abs(v)>80+radius)return 0;
  const a=c*u-s*v,b=s*u+c*v;
  for(const bus of buses){
    const dx=Math.max(0,Math.abs(a-bus.x)-busSize.length*.5);
    const dz=Math.max(0,Math.abs(b-bus.z)-busSize.width*.5);
    if(dx*dx+dz*dz<=radius*radius)return busSize.road+busSize.height;
  }
  return 0;
}

// These eight stops already sit under the station's three full-length
// canopies. Generic roadside shelters would project into the bus stands.
export function isTerminalStop(x,z){
  const u=x-X,v=z-Z,a=c*u-s*v,b=s*u+c*v;
  return a>=-62&&a<=-20&&b>=-57.3&&b<=-20.3;
}
