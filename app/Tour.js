'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';

const key='pathwise.tour.v1';
const steps=[
 ['.goal','Set your retirement goal','Choose annual income or a total portfolio target. Enter an amount in today’s dollars. Switching views converts the same goal.'],
 ['.fields','Enter your salary','Set your starting age for all paths, gross annual salary and retirement age. Press Enter or leave a field to update the projection.'],
 ['.preset','Choose your assumptions','Choose a raise, return and state. Pick a paycheck percentage or choose Auto to invest each year’s surplus after expenses and debt payments.'],
 ['.mode-toggle','Explore Advanced mode','This switch reveals detailed settings. The next steps open them for you. You can change the withdrawal rate in the sidebar.'],
 ['#advanced-editor','Adjust a specific year','Enter a salary for a year to override a milestone. Later raises use that salary until the next change. Clear the override to undo it.'],
 ['#living','Monthly living expenses','Enter monthly costs by category. The projection increases them each year with inflation.'],
 ['#career','Career milestones','In either mode, add a promotion or job change with a role, year and new salary. Duplicate your path to compare different timelines.'],
 ['#investing','Investment accounts','Set starting balances and contributions for each account. Use a percentage of gross pay, a fixed yearly amount, or both. Add employer matching where applicable.'],
 ['#house','Home purchase','Turn on the purchase option and choose an age. The upfront cost applies once and the new monthly cost replaces your housing expense.'],
 ['#family','Children and family','Add a named monthly expense. Leave it ongoing or uncheck Ongoing expense to set the last age it applies.'],
 ['#loans','Debts','Add credit cards or loans, enter each balance, APR and monthly minimum, then choose which debt gets extra payments first.'],
 ['.chart-card','Compare your paths','Switch between portfolio, salary, contributions and debt. Dashed lines show retirement. Scroll down for annual figures and orange shortfall flags.'],
 ['.actions','Keep your work','Save on this browser before leaving. Guest saves stay on this device. Use the avatar to sign in for separate account saves across devices.']
];
export default function Tour({advanced,setAdvanced}){
 const [step,setStep]=useState(-1);
 const original=useRef(null),panel=useRef(null),trigger=useRef(null);
 function start(){
  original.current={advanced,y:window.scrollY,open:[...document.querySelectorAll('aside details')].map(d=>d.open)};
  setAdvanced(false);setStep(0);
 }
 useEffect(()=>{
  try{if(!localStorage.getItem(key)&&!localStorage.getItem('pathwise.prototype'))start();}catch{}
 },[]);
 function move(i){
  if(i>=steps.length||i<0){
   try{localStorage.setItem(key,'done');}catch{}
   setStep(-1);setAdvanced(original.current.advanced);
   return;
  }
  setAdvanced(i>=4);setStep(i);
 }
 useLayoutEffect(()=>{
  if(step<0){
   if(original.current){
    const prev=original.current;
    document.querySelectorAll('aside details').forEach((d,i)=>d.open=prev.open[i]??d.open);
    trigger.current?.focus({preventScroll:true});window.scrollTo(0,prev.y);
   }
   return;
  }
  const target=document.querySelector(steps[step][0]);
  if(!target)return;
  document.querySelectorAll('aside details').forEach(d=>d.open=d===target);
  target.classList.add('tour-focus');
  const box=panel.current;
  function place(){
   const gap=22, pad=14, width=document.documentElement.clientWidth, height=window.innerHeight;
   const w=box.offsetWidth,h=box.offsetHeight;
   const clamp=(value,limit)=>Math.max(pad,Math.min(value,limit-pad));
   const before=target.getBoundingClientRect();
   const right=width-before.right>=w+gap+pad;
   const left=before.left>=w+gap+pad;
   const beside=right||left;
   // Keep the start of long editors visible on narrow screens.
   const room=height-2*pad-(beside?0:h+gap);
   const visible=Math.min(before.height,room);
   const top=pad+(room-visible)/2;
   if(before.top<pad||before.top+visible>height-pad||(!beside&&before.bottom+h+gap>height-pad&&before.top<h+gap+pad)){
    window.scrollBy({top:before.top-top,behavior:'instant'});
   }
   const r=target.getBoundingClientRect();
   let x,y;
   if(beside){
    x=right?r.right+gap:r.left-w-gap;
    y=r.top+Math.min(r.height,height-2*pad)/2-h/2;
   }else{
    x=r.left+(r.width-w)/2;
    const above=r.top>=h+gap+pad && r.bottom+h+gap>height-pad;
    const anchor=target.querySelector('summary, h2');
    const edge=r.height>room&&anchor?anchor.getBoundingClientRect().bottom:r.bottom;
    y=above?r.top-h-gap:edge+gap;
   }
   box.style.left=clamp(x,width-w)+'px';
   box.style.top=clamp(y,height-h)+'px';
  }
  place();box.querySelector('.primary').focus({preventScroll:true});
  const observer=new ResizeObserver(place);
  observer.observe(box);observer.observe(target);
  window.addEventListener('resize',place);
  return ()=>{observer.disconnect();window.removeEventListener('resize',place);target.classList.remove('tour-focus');};
 },[step]);
 return <><button ref={trigger} onClick={start}>Take a tour</button>
 {step>=0&&<><div className="tour-shade" aria-hidden="true"/>
 <div className="tour-panel" ref={panel} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-copy"
 onKeyDown={e=>{
  if(e.key==='Escape')move(-1);
  if(e.key==='Tab'){
   const buttons=[...panel.current.querySelectorAll('button')];
   e.preventDefault();buttons[(buttons.indexOf(document.activeElement)+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
  }
 }}>
 <div aria-live="polite"><small>PATHWISE TOUR · {step+1} OF {steps.length}</small>
 <h2 id="tour-title">{steps[step][1]}</h2><p id="tour-copy">{steps[step][2]}</p></div>
 <div className="tour-controls"><button onClick={()=>move(-1)}>Skip tour</button>{step>0&&<button onClick={()=>move(step-1)}>Back</button>}<button className="primary" onClick={()=>move(step+1)}>{step===steps.length-1?'Finish':'Next'}</button></div>
 </div></>}
 </>;
}
