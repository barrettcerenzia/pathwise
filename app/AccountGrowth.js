import {useState} from 'react';
import {axis,tick} from '../lib/controls.mjs';

const palette=['#006bdb','#8a49ce','#008571','#bf5c13'];
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
export default function AccountGrowth({rows,retirement,path}){
 const [age,setAge]=useState(retirement.age);
 const selected=rows.find(r=>r.age===age)??retirement;
 const ticks=axis(Math.max(0,...rows.flatMap(r=>r.accountRows.map(a=>a.balance))));
 const x=i=>94+620*i/(rows.length-1);
 const y=value=>234-210*value/ticks.at(-1);
 const cursor=x(rows.indexOf(selected));
 return <article className="chart-card balances">
  <p className="eyebrow">ACCOUNT GROWTH · {path}</p>
  <h2>Where your savings grow</h2>
  <svg viewBox="0 0 750 275" role="img" aria-label="Year-end investment balances by account. Select a year below for exact values.">
   {ticks.map(n=><g key={n}><line x1="94" x2="714" y1={y(n)} y2={y(n)} stroke="#e3eaf4"/><text x="82" y={y(n)+5} textAnchor="end">{tick.format(n)}</text></g>)}
   {[...new Set([0,Math.floor((rows.length-1)/2),rows.length-1])].map(i=><text key={i} x={x(i)} y="262" textAnchor="middle">{rows[i].year}</text>)}
   <line x1={cursor} x2={cursor} y1="16" y2="234" stroke="#667085" strokeDasharray="5 4"/>
   {selected.accountRows.map((a,i)=><g key={i} stroke={palette[i%4]}>
    <polyline fill="none" strokeWidth="3" points={rows.map((r,j)=>x(j)+','+y(r.accountRows[i].balance)).join(' ')}/>
    <circle cx={cursor} cy={y(a.balance)} r="5" fill="white" strokeWidth="3"/>
   </g>)}
  </svg>
  <label>Year-end balances · {selected.year} (age {selected.age})
   <input type="range" min={rows[0].age} max={rows.at(-1).age} value={selected.age} onChange={e=>setAge(Number(e.target.value))}/>
  </label>
  <div className="account-grid">{selected.accountRows.map((a,i)=><div key={i}>
    <b style={{color:palette[i%4]}}>{a.name==='Taxable'?'Taxable brokerage':a.name}</b>
    <strong>{usd.format(a.balance)}</strong>
    <small>Deposits {usd.format(a.deposit)}{a.match>0?' + '+usd.format(a.match)+' match':''}</small>
  </div>)}</div>
  {(selected.reserveTarget>0||selected.reserve>0)&&<section className="expense-summary">
   <h3>Emergency fund <b>{usd.format(selected.reserve)}</b></h3>
   {selected.reserveTarget>0&&<progress style={{width:'100%'}} aria-label="Emergency fund progress" max={selected.reserveTarget} value={Math.min(selected.reserve,selected.reserveTarget)}/>}
   <small>{selected.year} · Added {usd.format(selected.reserveDeposit)} · Used {usd.format(selected.reserveUsed)} · Interest (3%) {usd.format(selected.reserveInterest)}{selected.reserveTarget>0?' · Target '+usd.format(selected.reserveTarget):''} · Separate from investments</small>
   {selected.rebuilding&&<small>Auto will refill the fund before investing again.</small>}
  </section>}
  <p>Total invested <b>{usd.format(selected.investments)}</b></p>
  {selected.unallocated>0.005&&<p>{usd.format(selected.unallocated)} stayed in cash after contribution limits and disabled accounts.</p>}
 </article>;
}
