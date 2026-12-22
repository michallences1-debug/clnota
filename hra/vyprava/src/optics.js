// An ideal single beam. Normalise a smooth penumbra over solid angle in
// cos(theta) so changing the beam spread does not create optical power.
export const nominalLumens=11500,nominalWattage=108,penumbra=.32;
export const lightOutput=watts=>nominalLumens*Math.min(1,Math.max(0,watts/nominalWattage));
const optics=new Map();
export function lens(degrees=36){
 const width=Number.isFinite(degrees)?Math.min(90,Math.max(16,Math.round(degrees))):36;
 if(optics.has(width))return optics.get(width);
 const half=width*Math.PI/360;
 const outer=Math.cos(half),inner=Math.cos(half*(1-penumbra));
 const solid=Math.PI*(2-outer-inner);
 const geometry=Object.freeze({width,half,outer,inner,solid,spread:Math.tan(half)/Math.tan(Math.PI/10)});
 optics.set(width,geometry);
 return geometry;
}
export function candela(lumens,angle){return Math.max(0,lumens)/lens(angle).solid}
export const nominalCandela=candela(nominalLumens,36);
export function illuminance(lumens,angle,metres,offAxis=0){
 if(!Number.isFinite(metres)||metres<=0)return null;
 const {inner,outer,solid}=lens(angle);
 const t=Math.max(0,Math.min(1,(Math.cos(offAxis*Math.PI/180)-outer)/(inner-outer)));
 return Math.max(0,lumens)*t*t*(3-2*t)/(solid*metres*metres);
}
