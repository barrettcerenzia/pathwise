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

import {allocateAuto} from '../lib/auto.mjs';
test('Auto fills the match, Roth, remaining 401(k), HSA and brokerage in sequence',()=>{
 const split=n=>allocateAuto(sample.accounts,n,100000).deposits;
 assert.deepEqual(split(3000),[3000,0,0,0]);
 assert.deepEqual(split(5000),[4000,1000,0,0]);
 assert.deepEqual(split(12000),[4500,7500,0,0]);
 assert.deepEqual(split(34000),[25500,7500,1000,0]);
 assert.deepEqual(split(40000),[25500,7500,4500,2500]);
 assert.deepEqual(allocateAuto(sample.accounts,12000,100000,['match']).deposits,[4500,7500,0,0]);
 assert.deepEqual(allocateAuto(sample.accounts,12000,100000,['rest']).deposits,[4000,7500,500,0]);
});
test('disabled accounts retain balances, skipped excess remains cash and chart totals reconcile',()=>{
 const plan={...sample,contributionRate:'auto',salary:120000,accounts:sample.accounts.map(a=>({...a,disabled:a.name!=='401(k)'}))};
 const rows=project(plan),r=rows[0];
 assert.equal(r.accountRows[1].balance,2120);
 assert.equal(r.contribution,25500);
 assert.equal(r.match,4800);
 assert.equal(r.cash,r.unallocated);
 for(const row of rows){
  assert.equal(row.investments,row.accountRows.reduce((n,a)=>n+a.balance,0));
  assert.ok(Math.abs(row.contribution-row.accountRows.reduce((n,a)=>n+a.deposit,0))<1e-6);
 }
});
test('a taxable one-time bonus increases Auto deposits without changing next salary',()=>{
 const plan={...sample,contributionRate:'auto',bonuses:{23:5000}};
 const [r,next]=project(plan),base=project({...plan,bonuses:{}})[0];
 assert.equal(r.bonus,5000);
 assert.ok(r.taxPaid>base.taxPaid);
 assert.ok(r.contribution>base.contribution);
 assert.equal(next.salary,66300);
 assert.equal(next.bonus,0);
});
test('milestone rent persists until a home purchase, even with a simultaneous move',()=>{
 const plan={...sample,inflation:0,home:{enabled:true,age:26,upfront:1234,monthly:1900},
 milestones:[24,26,28].map((age,i)=>({age,salary:70000,housing:[1000,3000,2100][i]}))};
 const rows=project(plan);
 assert.deepEqual(rows.slice(0,6).map(r=>r.rent),[18000,12000,12000,0,0,0]);
 assert.deepEqual(rows.slice(0,6).map(r=>r.ownerCost),[0,0,0,22800,22800,25200]);
 assert.equal(rows[3].expenses,(1900+450+300+400)*12+1234);
});

import {movePriority,orderedPriorities} from '../lib/auto.mjs';
test('saved Auto order changes actual funding without changing the default or duplicating caps',()=>{
 const plan={...sample,contributionRate:'auto',expenses:{Housing:3000},loans:[]};
 const order=movePriority(null,'roth',0);
 const first=project(JSON.parse(JSON.stringify({...plan,priorityOrder:order})))[0];
 assert.equal(first.accountRows[1].deposit,7500);
 const front=movePriority(order,'brokerage',0);
 assert.deepEqual(allocateAuto(sample.accounts,2000,65000,[],1,front).deposits,[0,0,0,2000]);
 assert.deepEqual(allocateAuto(sample.accounts,2000,65000,['brokerage'],1,front).deposits,[0,2000,0,0]);
 assert.deepEqual(allocateAuto(sample.accounts,2000,65000).deposits,[2000,0,0,0]);
 assert.equal(orderedPriorities(['bad','match','match']).length,6);
 assert.deepEqual(allocateAuto(sample.accounts,40000,65000,[],1,['rest','match']).deposits,[25500,7500,4500,2500]);
});

