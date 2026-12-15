import {allocateAuto} from './auto.mjs';
import {stateBudget} from './budget.mjs';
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
  const baseHousing=p.expenses.Housing??0;
  const nonHousing=Object.entries(p.expenses).reduce((sum,[key,cost])=>key==='Housing'?sum:sum+cost,0);
  const purchaseAge=p.home?.enabled?p.home.age:Infinity;
  const previous=p.milestones.filter(m=>m.age<p.age&&m.housing!=null).sort((a,b)=>b.age-a.age)[0];
  let monthlyHousing=purchaseAge<p.age&&!(previous?.age>purchaseAge)?p.home.monthly:previous?.housing??baseHousing;
  let reserve=p.startingReserve??0;
  let rebuilding=false;
  const reserveMonths=p.disabledSteps?.includes('reserve')?0:(p.reserveMonths??0);
  let salary=p.salary, retiredBase=null, title='Starting role';
  for(let age=p.age;age<=p.endAge;age++) {
    const t=age-p.age, inflation=(1+p.inflation/100)**t, retired=age>=p.retirementAge;
    if(t) salary*=1+p.raise/100;
    const milestone=p.milestones.find(m=>m.age===age);
    if(milestone){salary=milestone.salary;title=milestone.title;}
    if(p.yearOverrides?.[age] !== undefined) salary=p.yearOverrides[age];
    const bonus=retired?0:(p.bonuses?.[age]??0);
    const gross=retired?0:salary+bonus, statePaid=stateTax(gross,p.state,inflation), taxPaid=estimateTax(gross,inflation)+statePaid, income=gross-taxPaid;
    const ownsHome=age>=purchaseAge;
    if(milestone?.housing!=null)monthlyHousing=milestone.housing;
    if(age===purchaseAge)monthlyHousing=p.home.monthly;
    const rent=ownsHome?0:monthlyHousing*12*inflation;
    const ownerCost=ownsHome?monthlyHousing*12*inflation:0;
    const homeUpfront=ownsHome&&age===p.home.age?p.home.upfront*inflation:0;
    const familyCost=(p.familyEvents??[]).filter(e=>age>=e.startAge&&(e.ongoing||age<=e.endAge)).reduce((sum,e)=>sum+e.monthly*12*inflation,0);
    const recurring=nonHousing*12*inflation+rent+ownerCost+familyCost;
    const expenses=recurring+homeUpfront;
    const reserveTarget=recurring/12*reserveMonths;
    const scheduled=accounts.map(a=>a.disabled?0:gross*a.percent/100+a.annual);
    const total=scheduled.reduce((sum,n)=>sum+n,0);
    // Auto reserves no fixed savings before debt payments.
    const automatic=p.contributionRate==='auto';
    const desired=retired||automatic?0:p.contributionRate==null?total:gross*p.contributionRate/100;
    const available=accounts.reduce((sum,a)=>sum+a.balance,0);
    if(retired&&retiredBase===null) retiredBase=available*withdrawalRate;
    const requestedWithdrawal=retired?(retiredBase||0)*(1+p.inflation/100)**(age-p.retirementAge):0;
    const withdrawal=Math.min(available,requestedWithdrawal);
    // Use cash for essential costs first, never for optional savings or extra debt.
    let reserveUsed=reserveMonths>0?Math.min(reserve,Math.max(0,expenses-income-withdrawal)):0;
    reserve-=reserveUsed;
    let loanPaid=0, interest=0, minimumDue=0;
    // Monthly amortization, capped at the payoff amount; extra payments follow the chosen order.
    for(let month=0;month<12;month++) {
      for(const l of loans){const i=l.balance*l.apr/1200;l.balance+=i;interest+=i;}
      let budget=Math.max(0,(income+withdrawal-expenses)/12);
      for(const l of loans){
        const due=Math.min(l.balance,l.minimum);
        minimumDue+=due;
        const regular=Math.min(due,budget);
        const draw=reserveMonths>0?Math.min(reserve,due-regular):0;
        reserve-=draw;
        reserveUsed+=draw;
        budget-=regular;
        l.balance-=regular+draw;
        loanPaid+=regular+draw;
      }
      let extra=Math.min(Math.max(0,budget-desired/12),p.extraLoan);
      const ordered=[...loans].sort((a,b)=>p.loanStrategy==='snowball'?a.balance-b.balance:b.apr-a.apr);
      for(const l of ordered){const pay=Math.min(l.balance,extra);l.balance-=pay;extra-=pay;loanPaid+=pay;}
    }
    // Annual interest on carried cash left after draws, before year-end deposits.
    const reserveInterest=reserve*0.03;
    reserve+=reserveInterest;
    if(reserveUsed>0)rebuilding=true;
    const surplus=income-expenses-loanPaid;
    const budgeted=retired?0:Math.max(0,automatic?surplus:Math.min(desired,surplus));
    const fallback=accounts.findIndex(a=>!a.disabled);
    const order=rebuilding?['reserve',...(p.priorityOrder??[])]:p.priorityOrder;
    const allocation=automatic?allocateAuto(accounts,budgeted,gross,p.disabledSteps,inflation,order,reserveTarget-reserve):null;
    const unallocated=allocation?.remaining??(fallback<0?budgeted:0);
    const reserveDeposit=allocation?.reserveDeposit??0;
    reserve+=reserveDeposit;
    if(reserve>=reserveTarget)rebuilding=false;
    const contribution=budgeted-unallocated-reserveDeposit;
    const accountRows=[];
    let match=0;
    for(const [i,a] of accounts.entries()){
      // Preserve account allocation weights while changing the overall savings target.
      const weight=total?scheduled[i]/total:Number(i===fallback);
      const added=allocation?.deposits[i]??contribution*weight;const employer=retired||(automatic&&a.name!=='401(k)')?0:Math.min(added,gross*a.match/100);match+=employer;
      a.balance=(a.balance-(available?withdrawal*a.balance/available:0))*(1+p.returnRate/100)+added+employer;
      accountRows.push({name:a.name,balance:a.balance,deposit:added,match:employer});
    }
    const investments=accounts.reduce((sum,a)=>sum+a.balance,0), debt=loans.reduce((sum,l)=>sum+l.balance,0);
    rows.push({age,year:p.year+t,title:retired?'Retired':title,salary:gross-bonus,bonus,rent,ownerCost,recurring,reserve,reserveTarget,reserveDeposit,reserveInterest,reserveUsed,rebuilding,accountRows,unallocated,statePaid,taxPaid,expenses,homeUpfront,familyCost,contribution,match,loanPaid,interest,debt,investments,netWorth:investments+reserve-debt,withdrawal,cash:surplus+withdrawal+reserveUsed-contribution-reserveDeposit,shortfall:Math.max(0,expenses+desired+minimumDue-income-withdrawal-reserveUsed),progress:investments/(p.targetIncome*inflation/withdrawalRate)*100});
  }
  return rows;
}

