import {useRef,useState} from 'react';
import {movePriority,orderedPriorities} from '../lib/auto.mjs';

export default function PriorityList({path,update,configureReserve}){
 const list=useRef(null);
 const [drag,setDrag]=useState(null);
 const [announcement,announce]=useState('');
 const items=orderedPriorities(path.priorityOrder);
 const disabled=path.disabledSteps??[];
 function move(id,index){
   if(index<0||index>=items.length||items[index][0]===id)return;
   update('priorityOrder',movePriority(path.priorityOrder,id,index));
   announce(items.find(([key])=>key===id)[2]+' moved to priority '+(index+1));
 }
 function destination(y){
   const centers=Array.from(list.current.children,row=>{
     const rect=row.getBoundingClientRect();
     return rect.top+rect.height/2;
   });
   return centers.reduce((nearest,c,i)=>Math.abs(c-y)<Math.abs(centers[nearest]-y)?i:nearest,0);
 }
 return <>
  <small>Drag the handles or focus one and use ↑ or ↓. Auto funds enabled steps from top to bottom.</small>
  <ol className="priority-list" ref={list}>
   {items.map(([id,name,label],i)=>{
     const unavailable=!!path.accounts.find(a=>a.name===name)?.disabled;
     const enabled=!unavailable&&!disabled.includes(id)&&(id!=='reserve'||path.reserveMonths>0);
     return <li key={id} className={drag?.id===id?'moving':drag?.to===i?'destination':''}>
      <button type="button" className="grip" aria-label={'Move '+label+', priority '+(i+1)}
       aria-keyshortcuts="ArrowUp ArrowDown"
       onKeyDown={e=>{
         if(e.key==='Escape')setDrag(null);
         if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
         e.preventDefault();
         move(id,i+(e.key==='ArrowUp'?-1:1));
       }}
       onPointerDown={e=>{
         if(e.button!==0||!e.isPrimary)return;
         e.currentTarget.setPointerCapture(e.pointerId);
         setDrag({id,to:i,start:e.clientY,offset:0});
       }}
       onPointerMove={e=>{
         if(drag?.id!==id||!e.isPrimary)return;
         setDrag({...drag,to:destination(e.clientY),offset:e.clientY-drag.start});
       }}
       onPointerUp={e=>{
         if(drag?.id!==id||!e.isPrimary)return;
         setDrag(null);
         move(id,destination(e.clientY));
       }}
       onLostPointerCapture={()=>setDrag(null)}
       onPointerCancel={()=>setDrag(null)}>
       <svg width="16" height="22" viewBox="0 0 16 22" aria-hidden="true">
        {[5,11,17].map(y=><g key={y}><circle cx="5" cy={y} r="1.7"/><circle cx="11" cy={y} r="1.7"/></g>)}
       </svg>
      </button>
      <label className="check-label">
       <input type="checkbox" disabled={unavailable} checked={enabled}
        onChange={e=>id==='reserve'?configureReserve(e.target.checked?(path.reserveMonths||3):0):update('disabledSteps',e.target.checked?disabled.filter(x=>x!==id):[...disabled,id])}/>
       {i+1}. {label}
      </label>
      {drag?.id===id&&<span aria-hidden="true" className="priority-preview" style={{transform:'translateY('+drag.offset+'px)'}}>{drag.to+1}. {label}</span>}
     </li>;
   })}
  </ol>
  <button type="button" className="restore-rate" onClick={()=>{update('priorityOrder',null);announce('Default priority order restored.')}}>Restore default order</button>
  <small role="status">{announcement}</small>
  {items.some(([id],i)=>id==='brokerage'&&!disabled.includes(id)&&!path.accounts.find(a=>a.name==='Taxable')?.disabled&&i<items.length-1)&&<p className="tax-note">Brokerage takes all remaining cash. Steps below it receive no deposits.</p>}
 </>;
}
