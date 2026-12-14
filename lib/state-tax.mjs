// Single filers, Jan 2026 snapshot: https://taxfoundation.org/data/all/state/state-income-tax-rates-2026/
// Simplified deductions include fixed personal exemptions, not credits or phaseouts.
// Each bracket is [lower bound in dollars, marginal percentage]. Wages only.
export const states = {
  "Alabama": {"deduction":4500,"brackets":[[0,2],[500,4],[3000,5]]},
  "Alaska": {"deduction":0,"brackets":[]},
  "Arizona": {"deduction":8350,"brackets":[[0,2.5]]},
  "Arkansas": {"deduction":2470,"brackets":[[0,2],[4600,3.9]]},
  "California": {"deduction":5540,"brackets":[[0,1],[11079,2],[26264,4],[41452,6],[57542,8],[72724,9.3],[371479,10.3],[445771,11.3],[742953,12.3],[1000000,13.3]]},
  "Colorado": {"deduction":16100,"brackets":[[0,4.4]]},
  "Connecticut": {"deduction":15000,"brackets":[[0,2],[10000,4.5],[50000,5.5],[100000,6],[200000,6.5],[250000,6.9],[500000,6.99]]},
  "Delaware": {"deduction":3250,"brackets":[[2000,2.2],[5000,3.9],[10000,4.8],[20000,5.2],[25000,5.55],[60000,6.6]]},
  "Florida": {"deduction":0,"brackets":[]},
  "Georgia": {"deduction":12000,"brackets":[[0,5.19]]},
  "Hawaii": {"deduction":5544,"brackets":[[0,1.4],[9600,3.2],[14400,5.5],[19200,6.4],[24000,6.8],[36000,7.2],[48000,7.6],[125000,7.9],[175000,8.25],[225000,9],[275000,10],[325000,11]]},
  "Idaho": {"deduction":16100,"brackets":[[4811,5.3]]},
  "Illinois": {"deduction":2925,"brackets":[[0,4.95]]},
  "Indiana": {"deduction":1000,"brackets":[[0,2.95]]},
  "Iowa": {"deduction":16100,"brackets":[[0,3.8]]},
  "Kansas": {"deduction":12765,"brackets":[[0,5.2],[23000,5.58]]},
  "Kentucky": {"deduction":3360,"brackets":[[0,3.5]]},
  "Louisiana": {"deduction":12875,"brackets":[[0,3]]},
  "Maine": {"deduction":13650,"brackets":[[0,5.8],[27399,6.75],[64849,7.15]]},
  "Maryland": {"deduction":6550,"brackets":[[0,2],[1000,3],[2000,4],[3000,4.75],[100000,5],[125000,5.25],[150000,5.5],[250000,5.75],[500000,6.25],[1000000,6.5]]},
  "Massachusetts": {"deduction":4400,"brackets":[[0,5],[1083150,9]]},
  "Michigan": {"deduction":5900,"brackets":[[0,4.25]]},
  "Minnesota": {"deduction":15300,"brackets":[[0,5.35],[33310,6.8],[109430,7.85],[203150,9.85]]},
  "Mississippi": {"deduction":8300,"brackets":[[10000,4]]},
  "Missouri": {"deduction":16100,"brackets":[[1348,2],[2696,2.5],[4044,3],[5392,3.5],[6740,4],[8088,4.5],[9436,4.7]]},
  "Montana": {"deduction":16100,"brackets":[[0,4.7],[47500,5.65]]},
  "Nebraska": {"deduction":8850,"brackets":[[0,2.46],[4130,3.51],[24760,4.55]]},
  "Nevada": {"deduction":0,"brackets":[]},
  "New Hampshire": {"deduction":0,"brackets":[]},
  "New Jersey": {"deduction":1000,"brackets":[[0,1.4],[20000,1.75],[35000,3.5],[40000,5.53],[75000,6.37],[500000,8.97],[1000000,10.75]]},
  "New Mexico": {"deduction":16100,"brackets":[[0,1.5],[5500,3.2],[16500,4.3],[33500,4.7],[66500,4.9],[210000,5.9]]},
  "New York": {"deduction":8000,"brackets":[[0,3.9],[8500,4.4],[11700,5.15],[13900,5.4],[80650,5.9],[215400,6.85],[1077550,9.65],[5000000,10.3],[25000000,10.9]]},
  "North Carolina": {"deduction":12750,"brackets":[[0,3.99]]},
  "North Dakota": {"deduction":16100,"brackets":[[48475,1.95],[244825,2.5]]},
  "Ohio": {"deduction":2400,"brackets":[[26050,2.75]]},
  "Oklahoma": {"deduction":7350,"brackets":[[3750,2.5],[4900,3.5],[7200,4.5]]},
  "Oregon": {"deduction":2910,"brackets":[[0,4.75],[4550,6.75],[11400,8.75],[125000,9.9]]},
  "Pennsylvania": {"deduction":0,"brackets":[[0,3.07]]},
  "Rhode Island": {"deduction":16450,"brackets":[[0,3.75],[82050,4.75],[186450,5.99]]},
  "South Carolina": {"deduction":8350,"brackets":[[0,0],[3640,3],[18230,6]]},
  "South Dakota": {"deduction":0,"brackets":[]},
  "Tennessee": {"deduction":0,"brackets":[]},
  "Texas": {"deduction":0,"brackets":[]},
  "Utah": {"deduction":0,"brackets":[[0,4.5]]},
  "Vermont": {"deduction":12950,"brackets":[[0,3.35],[49400,6.6],[119700,7.6],[249700,8.75]]},
  "Virginia": {"deduction":9680,"brackets":[[0,2],[3000,3],[5000,5],[17000,5.75]]},
  "Washington": {"deduction":0,"brackets":[]},
  "West Virginia": {"deduction":2000,"brackets":[[0,2.22],[10000,2.96],[25000,3.33],[40000,4.44],[60000,4.82]]},
  "Wisconsin": {"deduction":14660,"brackets":[[0,3.5],[15110,4.4],[51950,5.3],[332720,7.65]]},
  "Wyoming": {"deduction":0,"brackets":[]},
  "Washington DC": {"deduction":16100,"brackets":[[0,4],[10000,6],[40000,6.5],[60000,8.5],[250000,9.25],[500000,9.75],[1000000,10.75]]}
};
export function stateTax(gross,state='Washington',index=1){
 const {deduction,brackets}=Object.hasOwn(states,state)?states[state]:states.Washington;
 const taxable=Math.max(0,gross/index-deduction);
 return index*brackets.reduce((sum,[floor,rate],i)=>{
  const ceiling=brackets[i+1]?.[0]??Infinity;
  return sum+Math.max(0,Math.min(taxable,ceiling)-floor)*rate/100;
 },0);
}