export function newPath({age,year,endAge},name){
 return {name,age,year,endAge,retirementAge:Math.min(endAge,Math.max(age,65)),
  contributionRate:10,salary:0,raise:2,inflation:2,returnRate:6,state:'Washington',targetIncome:60000,
  useMedian:true,expenses:stateBudget(),
  accounts:sample.accounts.map(({name})=>({name,balance:0,percent:0,annual:0,match:0})),
  milestones:[],familyEvents:[],yearOverrides:{},
  loans:[{name:'Student loan',balance:0,apr:0,minimum:0}],loanStrategy:'avalanche',extraLoan:0};
}

export function shortfallHint(row,retirementAge){
 if(row.homeUpfront>0)return 'Try a smaller upfront cost or move the home purchase to a later year.';
 if(row.age>=retirementAge)return 'Try retiring later or lowering recurring expenses in retirement.';
 if(row.familyCost>0)return 'Review overlapping family expenses and check when temporary costs end.';
 if(row.expenses>row.salary-row.taxPaid)return 'Check monthly living costs against take-home pay before adding investments.';
 if(row.debt>0)return 'Check debt minimums and reduce planned contributions if needed to cover them.';
 return 'Try lowering contributions in Investment accounts or reducing monthly living costs.';
}

export function changeStartingAge(paths,age){
 return paths.map(path=>({...path,age,endAge:Math.max(path.endAge,age+1),
  retirementAge:Math.max(path.retirementAge,age)}));
}

// Allocate a combined balance in cents without adding it to existing savings.
export function allocateBalance(accounts,amount){
 const total=accounts.reduce((sum,a)=>sum+a.balance,0);
 let cumulative=0,assigned=0;
 return accounts.map((account,i)=>{
  cumulative+=account.balance;
  const end=Math.round(amount*100*(total?cumulative/total:1));
  const balance=(end-assigned)/100;
  assigned=end;
  return {...account,balance};
 });
}
