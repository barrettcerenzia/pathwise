// 2027 base employee limits. Planning model assumes eligibility and no catch-up.
export const priorities=[
 ['match','401(k)','401(k) up to employer match'],
 ['roth','Roth IRA','Roth IRA'],
 ['rest','401(k)','Remaining 401(k) room'],
 ['hsa','HSA','HSA (self-only)'],
 ['brokerage','Taxable','Taxable brokerage']
];
export function allocateAuto(accounts,amount,gross,disabled=[],index=1) {
 const deposits=accounts.map(()=>0);
 const limits={'401(k)':25500*index,'Roth IRA':7500*index,HSA:4500*index,Taxable:Infinity};
 let remaining=amount;
 for(const [step,name] of priorities){
   const i=accounts.findIndex(a=>a.name===name);
   if(i<0||disabled.includes(step)||accounts[i].disabled)continue;
   const cap=step==='match'?Math.min(limits[name],gross*accounts[i].match/100):limits[name];
   const payment=Math.min(remaining,Math.max(0,cap-deposits[i]));
   remaining-=payment;
   deposits[i]+=payment;
 }
 return {deposits,remaining};
}
