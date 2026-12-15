'use client';
import {stateBudget,changeBudget,loadBudget} from '../lib/budget.mjs';
import AccountGrowth from './AccountGrowth';
import PriorityList from './PriorityList';
import Tour from './Tour';
import {useState,useEffect,useRef} from 'react';
import {getSupabase} from '../lib/supabase';
import {allocateBalance,sample,project,newPath,shortfallHint,changeStartingAge} from '../lib/project.mjs';
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const initial=()=>[structuredClone(sample),{...structuredClone(sample),name:'A different direction',salary:80000,milestones:[]}].map(path=>({...path,useMedian:true,expenses:stateBudget()}));
import {states} from '../lib/state-tax.mjs';
import {axis,tick,parseDraft} from '../lib/controls.mjs';
function Field({label,value,onChange,min=0,max=10000000,optional=false,placeholder}){
 const [draft,setDraft]=useState(null);
 const whole=/\bage\b/i.test(label)&&!optional;
 return <label>{label}<input type="text" inputMode={whole?'numeric':'decimal'} placeholder={placeholder}
 value={draft??value??''} onChange={e=>setDraft(e.target.value)}
 onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();if(e.key==='Escape')setDraft(null);}}
 onBlur={()=>{if(draft===null)return;const n=parseDraft(draft,min,max,whole);
 if(optional&&!draft.trim())onChange(null);else if(n!==null)onChange(n);setDraft(null);}}/></label>
}
export default function Page(){
 const [paths,setPaths]=useState(initial),[advanced,setAdvanced]=useState(false),[active,setActive]=useState(0),[metric,setMetric]=useState('investments'),[notice,setNotice]=useState(''),[goal,setGoal]=useState(60000),[goalType,setGoalType]=useState('income'),[withdrawalRate,setWithdrawalRate]=useState(4);
 const rate=withdrawalRate/100;
 function changeRate(v){if(goalType==='total')setGoal(goal/rate*(v/100));setWithdrawalRate(v);}
 const p=paths[active]; const update=(key,value)=>setPaths(paths.map((x,i)=>i===active?{...x,[key]:value}:x));
 const replacePath=next=>setPaths(paths.map((item,i)=>i===active?next:item));
 const medianCosts=stateBudget(p.state);
 const totalCosts=costs=>Object.values(costs).reduce((sum,n)=>sum+n,0);
 const automatic=p.contributionRate==='auto';
 const series=paths.map(x=>project({...x,targetIncome:goal,withdrawalRate})); const rows=series[active],retirement=rows.find(r=>r.age===p.retirementAge)||rows.at(-1),reach=rows.find(r=>r.progress>=100);
 const first=rows[0];
 const firstCosts={...p.expenses,Housing:(first.rent+first.ownerCost)/12};
 if(first.familyCost)firstCosts['Family expenses']=first.familyCost/12;
 const reserveOn=p.reserveMonths>0&&!p.disabledSteps?.includes('reserve');
 const configureReserve=months=>replacePath({...p,reserveMonths:months||p.reserveMonths||3,
   disabledSteps:[...(p.disabledSteps??[]).filter(id=>id!=='reserve'),...(months?[]:['reserve'])]});
 const availableYears=rows.filter(r=>r.age<p.retirementAge&&!p.milestones.some(m=>m.age===r.age)&&p.yearOverrides?.[r.age]==null);
 const nextYear=availableYears.find(r=>r.age>=Math.max(p.age+3,...p.milestones.map(m=>m.age+1)))??availableYears.find(r=>r.age>p.age)??availableYears[0];
 const [selectedIssue,setSelectedIssue]=useState(null);
 const issues=rows.filter(row=>row.shortfall>=0.005);
 const issueIndex=issues.findIndex(row=>row.age===selectedIssue);
 const issue=issues[Math.max(0,issueIndex)];
 function jumpTo(row){
  setSelectedIssue(row.age);
  const tr=document.getElementById('projection-'+row.age);
  if(!tr)return;
  const scroller=tr.closest('.table-scroll');
  scroller.scrollLeft=0;
  scroller.scrollTop+=tr.getBoundingClientRect().top-scroller.getBoundingClientRect().top-scroller.clientHeight/2+tr.offsetHeight/2;
  tr.focus({preventScroll:true});
  document.getElementById('year-alert')?.scrollIntoView({block:'nearest'});
 }
 function resetPath(){
  if(!window.confirm('Reset this path to its starting defaults? Its name and shared timeline will stay. Save to keep the reset.'))return;
  setPaths(paths.map((path,i)=>i===active?newPath(path,path.name):path));
  setSelectedIssue(null);setNotice('Path reset. Save to keep this change.');
 }
 function createPath(){
  let n=1;
  while(paths.some(path=>path.name==='New path '+n))n++;
  setPaths([...paths,newPath(paths[0],'New path '+n)]);
  setActive(paths.length);setSelectedIssue(null);
  setNotice('Enter your salary to start. New paths invest 10% of gross pay by default.');
 }
 const ticks=axis(Math.max(...series.flatMap(rs=>rs.map(r=>r[metric])))),max=ticks.at(-1); const colors=['#007aff','#8b5cf6','#16a085','#e58a27'];
 const [user,setUser]=useState(null),[storageReady,setStorageReady]=useState(false),[storageBusy,setStorageBusy]=useState(false),[cloudReady,setCloudReady]=useState(false);
 const owner=useRef(null);
 function validate(data){
  if(!Array.isArray(data)||!data.length||data.length>4||JSON.stringify(data).length>500000)throw Error('Saved plans have an unsupported format.');
  data.forEach(x=>{if(!x||!Array.isArray(x.accounts)||!x.accounts.length||x.accounts.length>100||x.accounts.some(a=>!Number.isFinite(a.balance)||a.balance<0)||!Array.isArray(x.loans)||x.loans.length>100||x.milestones?.length>150||x.familyEvents?.length>500||!Array.isArray(x.milestones)||!x.expenses||!Number.isInteger(x.age)||x.age<1||x.age>99||x.endAge>199||!Number.isInteger(x.endAge)||x.endAge<=x.age||x.endAge-x.age>100)throw Error('Saved plan timeline is invalid.');const rows=project(x);if(rows.some(r=>!Number.isFinite(r.investments)))throw Error('Saved plan values are invalid.');});
  return data.map(loadBudget);
 }
 async function readCloud(id){
  const {data,error}=await getSupabase().from('saved_plans').select('paths').eq('user_id',id).maybeSingle();
  if(error)throw Error('Cloud load failed: '+error.message);
  if(owner.current!==id)return;
  if(data){setPaths(validate(data.paths));setActive(0);setNotice('Account plans loaded.');}
  else setNotice('No saved account plans yet. Edit a path, then Save to account.');
  setCloudReady(true);
 }
 useEffect(()=>{
  const db=getSupabase();if(!db){setStorageReady(true);return;}
  let alive=true;
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   const id=session?.user?.id??null;
   if(event!=='INITIAL_SESSION'&&owner.current===id)return;
   setGoal(60000);setWithdrawalRate(4);setSelectedIssue(null);owner.current=id;setUser(session?.user??null);setStorageReady(true);setCloudReady(false);setPaths(initial());setActive(0);setNotice('');
   if(id){setStorageBusy(true);setTimeout(()=>{if(!alive||owner.current!==id)return;readCloud(id).catch(e=>{if(alive&&owner.current===id)setNotice(e.message);}).finally(()=>{if(alive&&owner.current===id)setStorageBusy(false);});},0);}
   else setStorageBusy(false);
  });
  return ()=>{alive=false;owner.current=null;subscription.unsubscribe();};
 },[]);
 async function save(){
  setStorageBusy(true);const id=owner.current;
  try{validate(paths);if(id){
   const {error}=await getSupabase().from('saved_plans').upsert({user_id:id,paths,updated_at:new Date().toISOString()});
   if(error)throw error;
   if(owner.current===id)setNotice('Plans saved to your account.');
  }else{localStorage.setItem('pathwise.prototype',JSON.stringify(paths));setNotice('Saved on this browser. Anyone using this browser profile can load these paths.');}}
  catch(e){if(owner.current===id)setNotice('Save failed: '+e.message);}
  finally{if(owner.current===id)setStorageBusy(false);}
 }
 async function load(){
  if(!window.confirm('Replace current edits with your saved paths?'))return;
  setStorageBusy(true);const id=owner.current;
  try{if(id)await readCloud(id);else{setPaths(validate(JSON.parse(localStorage.getItem('pathwise.prototype'))));setActive(0);setNotice('Browser paths restored.');}}
  catch(e){if(owner.current===id)setNotice('Load failed: '+e.message);}
  finally{if(owner.current===id)setStorageBusy(false);}
 }
 return <><header><a className="brand" href="/">◈ <span>Pathwise</span></a><div className="actions"><button disabled={!storageReady||storageBusy} onClick={load}>Load saved</button><button className="primary" disabled={!storageReady||storageBusy||(!!user&&!cloudReady)} onClick={save}>{storageBusy?'Please wait…':user?'Save to account':'Save on browser'}</button><button className="mode-toggle" role="switch" aria-checked={advanced} aria-controls="advanced-editor" onClick={()=>setAdvanced(!advanced)}><span>Advanced mode</span><span className="switch-track" aria-hidden="true"><span/></span></button><a className="account-avatar" href="/account" aria-label="Your account" title="Your account"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2" strokeLinecap="round"/></svg></a></div></header><main><div className="intro"><div><p className="eyebrow">YOUR NEXT CHAPTER, IN PERSPECTIVE</p><h1>Different paths.<br/><span>One future worth planning.</span></h1><p>Explore how your career choices shape your financial freedom.</p></div><div className="goal"><div className="segments goal-segments" role="group" aria-label="Retirement goal type"><button aria-pressed={goalType==='income'} onClick={()=>setGoalType('income')}>Annual income</button><button aria-pressed={goalType==='total'} onClick={()=>setGoalType('total')}>Total retirement goal</button></div><Field label={goalType==='income'?"Retirement income · today's dollars / year":"Total portfolio goal · today's dollars"} value={goalType==='income'?goal:Math.round(goal/rate)} min={1} max={goalType==='income'?10000000:250000000} onChange={v=>setGoal(goalType==='income'?v:v*rate)}/><p className="goal-equivalent">{goalType==='income'?`${money(goal/rate)} portfolio target`:`${money(goal)} annual income`} at a {withdrawalRate}% withdrawal rate.</p><small>Temporary what-if · doesn't change saved paths</small></div></div><div className="planner-status">{storageReady&&!user&&<Tour advanced={advanced} setAdvanced={setAdvanced}/>}<p role="status">{user?`Account: ${user.email} · `:''}{notice}</p></div><nav className="tabs" aria-label="Career paths">{paths.map((x,i)=><button key={i} aria-pressed={active===i} onClick={()=>{setActive(i);setSelectedIssue(null);}}>{x.name}</button>)}<button className="primary" disabled={paths.length>=4} onClick={createPath}>+ New path</button><button disabled={paths.length>=4} onClick={()=>{setPaths([...paths,{...structuredClone(p),name:p.name+' copy'}]);setActive(paths.length);}}>+ Duplicate path</button></nav><div className="workspace" key={user?.id??'guest'}><aside><div className="section-head"><h2>Your path</h2><button disabled={paths.length===1} onClick={()=>{setPaths(paths.filter((_,i)=>i!==active));setActive(0);}}>Delete</button></div><button className="reset-path" onClick={resetPath}>Reset path</button><label>Path name<input value={p.name} maxLength={60} onChange={e=>update('name',e.target.value)}/></label><div className="fields"><Field label="Starting age" min={1} max={99} value={p.age} onChange={age=>{
 const adjusted=paths.some(x=>x.retirementAge<age);
 setPaths(changeStartingAge(paths,age));setSelectedIssue(null);
 setNotice(adjusted?'Starting age updated for all paths. Earlier retirement ages were moved to the starting age.':'Starting age updated for all paths.');
 }}/><Field label="Starting salary" value={p.salary} onChange={v=>update('salary',v)}/><Field label="Retirement age" value={p.retirementAge} min={p.age} max={p.endAge} onChange={v=>update('retirementAge',v)}/>{advanced&&<><Field label="Annual raise %" value={p.raise} max={30} onChange={v=>update('raise',v)}/><Field label="Annual return %" value={p.returnRate} max={30} onChange={v=>update('returnRate',v)}/><Field label="Inflation %" value={p.inflation} max={20} onChange={v=>update('inflation',v)}/></>}</div>
{!advanced&&<>
{[['raise','Annual raise',[0,2,5]],['returnRate','Investment return',[4,6,8,10,12]]].map(([key,title,values])=><div key={key} className="preset"><h3>{title}</h3><div role="group" aria-label={title}>{values.map(v=><button key={v} aria-pressed={p[key]===v} onClick={()=>update(key,v)}>{v}%</button>)}</div>{!values.includes(p[key])&&<small>Custom · {p[key]}%</small>}</div>)}</>}
<div className="preset"><h3>Invest from each paycheck</h3>
<div role="group" aria-label="Share of gross salary invested"><button aria-pressed={automatic} onClick={()=>update('contributionRate','auto')}>Auto</button>{[0,5,10,15,20].map(n=><button key={n} aria-pressed={p.contributionRate===n} onClick={()=>update('contributionRate',n)}>{n}%</button>)}</div>
{advanced&&<Field label="Custom contribution (% of gross pay)" optional max={100} placeholder={automatic?'Auto · enter a rate to override':'e.g. 7.25'} value={automatic?null:p.contributionRate} onChange={rate=>update('contributionRate',rate)}/>}
<p className="tax-note"><b>{money(rows[0].contribution/12)}/month</b> · {money(rows[0].contribution)} in year one, before employer match.</p>
{p.contributionRate==null?<small>Using individual account settings. Pick a percentage to set your total contribution.</small>:<>{automatic?<small>Auto allocates the surplus after taxes, living costs and debt payments. {reserveOn&&`Emergency fund target · ${p.reserveMonths} months. `} See Investment accounts in Advanced mode for contribution priorities and limits.</small>:<small>{p.contributionRate}% of gross salary, adjusted for available cash. Changes with raises and promotions.</small>}<button className="restore-rate" onClick={()=>update('contributionRate',null)}>Use account settings</button></>}
</div>
{!advanced&&<><Field label="Starting investment balance ($)" max={100000000} value={Number(p.accounts.reduce((n,a)=>n+a.balance,0).toFixed(2))} onChange={amount=>update('accounts',allocateBalance(p.accounts,amount))}/><small>Total already invested at age {p.age}. Edits preserve your account proportions. An empty portfolio starts in the first account.</small></>}
<small>All paths start in {p.year} at age {p.age}. Projections run through age {p.endAge}.</small>
{(p.milestones.some(m=>m.age<p.age)||Object.keys(p.yearOverrides??{}).some(a=>Number(a)<p.age))&&<p className="tax-note">Earlier salary changes are outside this projection. The latest housing cost carries forward. Enter your current salary as the starting salary.</p>}
{(p.home?.enabled&&p.home.age<p.age||p.familyEvents?.some(e=>e.startAge<p.age))&&<p className="tax-note">Earlier life events only include costs still active at your starting age.</p>}
<label>State of employment<select value={p.state??'Washington'} onChange={e=>replacePath(changeBudget(p,e.target.value))}>{Object.keys(states).map(name=><option key={name}>{name}</option>)}</select></label>
<section className="expense-summary">
 <h3>Monthly living costs <b>{money(first.recurring/12)}</b></h3>
 <small>{p.useMedian?(p.state??'Washington')+' · Median base budget':'Custom budget · '+(p.state??'Washington')+' median '+money(totalCosts(medianCosts))}</small>
 {!advanced&&<dl>{Object.entries(firstCosts).map(([name,value])=><div key={name}><dt>{name==='Housing'?(p.home?.enabled&&p.home.age<=p.age?'Home costs':'Rent'):name}</dt><dd>{money(value)}</dd></div>)}</dl>}
 <small>Includes first-year housing and family changes. Excludes one-time costs, taxes and debt payments. Base estimate for one adult. <a href="https://www.epi.org/resources/budget/" target="_blank" rel="noopener noreferrer">EPI 2026</a> · 2025 dollars.</small>
 {!p.useMedian?<button onClick={()=>replacePath(changeBudget(p,p.state,true))}>Use state median</button>:p.customExpenses?<button onClick={()=>replacePath(changeBudget(p,p.state,false))}>Restore custom costs</button>:null}
