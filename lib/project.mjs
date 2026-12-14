import {stateTax} from './state-tax.mjs';
import {estimateTax} from './controls.mjs';
export const sample = {
  name: 'Analyst to manager', age: 23, year: 2027, endAge: 70, retirementAge: 55,
  salary: 65000, raise: 2, tax: 22, inflation: 2, returnRate: 6, targetIncome: 60000,
  expenses: { Housing: 1500, Food: 450, Transportation: 300, Other: 400 },
  accounts: [{name:'401(k)',balance:5000,percent:8,annual:0,match:4},{name:'Roth IRA',balance:2000,percent:0,annual:3000,match:0},{name:'HSA',balance:0,percent:0,annual:1000,match:0},{name:'Taxable',balance:1000,percent:2,annual:0,match:0}],
  milestones: [{age:28,title:'Senior analyst',salary:90000},{age:35,title:'Systems manager',salary:120000}],
  loans: [{name:'Student loan',balance:25000,apr:6,minimum:280}], loanStrategy:'avalanche',extraLoan:100
};
export function project(p) {
  const withdrawalRate=(p.withdrawalRate??4)/100;
  if(!Number.isFinite(withdrawalRate)||withdrawalRate<=0)throw new Error('Withdrawal rate must be positive');
  const rows=[], loans=p.loans.map(l=>({...l})), accounts=p.accounts.map(a=>({...a}));
  let salary=p.salary, retiredBase=null, title='Starting role';
  for(let age=p.age;age<=p.endAge;age++) {
    const t=age-p.age, inflation=(1+p.inflation/100)**t, retired=age>=p.retirementAge;
    if(t) salary*=1+p.raise/100;
    const milestone=p.milestones.find(m=>m.age===age);
    if(milestone){salary=milestone.salary;title=milestone.title;}
    if(p.yearOverrides?.[age] !== undefined) salary=p.yearOverrides[age];
    const gross=retired?0:salary, statePaid=stateTax(gross,p.state,inflation), taxPaid=estimateTax(gross,inflation)+statePaid, income=gross-taxPaid;
    const ownsHome=p.home?.enabled&&age>=p.home.age;
    const housingAdjustment=ownsHome?(p.home.monthly-(p.expenses.Housing??0))*12*inflation:0;
    const homeUpfront=ownsHome&&age===p.home.age?p.home.upfront*inflation:0;
    const familyCost=(p.familyEvents??[]).filter(e=>age>=e.startAge&&(e.ongoing||age<=e.endAge)).reduce((sum,e)=>sum+e.monthly*12*inflation,0);
    const expenses=Object.values(p.expenses).reduce((a,b)=>a+b,0)*12*inflation+housingAdjustment+homeUpfront+familyCost;
    let desired=retired?0:accounts.reduce((sum,a)=>sum+gross*a.percent/100+a.annual,0);
    let loanPaid=0, interest=0, minimumDue=0;
    // Monthly amortization, capped at the payoff amount; extra payments follow the chosen order.
    for(let month=0;month<12;month++) {
      for(const l of loans){const i=l.balance*l.apr/1200;l.balance+=i;interest+=i;}
      let budget=retired?0:Math.max(0,(income-expenses-desired)/12);
      for(const l of loans){const due=Math.min(l.balance,l.minimum);minimumDue+=due;const pay=Math.min(due,budget);l.balance-=pay;budget-=pay;loanPaid+=pay;}
      let extra=Math.min(budget,p.extraLoan);
      const ordered=[...loans].sort((a,b)=>p.loanStrategy==='snowball'?a.balance-b.balance:b.apr-a.apr);
      for(const l of ordered){const pay=Math.min(l.balance,extra);l.balance-=pay;extra-=pay;loanPaid+=pay;}
    }
    const contribution=retired?0:Math.min(desired,Math.max(0,income-expenses-loanPaid));
    const available=accounts.reduce((sum,a)=>sum+a.balance,0);
    if(retired&&retiredBase===null) retiredBase=available*withdrawalRate;
    const requestedWithdrawal=retired?(retiredBase||0)*(1+p.inflation/100)**(age-p.retirementAge):0;
    const withdrawal=Math.min(available,requestedWithdrawal);
    let match=0;
    for(const a of accounts){const wanted=gross*a.percent/100+a.annual;const added=desired?contribution*wanted/desired:0;const employer=retired?0:Math.min(added,gross*a.match/100);match+=employer;
      a.balance=(a.balance-(available?withdrawal*a.balance/available:0))*(1+p.returnRate/100)+added+employer;}
    const investments=accounts.reduce((sum,a)=>sum+a.balance,0), debt=loans.reduce((sum,l)=>sum+l.balance,0);
    rows.push({age,year:p.year+t,title:retired?'Retired':title,salary:gross,statePaid,taxPaid,expenses,homeUpfront,familyCost,contribution,match,loanPaid,interest,debt,investments,netWorth:investments-debt,withdrawal,cash:income+withdrawal-expenses-contribution-loanPaid,shortfall:Math.max(0,expenses+desired+minimumDue-income-withdrawal),progress:investments/(p.targetIncome*inflation/withdrawalRate)*100});
  }
  return rows;
}