test('reserve tops up from existing cash once and follows recurring costs without counting upfront costs',()=>{
 const p={...sample,contributionRate:'auto',salary:140000,loans:[],inflation:0,
   startingReserve:2000,reserveMonths:3,expenses:{Housing:1000,Food:500},
   home:{enabled:true,age:25,monthly:2000,upfront:10000},
   familyEvents:[{startAge:25,endAge:25,monthly:500}]};
 const rows=project(p);
 assert.deepEqual(rows.slice(0,4).map(r=>r.reserveTarget),[4500,4500,9000,7500]);
 assert.deepEqual(rows.slice(0,4).map(r=>r.reserveDeposit),[2440,0,9000-4635*1.03,0]);
 assert.equal(rows[3].reserve,9270);
 for(const r of rows){
   assert.equal(r.netWorth,r.investments+r.reserve-r.debt);
   assert.ok(Math.abs(r.salary+r.withdrawal-r.taxPaid-r.expenses-r.reserveDeposit-r.contribution-r.cash)<1e-6);
   if(r.age>=p.retirementAge)assert.equal(r.reserveDeposit,0);
 }
});
test('reserve is first on legacy paths, can move after match, and respects available cash',()=>{
 const p={...sample,contributionRate:'auto',reserveMonths:12,priorityOrder:['match','roth','rest','hsa','brokerage']};
 const a=project(p)[0];
 assert.equal(a.contribution,0);
 assert.equal(a.reserve,18115.5);
 const b=project({...p,priorityOrder:movePriority(p.priorityOrder,'reserve',1)})[0];
 assert.equal(b.match,2600);
 assert.equal(b.contribution,2600);
 assert.equal(b.reserve,15515.5);
 assert.equal(project({...p,disabledSteps:['reserve']})[0].reserve,0);
 assert.equal(project({...p,salary:0})[0].reserve,0);
});
test('rent and home costs track moves before and at the starting age, with inflation applied once',()=>{
 const p={...sample,age:30,expenses:{Housing:1200,Food:400},inflation:5,
  home:{enabled:true,age:26,monthly:1700,upfront:30000},
  milestones:[{age:25,housing:900,salary:60000},{age:28,housing:2000,salary:75000}]};
 const [a,b]=project(p);
 assert.equal(a.rent,0);
 assert.equal(a.ownerCost,24000);
 assert.equal(a.homeUpfront,0);
 assert.equal(b.expenses,30240);
 assert.equal(project({...p,home:null})[0].rent,24000);
 const moved=project({...p,milestones:[...p.milestones,{age:30,housing:2200,salary:81000}]})[0];
 assert.equal(moved.ownerCost,26400);
});

test('cash covers a gap, earns 3% on the remainder and overrides brokerage-first until restored',()=>{
 const plan={...sample,expenses:{Housing:1000},loans:[],inflation:0,raise:0,startingReserve:18000,
   reserveMonths:12,priorityOrder:['brokerage','reserve'],contributionRate:'auto',salary:0,
   milestones:[{age:24,salary:16000},{age:25,salary:75000}]};
 const [gap,partial,full,next]=project(plan);
 assert.equal(gap.reserveUsed,12000);
 assert.equal(gap.reserveInterest,180);
 assert.equal(gap.reserve,6180);
 assert.equal(gap.shortfall,0);
 assert.equal(gap.cash,0);
 assert.equal(partial.contribution,0);
 assert.ok(partial.reserveDeposit>0&&partial.reserve<12000);
 assert.equal(full.reserve,12000);
 assert.ok(full.reserveDeposit>0&&full.contribution>0);
 assert.equal(full.accountRows[3].deposit,full.contribution);
 assert.equal(next.reserveInterest,360);
 assert.equal(next.reserve,12360);
 for(const r of [gap,partial,full,next]){
   assert.ok(Math.abs(r.salary-r.taxPaid+r.reserveUsed-r.expenses-r.reserveDeposit-r.contribution-r.cash)<1e-6);
 }
});
test('emergency withdrawals pay actual minimums, exclude extra debt and keep uncovered costs flagged',()=>{
 const p={...sample,startingReserve:900,reserveMonths:3,expenses:{Housing:0},salary:0,
   contributionRate:'auto',loans:[{balance:2000,apr:0,minimum:100}],extraLoan:500};
 const row=project(p)[0];
 assert.equal(row.reserveUsed,900);
 assert.equal(row.loanPaid,900);
 assert.equal(row.debt,1100);
 assert.equal(row.shortfall,300);
 assert.equal(row.reserve,0);
 const disabled=project({...p,disabledSteps:['reserve']})[0];
 assert.equal(disabled.reserveUsed,0);
 assert.equal(disabled.reserve,927);
});
test('retirement withdrawals precede cash and manual savings cannot use the fund',()=>{
 const p={...sample,startingReserve:20000,reserveMonths:3,expenses:{Housing:1000},loans:[],retirementAge:23};
 const first=project(p)[0];
 assert.equal(first.reserveUsed,12000-first.withdrawal);
 assert.equal(first.shortfall,0);
 const manual=project({...p,retirementAge:55,contributionRate:100})[0];
 assert.equal(manual.reserveUsed,0);
 assert.ok(manual.shortfall>0);
});