</section>
<div className="tax-note">First-year taxes <b>{money(rows[0].taxPaid)}</b><br/>State income tax {money(rows[0].statePaid)}<br/>Federal &amp; FICA {money(rows[0].taxPaid-rows[0].statePaid)}</div>
<small>Single filer living and working in the same state. Approximate 2026 state and 2027 federal schedules adjusted for inflation. Excludes credits, phaseouts, local taxes and state payroll premiums.</small>
{advanced&&<Field label="Withdrawal rate %" value={withdrawalRate} min={0.1} max={20} onChange={changeRate}/>}{advanced&&<article id="advanced-editor" className="advanced-editor"><p className="eyebrow">ADVANCED MODE</p><h2>Fine-tune individual years</h2><p>Add a one-time taxable bonus or change base salary. Bonuses do not carry forward. Each salary override becomes the salary base for subsequent raises, until another milestone or override. Clear an entry to use the normal projection.</p><div className="year-editor">{rows.filter(r=>r.age<p.retirementAge).map(r=><div key={r.age}><Field optional label={r.year+' · age '+r.age} placeholder={String(Math.round(r.salary))} value={p.yearOverrides?.[r.age]} onChange={v=>{const next={...p.yearOverrides};if(v===null)delete next[r.age];else next[r.age]=v;update('yearOverrides',next);}}/><Field optional label={'Bonus · '+r.year} placeholder="0" value={p.bonuses?.[r.age]} onChange={v=>{
 const next={...p.bonuses};
 if(v===null)delete next[r.age];else next[r.age]=v;
 update('bonuses',next);
}}/></div>)}</div><small>Turning Advanced mode off hides this editor; your overrides remain active and are included when saving or duplicating paths.</small></article>}<details id="career"><summary>Career milestones ({p.milestones.length})</summary>
<small>Add a promotion or job change. Raises continue from the new salary.</small>
{p.milestones.map((m,i)=><div className="mini" key={i}>
<label>Role<input value={m.title} onChange={e=>update('milestones',p.milestones.map((x,j)=>i===j?{...x,title:e.target.value}:x))}/></label>
<label>Year and age<select value={m.age} onChange={e=>update('milestones',p.milestones.map((x,j)=>i===j?{...x,age:Number(e.target.value)}:x))}>
{m.age<p.age&&<option value={m.age}>Age {m.age} · before start</option>}{rows.filter(r=>r.age===m.age||availableYears.includes(r)).map(r=><option key={r.age} value={r.age}>{r.year} · age {r.age}</option>)}</select></label>
<Field label="New annual salary" value={m.salary} onChange={salary=>update('milestones',p.milestones.map((x,j)=>i===j?{...x,salary}:x))}/>
{p.home?.enabled&&m.age===p.home.age?<small>Home purchase sets housing this year.</small>:
<Field optional label={p.home?.enabled&&m.age>p.home.age?"Monthly homeowner cost · today's $":"Monthly rent · today's $"} placeholder="Keep previous amount" value={m.housing} onChange={housing=>update('milestones',p.milestones.map((x,j)=>i===j?{...x,housing}:x))}/>}

{m.age>=p.retirementAge&&<p>After retirement starts. Choose an earlier year.</p>}
{p.yearOverrides?.[m.age]!=null&&<p>Advanced salary override applies this year.</p>}
<button onClick={()=>update('milestones',p.milestones.filter((_,j)=>j!==i))}>Remove</button></div>)}
<button disabled={!nextYear} onClick={()=>update('milestones',[...p.milestones,{age:nextYear.age,title:'New role',salary:Math.round(nextYear.salary)}])}>+ Add milestone</button></details>
{advanced?<><details id="living" open><summary>Monthly living expenses</summary><small>Editing a cost switches this path to a custom budget that stays fixed when you change states.</small>{Object.entries(p.expenses).map(([k,v])=><Field key={k} label={k==='Housing'?'Base rent before moves or purchase':k} value={v} onChange={n=>replacePath({...p,useMedian:false,customExpenses:undefined,expenses:{...p.expenses,[k]:n}})}/>)}</details><details id="investing"><summary>Investment accounts</summary><p className="tax-note">Disabled accounts keep their balances and growth but receive no new deposits.</p>
{automatic?<section><h3>Auto priority order</h3>
<PriorityList key={active} path={p} update={update} configureReserve={configureReserve}/>
<section className="expense-summary">
 <h3>Emergency fund <b>{money(first.reserveTarget)}</b></h3>
 <Field label="Months of living costs" min={0} max={120} value={reserveOn?p.reserveMonths:0} onChange={configureReserve}/>
 <Field label="Cash already saved ($)" value={p.startingReserve??0} onChange={n=>update('startingReserve',n)}/>
 <small>{reserveOn?'First-year cash target shown above.':'Enter months to enable this priority.'} Auto tops up cash for recurring living costs, including housing and family expenses. Excludes upfront costs and debt payments. Cash earns 3% annually on the balance left after withdrawals, before new deposits. When enabled, it covers living costs and minimum debt payments that income and retirement withdrawals cannot cover. After a withdrawal, Auto refills the fund before investing, regardless of priority order.</small>
</section>
<small>2027 employee limits start at $25,500 for both 401(k) steps combined, $7,500 for Roth IRA and $4,500 for a self-only HSA. Future limits scale with inflation. Assumes eligibility, no catch-up contributions and a dollar-for-dollar match up to the selected percentage. Unallocated money stays in cash flow.</small>
</section>:p.contributionRate!=null&&<p className="tax-note">Your {p.contributionRate}% rate sets the total. Account settings determine the split. If all weights are zero, the first enabled account receives the total.</p>}
{p.accounts.map((a,i)=><div className="mini" key={i}><h3>{a.name}</h3>
<label className="check-label"><input type="checkbox" checked={!a.disabled} onChange={e=>update('accounts',p.accounts.map((x,j)=>i===j?{...x,disabled:!e.target.checked}:x))}/>Enable {a.name} contributions</label>{[['balance','Starting balance'],['percent','Gross salary %'],['annual','Fixed annual contribution'],['match','Employer match %']].filter(([k])=>k==='balance'||(!a.disabled&&(!automatic||k==='match'&&a.name==='401(k)'))).map(([k,l])=><Field key={k} label={l} value={a[k]} max={k==='percent'||k==='match'?100:10000000} onChange={v=>update('accounts',p.accounts.map((x,j)=>i===j?{...x,[k]:v}:x))}/>)}</div>)}</details><details id="house"><summary>Home purchase</summary><label className="check-label"><input type="checkbox" checked={p.home?.enabled??false} onChange={e=>update('home',{age:Math.min(p.endAge,Math.max(p.age,35)),upfront:60000,monthly:2200,...p.home,enabled:e.target.checked})}/> Plan to buy a home</label>{p.home?.enabled&&<><Field label="Purchase at age" value={p.home.age} min={p.age} max={p.endAge} onChange={v=>update('home',{...p.home,age:v})}/><Field label="Upfront cost · today's dollars" value={p.home.upfront} onChange={v=>update('home',{...p.home,upfront:v})}/><Field label="Monthly housing · today's dollars" value={p.home.monthly} onChange={v=>update('home',{...p.home,monthly:v})}/><small>Rent stops in the purchase year. Later milestones can change homeowner costs. Include your mortgage payment, taxes, insurance and upkeep. Upfront cost is charged to that year's cash flow; unfunded amounts are flagged. No mortgage balance or home equity is modeled.</small></>}</details><details id="family"><summary>Children &amp; family expenses</summary>{(p.familyEvents??[]).map((event,i)=>{const edit=changes=>update('familyEvents',p.familyEvents.map((x,j)=>i===j?{...x,...changes}:x));return <div className="mini" key={i}><label>Event name<input value={event.name} onChange={e=>edit({name:e.target.value})}/></label><Field label="Start at your age" value={event.startAge} min={p.age} max={p.endAge} onChange={v=>edit({startAge:v,endAge:Math.max(v,event.endAge??v)})}/><Field label="Extra monthly cost · today's dollars" value={event.monthly} onChange={v=>edit({monthly:v})}/><label className="check-label"><input type="checkbox" checked={event.ongoing} onChange={e=>edit({ongoing:e.target.checked})}/> Ongoing expense</label>{!event.ongoing&&<Field label="End at your age (inclusive)" value={event.endAge} min={event.startAge} max={p.endAge} onChange={v=>edit({endAge:v})}/>}<button onClick={()=>update('familyEvents',p.familyEvents.filter((_,j)=>i!==j))}>Remove event</button></div>})}<button onClick={()=>update('familyEvents',[...(p.familyEvents??[]),{name:'Family expense',startAge:Math.min(p.endAge,Math.max(p.age,30)),endAge:Math.min(p.endAge,Math.max(p.age,48)),monthly:500,ongoing:true}])}>+ Add family event</button><p><small>Combine ongoing family costs with temporary expenses such as childcare. Overlapping events add together and increase with inflation.</small></p></details><details id="loans">
 <summary>Debts ({p.loans.length})</summary>
 <p className="tax-note">Enter current balances and fixed monthly minimums. Interest accrues monthly. New purchases and fees are excluded.</p>
 {p.loans.map((loan,i)=>{
   const edit=(key,value)=>update('loans',p.loans.map((item,j)=>i===j?{...item,[key]:value}:item));
   return <div className="mini" key={i} role="group" aria-label={loan.name||'Debt '+(i+1)}>
     <label>Debt name<input maxLength={60} value={loan.name} onChange={e=>edit('name',e.target.value)}/></label>
     <Field label="Current balance ($)" value={loan.balance} onChange={v=>edit('balance',v)}/>
     <Field label="APR (%)" max={100} value={loan.apr} onChange={v=>edit('apr',v)}/>
     <Field label="Monthly minimum ($)" value={loan.minimum} onChange={v=>edit('minimum',v)}/>
     {loan.balance>0&&loan.minimum<=loan.balance*loan.apr/1200&&<p className="tax-note">The minimum alone won’t reduce this balance. Increase the payment or add extra funds below.</p>}
     <button type="button" onClick={()=>update('loans',p.loans.filter((_,j)=>i!==j))}>Remove debt</button>
   </div>;
 })}
 <label>Add debt<select value="" disabled={p.loans.length>=100} onChange={e=>update('loans',[...p.loans,{name:e.target.value,balance:0,apr:0,minimum:0}])}>
   <option value="" disabled>Choose a debt type…</option>
   {['Credit card','Auto loan','Personal loan','Student loan','Medical debt','Other debt'].map(name=><option key={name}>{name}</option>)}
 </select></label>
 {p.loans.length>0&&<>
   <Field label="Extra monthly payment across all debts ($)" value={p.extraLoan} onChange={v=>update('extraLoan',v)}/>
   {p.loans.length>1&&<label>Apply extra payments to<select value={p.loanStrategy??'avalanche'} onChange={e=>update('loanStrategy',e.target.value)}>
    <option value="avalanche">Highest APR first</option><option value="snowball">Smallest balance first</option>
   </select></label>}
   <p className="tax-note">After living costs, available income or retirement withdrawals cover minimums in list order, {automatic?'then extra payments before investing any surplus.':'then planned savings, then extra payments.'}</p>
 </>}
</details></>:<p className="tax-note">Use Advanced mode to customize living costs, individual accounts, home purchases, family expenses and debts.</p>}</aside><section className="results"><div className="stats"><article><p>Portfolio at retirement year-end</p><strong>{money(retirement.investments)}</strong><small>Age {retirement.age} · projected</small></article><article><p>Retirement goal progress</p><strong>{retirement.progress.toFixed(0)}<span>%</span></strong><small>{reach?`Goal first reached at age ${reach.age}`:'Goal not reached in this projection'}</small></article><article><p>Debt at retirement year-end</p><strong>{money(retirement.debt)}</strong><small>Across all debts</small></article></div><article className="chart-card"><div className="section-head"><div><p className="eyebrow">THE LONG VIEW</p><h2>Small choices. Lasting impact.</h2></div></div><div className="segments">{[['investments','Portfolio'],['salary','Salary'],['contribution','Contributions'],['debt','Debt']].map(([key,label])=><button key={key} aria-pressed={metric===key} onClick={()=>setMetric(key)}>{label}</button>)}</div><svg viewBox="0 0 800 310" role="img" aria-label={`${metric} projection for all paths; detailed values in table below`}>{ticks.map(n=>n/max).map(f=><g key={f}><line x1="75" x2="780" y1={260-f*230} y2={260-f*230} stroke="#e8edf4"/><text x="65" y={264-f*230} textAnchor="end" fontSize="11" fill="#7a8496">{tick.format(max*f)}</text></g>)}{series.map((rs,i)=>{const point=(r,j)=>`${75+j/(rs.length-1)*700},${260-r[metric]/max*230}`;const split=rs.findIndex(r=>r.age>=paths[i].retirementAge);return <g key={i} fill="none" stroke={colors[i]} strokeWidth="3"><polyline points={rs.slice(0,split+1).map(point).join(' ')}/><polyline strokeDasharray="6 5" points={rs.slice(split).map((r,j)=>point(r,j+split)).join(' ')}/></g>})}<text x="75" y="294" fill="#7a8496" fontSize="12">Age {p.age}</text><text x="730" y="294" fill="#7a8496" fontSize="12">Age {p.endAge}</text></svg><div className="legend">{paths.map((x,i)=><span key={i}><i style={{background:colors[i]}}/>{x.name}</span>)}</div><small>Dashed lines show retirement. Values are future dollars; contributions are added at year-end.</small></article><article className="table-card"><h2>The year-by-year picture</h2><p>Selected path: {p.name}. Compare against {paths[0].name}.</p>{issue&&<div className="year-alert" id="year-alert">
 <div aria-live="polite"><strong>⚑ {issues.length} potential {issues.length===1?'issue':'issues'} · {issue.year} (age {issue.age})</strong>
 <p>{issue.shortfall<1?'Less than $1':money(issue.shortfall)} short of planned spending, savings and minimum payments. {shortfallHint(issue,p.retirementAge)}</p></div>
 <div className="issue-actions"><button onClick={()=>jumpTo(issue)}>Jump to {issue.year}</button>
 {issues.length>1&&<><button onClick={()=>jumpTo(issues[(Math.max(0,issueIndex)+issues.length-1)%issues.length])}>Previous</button>
 <button onClick={()=>jumpTo(issues[(Math.max(0,issueIndex)+1)%issues.length])}>Next issue</button></>}</div></div>}
 <div className="table-scroll" key={active}><table><thead><tr>{['Year (age)','Role','Salary','Bonus','Est. tax','Invested','Portfolio','Difference¹',...(reserveOn||p.startingReserve?['Cash added','Cash used','Cash interest','Emergency fund']:[]),'Debt','Living costs','Rent','Home costs','Home upfront','Family costs','Cash flow'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=>{const base=series[0][i][metric],diff=base?(r[metric]/base-1)*100:null;return <tr key={r.age} id={'projection-'+r.age} tabIndex={-1} className={r.shortfall>=0.005?(issueIndex>=0&&selectedIssue===r.age?'flagged current-issue':'flagged'):''}><td>{r.shortfall>=0.005&&<button className="year-flag" aria-label={'Show issue for '+r.year} onClick={()=>jumpTo(r)}>⚑</button>}{r.year} ({r.age})</td><td>{r.title}</td><td>{money(r.salary)}</td><td>{money(r.bonus)}</td><td>{money(r.taxPaid)}</td><td>{money(r.contribution)}</td><td>{money(r.investments)}</td><td style={{color:diff>=0?'#168365':'#b44444'}}>{diff===null?'—':`${diff>=0?'+':''}${diff.toFixed(1)}%`}</td>{(reserveOn||!!p.startingReserve)&&<><td>{money(r.reserveDeposit)}</td><td>{money(r.reserveUsed)}</td><td>{money(r.reserveInterest)}</td><td>{money(r.reserve)}</td></>}<td>{money(r.debt)}</td><td>{money(r.expenses)}</td><td>{money(r.rent)}</td><td>{money(r.ownerCost)}</td><td>{money(r.homeUpfront)}</td><td>{money(r.familyCost)}</td><td>{money(r.cash)} {r.shortfall>=0.005&&<span tabIndex={0} className="warning" title={`Unfunded expenses, contributions or debt minimums: ${money(r.shortfall)}`} aria-label={`Shortfall ${money(r.shortfall)}`}>⚑</span>}</td></tr>})}</tbody></table></div><small>¹ Difference in the selected chart metric. Zero baseline shown as —. Living costs include rent, homeowner costs, upfront purchases and family costs. Amounts are annual.</small></article><AccountGrowth key={active+"-"+p.retirementAge} rows={rows} path={p.name} retirement={retirement}/><p className="disclaimer">Illustrative prototype using estimated federal, state and payroll taxes and {withdrawalRate}% initial retirement withdrawals, then inflation-adjusted amounts. {user?'Save to account stores your paths in Supabase. Saved paths load automatically when you sign in.':'Sign in to save paths across devices; guest saves stay on this browser.'} Retirement goal and withdrawal rate remain temporary what-if settings. Saving replaces the account’s saved set of paths; if using multiple devices, load the latest plans before editing.</p></section></div></main></>;
}
