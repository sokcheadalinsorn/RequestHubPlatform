'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { categories, keys, type Ticket } from '@/lib/hub'

const paths: Record<string,string> = {
  logo:'M5 4h10l4 4v12H5z M14 4v5h5 M8 12h8m-8 4h6',
  grid:'M3 3h7v7H3z m11 0h7v7h-7z M3 14h7v7H3z m11 0h7v7h-7z',
  file:'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6',
  box:'M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5m-9 5v10 M7.5 4.5l9 5',
  forms:'M8 4H5v17h14V4h-3 M8 2h8v5H8z M8 11h8m-8 4h8',
  users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M22 21v-2a4 4 0 0 0-3-4m-2-12a4 4 0 0 1 0 8',
  chart:'M3 3v18h18 M8 16v-4m5 4V8m5 8V5',
  bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0',
  chevron:'m6 9 6 6 6-6', right:'m9 6 6 6-6 6', arrow:'M4 12h16m-6-6 6 6-6 6',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z M12 6v6l4 2',
  check:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z m-14 0 3 3 5-6',
  rejected:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z m-13-3 6 6m0-6-6 6',
  complete:'m3 12 5 5 10-10m-6 9 2 2 8-9',
  calendar:'M3 5h18v16H3z M7 3v4m10-4v4M3 10h18',
  archive:'M3 3h18v5H3z M5 8v13h14V8m-9 4h4',
  copy:'M8 8h13v13H8z M16 5V3H3v13h2',
  eye:'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  plus:'M12 5v14M5 12h14', menu:'M4 6h16M4 12h16M4 18h16', x:'m6 6 12 12M18 6 6 18',
  search:'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0zm-1 5 5 5',
  alert:'M12 3 2 21h20z M12 9v5m0 3v.1', edit:'m4 16 12-12 4 4L8 20H4z m9-9 4 4',
  trash:'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  exit:'M10 4H4v16h6m4-4 4-4-4-4m-5 4h12',
  swap:'M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4',
}
export function Icon({name,size=19}:{name:string;size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d={paths[name] ?? paths.file}/></svg>
}
export const panel='rounded-xl border border-[#e3e9f2] bg-white shadow-[0_2px_4px_#11275205]'
export const btn='inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#dce4ef] bg-white px-4 text-sm font-semibold text-[#253750] hover:bg-slate-50 disabled:opacity-50'
export const primary='inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#225bd8] px-4 text-sm font-semibold text-white hover:bg-[#1745af] disabled:opacity-50'
export const input='min-h-11 w-full rounded-lg border border-[#dce4ef] bg-white px-3 py-2 text-sm text-[#14243c] placeholder:text-[#596a82]'
export const subtle='text-[#52647e]'
export const colors=['#2563eb','#7654d9','#0b967d','#e79736']
const colorClasses=['bg-blue-50 text-blue-700','bg-violet-50 text-violet-700','bg-teal-50 text-teal-800','bg-orange-50 text-orange-800']
const statusClasses:Record<string,string>={Pending:'bg-amber-50 text-amber-800',Approved:'bg-emerald-50 text-emerald-800',Rejected:'bg-rose-50 text-rose-800',Completed:'bg-blue-50 text-blue-800',Available:'bg-emerald-50 text-emerald-800','Low stock':'bg-orange-50 text-orange-800','Out of stock':'bg-rose-50 text-rose-800'}
export const fmt=(s:string)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(s))
export function Badge({value}:{value:string}) { return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${statusClasses[value] ?? 'bg-slate-100 text-slate-700'}`}><i className="size-1.5 rounded-full bg-current"/>{value}</span> }
export function Tile({name,tone=0,size=19}:{name:string;tone?:number;size?:number}) {return <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${colorClasses[tone] ?? 'bg-rose-50 text-rose-700'}`}><Icon name={name} size={size}/></span>}
export function Metrics({items}:{items:{label:string;value:number;icon:string;tone:number;note:string}[]}) {
  return <div className={`grid grid-cols-2 gap-3 xl:gap-4 ${items.length===5?'sm:grid-cols-3 min-[900px]:grid-cols-5':'md:grid-cols-4'}`}>{items.map(m=><div key={m.label} className={`${panel} p-3.5 xl:p-[18px]`}><div className="flex items-center justify-between gap-1.5"><span className="text-sm font-semibold text-[#465a75]">{m.label}</span><Tile name={m.icon} tone={m.tone} size={18}/></div><div className="mt-2 text-[30px] leading-tight font-bold tracking-[-.04em] tabular-nums">{m.value.toLocaleString()}</div><div className={`mt-1 text-sm ${subtle}`}>{m.note}</div></div>)}</div>
}
export function Field({label,children}:{label:string;children:ReactNode}) {return <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-[#334760]">{label}{children}</label>}
export function Dialog({title,close,children}:{title:string;close:()=>void;children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const el=ref.current;el?.showModal();return ()=>el?.close()},[])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget) close()}} className="m-auto max-h-[90dvh] w-[min(94vw,620px)] rounded-2xl border border-slate-200 bg-white p-0 text-[#14243c] shadow-2xl backdrop:bg-[#102444]/45"><div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-3"><h2 id="dialog-title" className="text-lg font-bold">{title}</h2><button type="button" aria-label="Close dialog" className="grid size-11 place-items-center rounded-lg hover:bg-slate-100" onClick={close}><Icon name="x"/></button></div><div className="p-6">{children}</div></dialog>
}
export function Table({head,children,empty}:{head:string[];children:ReactNode;empty?:string}) {
  return <div className="overflow-x-auto"><table className="w-full min-w-max text-left text-sm"><thead className="border-y border-[#e8edf5] bg-[#f7f9fd] text-[#50637d]"><tr>{head.map((h,i)=><th key={i} className="px-5 py-3 font-semibold">{h}</th>)}</tr></thead><tbody className="divide-y divide-[#edf1f6]">{children}</tbody></table>{empty&&<div className="p-10 text-center text-sm text-[#52647e]">{empty}</div>}</div>
}
export function Charts({list,period,setPeriod,now}:{list:Ticket[];period:number;setPeriod:(n:number)=>void;now:string}) {
  const day=86400000, today=Math.floor(new Date(now).getTime()/day)*day, span=period/6
  const groups=Array.from({length:6},(_,i)=>{
    const end=today+day-(5-i)*span*day, start=end-span*day
    return {label:new Intl.DateTimeFormat('en',{month:'short',day:'numeric',timeZone:'UTC'}).format(start),count:list.filter(r=>{const t=Date.parse(r.createdAt);return t>=start&&t<end}).length}
  })
  const max=Math.max(4,Math.ceil(Math.max(...groups.map(g=>g.count))/4)*4)
  const points=groups.map((g,i)=>[44+i*108,150-125*g.count/max])
  const line=points.reduce((s,[x,y],i)=>i?`${s} C ${x-54} ${points[i-1][1]}, ${x-54} ${y}, ${x} ${y}`:`M ${x} ${y}`,'')
  const range=list.filter(r=>Date.parse(r.createdAt)>=today+day-period*day&&Date.parse(r.createdAt)<today+day)
  const mix=keys.map((key,i)=>({key,count:range.filter(r=>r.category===key).length,color:colors[i]}))
  let offset=0
  return <div className="grid gap-4 min-[900px]:grid-cols-[1.6fr_1fr] xl:grid-cols-[1.95fr_1fr]">
    <section className={`${panel} min-w-0 p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-base font-bold">Request activity</h2><p className={`mt-1 text-sm ${subtle}`}>Submission volume over time</p></div><select aria-label="Activity date range" className={`${input} !w-auto`} value={period} onChange={e=>setPeriod(+e.target.value)}><option value={42}>Last 6 weeks</option><option value={84}>Last 12 weeks</option></select></div>
      <svg className="mt-4 block h-auto w-full" viewBox="0 0 608 179" role="img" aria-label={`Request activity: ${groups.map(g=>`${g.label}: ${g.count}`).join(', ')}`}>
        <defs><linearGradient id="area" x2="0%" y2="100%"><stop offset="0%" stopColor="#d6e6ff"/><stop offset="100%" stopColor="#f4f8ff"/></linearGradient></defs>
        {[0,1,2,3,4].map(i=><g key={i}><line x1="44" x2="584" y1={150-i*31.25} y2={150-i*31.25} stroke="#e8edf5" strokeDasharray={i?'4 4':undefined}/><text x="25" y={154-i*31.25} textAnchor="end" fill="#52647e" fontSize="12">{max*i/4}</text></g>)}
        <path d={`${line} L 584 150 L 44 150 Z`} fill="url(#area)"/><path d={line} fill="none" stroke="#285fdc" strokeWidth="3"/>
        {points.map(([x,y],i)=><g key={x}><circle cx={x} cy={y} r="4" fill="white" stroke="#285fdc" strokeWidth="2"><title>{groups[i].count} requests</title></circle><text x={x} y="174" textAnchor={i===5?'end':i===0?'start':'middle'} fill="#52647e" fontSize="12">{groups[i].label}</text></g>)}
      </svg>
    </section>
    <section className={`${panel} p-5`}><h2 className="text-base font-bold">Requests by category</h2><p className={`mt-1 text-sm ${subtle}`}>Distribution across all request types</p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-5 sm:max-[899px]:flex-nowrap xl:flex-nowrap xl:justify-start">
        <svg className="size-[130px] shrink-0" viewBox="0 0 140 140" role="img" aria-label={`${range.length} requests in selected period`}><circle cx="70" cy="70" r="54" fill="none" stroke="#edf2fa" strokeWidth="15"/>{mix.map(m=>{const length=range.length?m.count/range.length*339.292:0;const start=offset;offset+=length;return length>0&&<circle key={m.key} cx="70" cy="70" r="54" fill="none" stroke={m.color} strokeWidth="15" strokeDasharray={`${Math.max(0,length-3)} ${339.292}`} strokeDashoffset={-start} transform="rotate(-90 70 70)"/>})}<text x="70" y="70" textAnchor="middle" fill="#14243c" fontSize="28" fontWeight="700">{range.length}</text><text x="70" y="89" textAnchor="middle" fill="#52647e" fontSize="12">Requests</text></svg>
        <div className="grid min-w-[118px] flex-1 gap-3">{mix.map(m=><div className="flex min-w-0 items-center gap-2 text-sm" key={m.key}><i className="size-2 shrink-0 rounded-full" style={{backgroundColor:m.color}}/><span className="flex-1 text-[#425773]">{categories[m.key].name.replace(' Request','').replace('Archived File','Archived Files')}</span><strong>{m.count}</strong></div>)}</div>
      </div>
    </section>
  </div>
}
export function BannerArt(){return <svg viewBox="0 0 330 145" className="pointer-events-none absolute right-0 top-0 hidden h-full w-auto md:block" aria-hidden="true">
  <defs><pattern id="dashes" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#a8c5ff" opacity=".5"/></pattern><linearGradient id="doc" x2="100%" y2="100%"><stop stopColor="#eef5ff"/><stop offset="1" stopColor="#9dc1ff"/></linearGradient></defs>
  <circle cx="232" cy="83" r="122" fill="#6294ff" opacity=".15"/><circle cx="232" cy="83" r="91" fill="#87b0ff" opacity=".14"/><circle cx="232" cy="83" r="62" fill="#b3ceff" opacity=".14"/><path fill="url(#dashes)" d="M20 17h84v110H20zm250 0h52v110h-52z"/>
  <g transform="translate(158 23) rotate(-10 48 54)"><rect x="9" y="8" width="79" height="98" rx="12" fill="#719cff"/><rect width="79" height="98" rx="12" fill="url(#doc)"/><rect x="15" y="17" width="20" height="19" rx="5" fill="#3472eb"/><path d="m20 27 4 4 6-7" stroke="white" strokeWidth="2" fill="none"/><path d="M15 49h47m-47 12h47m-47 12h35" stroke="#5787de" strokeWidth="4" strokeLinecap="round"/></g>
  <g transform="translate(230 65) rotate(12 25 28)"><rect width="54" height="51" rx="12" fill="#edf4ff"/><path d="M13 18h28v20H13zm0 0 14-8 14 8m-14 0v20" stroke="#2e66d6" strokeWidth="2" fill="none" strokeLinejoin="round"/></g>
  <path d="M127 44h12m-6-6v12m158 68h10m-5-5v10" stroke="#c1d6ff" strokeWidth="2" strokeLinecap="round"/>
</svg>}
