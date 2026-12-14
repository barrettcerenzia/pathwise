export function axis(peak){
 const raw=Math.max(1,peak)/4, unit=10**Math.floor(Math.log10(raw));
 const step=[1,2,2.5,5,10].find(n=>n*unit>=raw)*unit;
 return Array.from({length:Math.ceil(Math.max(1,peak)/step)+1},(_,i)=>i*step);
}
export const tick=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumSignificantDigits:4});
export function parseDraft(text,min,max,whole=false){
 const clean=text.trim().replace(/^\$/,'');
 if(!/^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)$/.test(clean))return null;
 const n=Number(clean.replaceAll(',',''));
 return Math.min(max,Math.max(min,whole?Math.round(n):n));
}
// IRS 2027 single schedule, IRS Topic 751, SSA 2027 wage base.
// Hold thresholds constant in real dollars except Additional Medicare.
export function estimateTax(gross,index=1){
 const taxable=Math.max(0,gross-16600*index);
 let federal=0,lower=0;
 for(const [limit,rate] of [[12800,.10],[52025,.12],[109125,.22],[208325,.24],[264550,.32],[661375,.35],[Infinity,.37]]){
  federal+=Math.max(0,Math.min(taxable,limit*index)-lower)*rate;
  lower=limit*index;
 }
 return federal+Math.min(gross,192300*index)*.062+gross*.0145+Math.max(0,gross-200000)*.009;
}
