// 2027 base employee limits. Planning model assumes eligibility and no catch-up.
export const priorities=[
 ['reserve',null,'Emergency fund'],
 ['match','401(k)','401(k) up to employer match'],
 ['roth','Roth IRA','Roth IRA'],
 ['rest','401(k)','Remaining 401(k) room'],
 ['hsa','HSA','HSA (self-only)'],
 ['brokerage','Taxable','Taxable brokerage']
];
export function orderedPriorities(order){
 if(!Array.isArray(order))return priorities;
 const ids=new Set([...(order.includes('reserve')?[]:['reserve']),...order,...priorities.map(([id])=>id)]);
 return [...ids].map(id=>priorities.find(([key])=>key===id)).filter(Boolean);
}

export function movePriority(order,id,target){
 const ids=orderedPriorities(order).map(([key])=>key);
 const from=ids.indexOf(id);
 if(from<0||target<0||target>=ids.length)return ids;
 ids.splice(from,1);
 ids.splice(target,0,id);
 return ids;
}

export function allocateAuto(accounts,amount,gross,disabled=[],index=1,order,reserveGap=0) {
 const deposits=accounts.map(()=>0);
 const limits={'401(k)':25500*index,'Roth IRA':7500*index,HSA:4500*index,Taxable:Infinity};
 let remaining=amount,reserveDeposit=0;
 for(const [step,name] of orderedPriorities(order)){
   if(step==='reserve'){
     if(!disabled.includes(step)){
       reserveDeposit=Math.min(remaining,Math.max(0,reserveGap));
       remaining-=reserveDeposit;
     }
     continue;
   }
   const i=accounts.findIndex(a=>a.name===name);
   if(i<0||disabled.includes(step)||accounts[i].disabled)continue;
   const cap=step==='match'?Math.min(limits[name],gross*accounts[i].match/100):limits[name];
   const payment=Math.min(remaining,Math.max(0,cap-deposits[i]));
   remaining-=payment;
   deposits[i]+=payment;
 }
 return {deposits,remaining,reserveDeposit};
}
