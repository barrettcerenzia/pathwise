import test from 'node:test';
import assert from 'node:assert/strict';
import {sample,project} from '../lib/project.mjs';
test('projections leave original inputs intact and apply salary milestones',()=>{const p=structuredClone(sample),before=JSON.stringify(p),rows=project(p);assert.equal(JSON.stringify(p),before);assert.equal(rows.find(r=>r.age===28).salary,90000);assert.equal(rows.length,p.endAge-p.age+1);});
test('zero-interest loan payments stop at the remaining balance',()=>{const p={...structuredClone(sample),loans:[{balance:100,apr:0,minimum:280}],extraLoan:0};const r=project(p)[0];assert.equal(r.loanPaid,100);assert.equal(r.debt,0);});
test('unaffordable scenarios flag a shortfall without negative contributions',()=>{const p={...structuredClone(sample),salary:0,milestones:[]};const r=project(p)[0];assert.ok(r.shortfall>0);assert.equal(r.contribution,0);});
test('retirement ends salary and contributions and starts withdrawals',()=>{const r=project(sample).find(r=>r.age===sample.retirementAge);assert.equal(r.salary,0);assert.equal(r.contribution,0);assert.ok(r.withdrawal>0);});
test('withdrawal rate changes target progress and actual retirement withdrawals',()=>{const p={...structuredClone(sample),retirementAge:sample.age,inflation:0};const a=project({...p,withdrawalRate:4})[0],b=project({...p,withdrawalRate:5})[0];assert.equal(a.withdrawal,320);assert.equal(b.withdrawal,400);assert.equal(b.progress,b.investments/(p.targetIncome/.05)*100);assert.throws(()=>project({...p,withdrawalRate:0}));});
test('home purchase replaces housing and charges upfront cost only once',()=>{const p={...structuredClone(sample),inflation:0,home:{enabled:true,age:24,upfront:60000,monthly:2200}};const base=project({...p,home:{enabled:false}}),r=project(p);assert.equal(r[0].expenses,base[0].expenses);assert.equal(r[1].expenses-base[1].expenses,68400);assert.equal(r[2].expenses-base[2].expenses,8400);assert.equal(r[1].homeUpfront,60000);assert.ok(r[1].shortfall>0);});
test('temporary and ongoing family events add together with inflation',()=>{const p={...structuredClone(sample),familyEvents:[{startAge:24,endAge:25,ongoing:false,monthly:500},{startAge:25,ongoing:true,monthly:200}]};const r=project(p);assert.equal(r[0].familyCost,0);assert.equal(r[1].familyCost,500*12*1.02);assert.ok(Math.abs(r[2].familyCost-700*12*1.02**2)<1e-8);assert.equal(r[3].familyCost,200*12*1.02**3);});
import {axis,parseDraft,estimateTax} from '../lib/controls.mjs';
test('numeric drafts preserve blank vs zero and accept pasted amounts',()=>{
 assert.equal(parseDraft('',0,100),null);
 assert.equal(parseDraft('0',0,100),0);
 assert.equal(parseDraft('$65,000.50',0,100000),65000.5);
 assert.equal(parseDraft('.75',0,100),.75);
 assert.equal(parseDraft('1,23',0,1000),null);
});
test('rounded ticks cover peak and include zero',()=>{
 assert.deepEqual(axis(984223),[0,250000,500000,750000,1000000]);
 for(const peak of [0,.5,91,65000,2167738])assert.ok(axis(peak).at(-1)>=peak);
});
test('automatic tax applies deduction, marginal rates and employee payroll tax',()=>{
 assert.equal(estimateTax(0),0);
 assert.equal(estimateTax(65000),1280+35600*.12+65000*.0765);
 const rows=project({...sample,autoTax:true});
 assert.equal(rows[0].taxPaid,estimateTax(65000));
 assert.equal(rows.at(-1).taxPaid,0);
});
import {states,stateTax} from '../lib/state-tax.mjs';
test('state schedules cover 50 states and DC and exclude WA capital gains',()=>{
 assert.equal(Object.keys(states).length,51);
 for(const state of Object.keys(states)){
  assert.equal(stateTax(0,state),0);
  assert.ok(stateTax(150000,state)>=stateTax(65000,state));
 }
 assert.equal(stateTax(1500000,'Washington'),0);
 assert.equal(stateTax(100000,'Pennsylvania'),3070);
 assert.equal(stateTax(5540+11079+100,'California'),112.79);
});
test('state changes affect take-home pay consistently across modes',()=>{
 const pa={...sample,state:'Pennsylvania'};
 const a=project(pa),b=project({...pa,manualTax:true,tax:99});
 assert.deepEqual(a,b);
 assert.equal(a[0].statePaid,1995.5);
 assert.equal(a.at(-1).statePaid,0);
});
import {newPath,shortfallHint} from '../lib/project.mjs';
test('independent paths share the timeline without copying financial data',()=>{
 const a=newPath(sample,'A'),b=newPath(sample,'B');
 a.accounts[0].balance=2000;
 assert.equal(b.accounts[0].balance,0);
 assert.equal(project(b).length,project(sample).length);
 assert.equal(project(b)[0].investments,0);
 assert.equal(b.milestones.length,0);
 assert.equal(b.loans[0].balance,0);
});
test('year guidance distinguishes purchase and retirement shortfalls',()=>{
 assert.match(shortfallHint({homeUpfront:50000,age:30},55),/home purchase/);
 assert.match(shortfallHint({age:60},55),/retiring later/);
});
test('new paths invest with salary and milestones until retirement',()=>{
 const p=newPath(sample,'Test');p.salary=60000;p.milestones=[{age:p.age+1,title:'Promotion',salary:90000}];
 const rows=project(p);
 assert.equal(rows[0].contribution,6000);
 assert.equal(rows[0].investments,6000);
 assert.equal(rows[1].contribution,9000);
 assert.equal(rows.at(-1).contribution,0);
 assert.equal(project({...p,contributionRate:0})[0].investments,0);
});
test('preset replaces total without adding fixed contributions twice',()=>{
 const row=project({...sample,contributionRate:5})[0];
 assert.equal(row.contribution,3250);
 assert.equal(project({...sample,contributionRate:null})[0].contribution,10500);
});
import {changeStartingAge} from '../lib/project.mjs';
test('shared age aligns paths and preserves future milestone ages',()=>{
 const paths=changeStartingAge([sample,newPath(sample,'New')],32);
 for(const p of paths){const rows=project(p);assert.equal(rows[0].age,32);assert.equal(rows[0].year,2027);assert.equal(rows[3].age,35);}
 assert.equal(project(paths[0])[3].salary,120000);
 assert.equal(sample.age,23);
});
import {allocateBalance} from '../lib/project.mjs';
test('existing savings grow once at age 35 and reset independently',()=>{
 const p=newPath({...sample,age:35},'Fresh');
 p.accounts=allocateBalance(p.accounts,100000);
 assert.equal(project(p)[0].investments,106000);
 assert.equal(project(newPath(p,p.name))[0].investments,0);
 assert.equal(allocateBalance(sample.accounts,12345.67).reduce((n,a)=>n+Math.round(a.balance*100),0),1234567);
 assert.equal(sample.accounts[0].balance,5000);
});

test('credit cards and loans share one extra budget and round-trip in saved plans',()=>{
 const plan={...sample,loans:[{name:'Card',balance:5000,apr:24,minimum:120},{name:'Car',balance:900,apr:0,minimum:25}],extraLoan:100};
 const first=project(JSON.parse(JSON.stringify(plan)))[0];
 const small=project({...plan,loanStrategy:'snowball'})[0];
 assert.equal(first.loanPaid,2940);
 assert.ok(first.interest<small.interest);
 assert.ok(first.debt<small.debt);
 assert.equal(project({...plan,loans:[]})[0].debt,0);
});
test('minimums take priority over investing and remain payable from retirement withdrawals',()=>{
 const plan={...sample,expenses:{Housing:0},contributionRate:100,extraLoan:0,loans:[{name:'Card',balance:2000,apr:0,minimum:100}]};
 const row=project(plan)[0];
 assert.equal(row.loanPaid,1200);
 assert.equal(row.contribution,row.salary-row.taxPaid-1200);
 const retired=project({...plan,retirementAge:plan.age,accounts:[{...sample.accounts[0],balance:60000}]})[0];
 assert.equal(retired.debt,800);
 assert.equal(retired.cash,1200);
});

test('fractional paycheck rates track promotions and override fixed amounts',()=>{
 const plan={...sample,contributionRate:7.25};
 const rows=project(JSON.parse(JSON.stringify(plan)));
 assert.equal(rows[0].contribution,4712.5);
 assert.equal(rows.find(r=>r.age===28).contribution,6525);
 assert.equal(project({...plan,contributionRate:null})[0].contribution,10500);
});

test('Auto invests the full annual surplus after debt, family and home costs',()=>{
 const plan={...sample,contributionRate:'auto',
   familyEvents:[{startAge:25,endAge:27,monthly:400}],
   home:{enabled:true,age:29,upfront:150000,monthly:1900}};
 const rows=project(JSON.parse(JSON.stringify(plan)));
 assert.equal(rows[0].loanPaid,4560);
 assert.equal(rows[0].contribution,18115.50);
 assert.ok(rows.find(r=>r.age===29).shortfall>0);
 for(const r of rows){
   const left=r.salary-r.taxPaid-r.expenses-r.loanPaid;
   assert.equal(r.contribution,r.age>=plan.retirementAge?0:Math.max(0,left));
   if(left>=0&&r.age<plan.retirementAge) assert.equal(r.cash,0);
 }
});

import {budgets} from '../lib/state-costs.mjs';
import {stateBudget,changeBudget,loadBudget} from '../lib/budget.mjs';
test('state costs cover every tax jurisdiction and follow Auto without double-counting tax',()=>{
 assert.deepEqual(Object.keys(budgets),Object.keys(states));
 for(const state of Object.keys(states))assert.ok(Object.values(stateBudget(state)).every(n=>n>0));
 const path={...newPath(sample,'Costs'),salary:100000,contributionRate:'auto'};
 const wa=project(path)[0],ca=project(changeBudget(path,'California'))[0];
 assert.equal(wa.expenses,3289*12);
 assert.equal(ca.expenses,3902*12);
 assert.equal(ca.contribution,100000-ca.taxPaid-ca.expenses);
 assert.ok(ca.contribution<wa.contribution);
});
test('legacy costs and custom overrides survive state changes and reloads',()=>{
 const blank=loadBudget({...sample,state:'California',expenses:{Housing:0}});
 assert.deepEqual(blank.expenses,budgets.California);
 const custom=changeBudget(loadBudget(sample),'California');
 assert.deepEqual(custom.expenses,sample.expenses);
 const median=changeBudget(custom,'California',true);
 const saved=loadBudget(JSON.parse(JSON.stringify(median)));
 assert.deepEqual(saved.expenses,budgets.California);
 assert.deepEqual(changeBudget(saved,'Washington',false).expenses,sample.expenses);
});
