'use client'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { available, categories, defaults, keys, optional, options, roles, statuses, stockStatus, transitions, type Category, type Hub, type Material, type Person, type Setting, type Status, type Ticket } from '@/lib/hub'
import { Badge, BannerArt, btn, Charts, Dialog, Field, fmt, Icon, input, Metrics, panel, primary, subtle, Table, Tile } from './dashboard-ui'

const people: Person[]=[
  {id:'alex',name:'Alex Morgan',role:'Administrator',email:'alex@westbridge.example'},
  {id:'olivia',name:'Olivia Bennett',role:'Teacher',email:'olivia@westbridge.example'},
  {id:'james',name:'James Wilson',role:'Student',email:'james@westbridge.example'},
  {id:'sophia',name:'Sophia Patel',role:'Teacher',email:'sophia@westbridge.example'},
  {id:'noah',name:'Noah Chen',role:'Student',email:'noah@westbridge.example'},
  {id:'ava',name:'Ava Thompson',role:'Teacher',email:'ava@westbridge.example'},
]
const sampleStock: Material[]=[
  {id:'m1',code:'MAT-001',name:'A4 Copy Paper',category:'Stationery',stock:160,reserved:8,threshold:20},
  {id:'m2',code:'MAT-002',name:'Whiteboard Markers',category:'Classroom supplies',stock:12,reserved:4,threshold:10},
  {id:'m3',code:'MAT-003',name:'Portable Projector',category:'AV equipment',stock:4,reserved:0,threshold:1},
  {id:'m4',code:'MAT-004',name:'Laminating Pouches',category:'Stationery',stock:0,reserved:0,threshold:15},
  {id:'m5',code:'MAT-005',name:'Display Boards',category:'Event supplies',stock:32,reserved:0,threshold:8},
]
function sample(now:string):Hub {
  const counts=[13,19,15,26,22,33], queue:Ticket[]=[]
  const sampleKey:Category[]=['material','event','archive','copying','material','material','event','copying','archive','material']
  for (let w=5;w>=0;w--) for(let n=0;n<counts[w];n++){
    const i=queue.length, category=sampleKey[i%10], status=i<5?(['Pending','Approved','Completed','Rejected','Pending'] as const)[i]:i===5||i===9?'Approved':i<22?'Pending':i<84?(category==='material'?'Completed':'Approved'):i<97?'Rejected':'Completed'
    const requester=people[i%5+1].name, createdAt=new Date(Date.parse(now)-((5-w)*7+6*Math.floor(n/Math.max(1,counts[w]/6))/6)*86400000-i*1000).toISOString()
    const material=i===4||i===9?'m2':'m1', quantity=i===9?4:8
    const values=category==='material' ? {'Requester name':requester,'Department / Class':'Academic Services',Material:sampleStock.find(m=>m.id===material)!.name,Quantity:String(quantity),'Purpose of request':'Classroom supplies for the upcoming assessment period.'} : category==='event' ? {'Event name':'Westbridge Open House','Event location':'Main Auditorium','Type of support required':'Venue setup'} : category==='archive' ? {'Request type':'OUT','File name or reference number':'REG-2024-018',Department:'Registrar'} : {'Document title':'Term assessment handouts','Number of pages':'6','Number of copies':'32','Printing type':'Black & white'}
    queue.push({id:`r${i}`,code:`RH-${1048-i}`,category,requester,status,createdAt,details:Object.fromEntries(Object.entries(values)),quantity:category==='material'?quantity:undefined,material:category==='material'?material:undefined})
  }
  return {person:people[0],requests:queue,materials:sampleStock,settings:defaults,people,history:sampleStock.map(m=>({id:`opening-${m.id}`,name:m.name,change:m.stock,reservedChange:m.reserved,reason:'Opening balance',createdAt:new Date(Date.parse(now)-43*86400000).toISOString()}))}
}
const adminNav=[['Overview','grid'],['Requests','file'],['Stock Management','box'],['Form Management','forms'],['User Management','users'],['Reports','chart']]
const portalNav=[['Overview','grid'],['Request Categories','forms'],['My Requests','file']]
type Modal={kind:'login'|'forgot'|'alerts'|'request'|'review'|'stock'|'remove'|'settings'|'person'|'history'; category?:Category; ticket?:Ticket; material?:Material; person?:Person; setting?:Setting}
const statusTones=[3,2,4,0]
const intro:Record<string,string>={
  Requests:'Search, review, and update submitted requests.', 'My Requests':'Track your submissions and see updates from the administration team.', 'Request Categories':'Choose the form that matches what you need.', 'Stock Management':'Monitor inventory, manage materials, and track stock movements.', 'Form Management':'Control form availability, descriptions, and field labels.', 'User Management':'Manage school accounts and assign access roles.', Reports:'Review request statistics and export operational data.',
}
const cells='px-5 py-3'
const rowBtn='inline-grid size-11 place-items-center rounded-lg text-[#506582] hover:bg-blue-50 hover:text-blue-700'
function initials(name:string) {return name.split(' ').slice(0,2).map(x=>x[0]).join('')}
async function remote(body?:Record<string,unknown>) {
  const res=await fetch('/hub-data',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined)
  const result=await res.json()
  if (!res.ok) throw new Error(result.error ?? 'Something went wrong.')
  return result
}
function download(name:string, rows:(string|number)[][]) {
  const csv=rows.map(row=>row.map(value=>{const s=String(value);return '"'+(/^[=+\-@\t\r]/.test(s)&&typeof value==='string'?"'":"")+s.replaceAll('"','""')+'"'}).join(',')).join('\n')
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})), a=document.createElement('a')
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export default function RequestHub({now:initialDate}:{now:string}) {
  const [now,setNow]=useState(initialDate)
  const [demo,setDemo]=useState(()=>sample(initialDate)), [live,setLive]=useState<Hub|null>(null)
  const [view,setView]=useState('Overview'),[modal,setModal]=useState<Modal|null>(null),[profile,setProfile]=useState(false),[mobile,setMobile]=useState(false)
  const [period,setPeriod]=useState(42),[query,setQuery]=useState(''),[filterCat,setFilterCat]=useState(''),[filterStatus,setFilterStatus]=useState('')
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[materialId,setMaterialId]=useState('')
  useEffect(()=>{let ready=true;const current=new Date().toISOString();setNow(current);setDemo(sample(current));remote().then(d=>{if(ready)setLive(d)}).catch(()=>{});return()=>{ready=false}},[])
  const hub=live ?? demo, user=hub.person, admin=user.role==='Administrator'
  const list=live||admin ? hub.requests : hub.requests.filter(r=>r.requester===user.name)
  const low=hub.materials.filter(m=>stockStatus(m)!=='Available')
  const pending=list.filter(r=>r.status==='Pending').length
  const nav=admin?adminNav:portalNav
  const selected=hub.materials.find(m=>String(m.id)===materialId)
  const go=(next:string)=>{setView(next);setQuery('');setFilterCat('');setFilterStatus('');setMobile(false);window.scrollTo(0,0)}
  const open=(value:Modal)=>{setModal(value);setError('');setMaterialId('');setProfile(false)}
  const close=()=>{setModal(null);setError('')}
  const switchRole=(p:Person)=>{setDemo({...demo,person:p});go('Overview');setProfile(false);setNotice(`Viewing the ${p.role.toLowerCase()} demo.`)}
  async function mutate(action:string,data:Record<string,unknown>,local:()=>Hub,message:string,next?:string) {
    setBusy(true);setError('')
    try {
      if(live){await remote({action,...data});setLive(await remote())}else setDemo(local())
      close();setNotice(message);if(next)go(next)
    }catch(e){setError(e instanceof Error?e.message:'Unable to save.')}finally{setBusy(false)}
  }
  const onForm=(fn:(f:FormData)=>void)=>(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();fn(new FormData(e.currentTarget))}
  const localId=()=>crypto.randomUUID()
  const historyRow=(m:Material,change:number,reservedChange:number,reason:string)=>({id:localId(),name:m.name,change,reservedChange,reason,createdAt:new Date().toISOString()})
  const filtered=list.filter(r=>(!filterCat||r.category===filterCat)&&(!filterStatus||r.status===filterStatus)&&`${r.code} ${r.requester}`.toLowerCase().includes(query.toLowerCase().trim()))
  const requestMetrics=[{label:'Total requests',value:list.length,icon:'file',tone:0,note:'All submissions'},...statuses.filter(s=>admin||s!=='Completed').map((s,i)=>({label:s,value:list.filter(r=>r.status===s).length,icon:['clock','check','rejected','complete'][i],tone:statusTones[i],note:['Awaiting review','Ready to process','Not approved','Successfully fulfilled'][i]}))]
  const stockMetrics=[{label:'Total materials',value:hub.materials.length,icon:'box',tone:0,note:'Active inventory records'},{label:'Available items',value:hub.materials.reduce((s,m)=>s+available(m),0),icon:'check',tone:2,note:'Units ready to reserve'},{label:'Low stock items',value:low.filter(m=>available(m)>0).length,icon:'alert',tone:3,note:'At or below threshold'},{label:'Out of stock',value:low.filter(m=>!available(m)).length,icon:'rejected',tone:4,note:'Needs replenishment'}]

  function requestsTable(rows:Ticket[],recent=false){
    return <section className={panel}>
      {recent&&<div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><h2 className="text-base font-bold">Recent requests</h2><p className={`mt-1 text-sm ${subtle}`}>A snapshot of the latest submissions</p></div><button className={btn} onClick={()=>go(admin?'Requests':'My Requests')}>View all requests <Icon name="arrow" size={16}/></button></div>}
      <Table head={['Request ID','Request category',...(admin?['Requester']:[]),'Submitted','Status','Actions']} empty={!rows.length?'No requests match this view.':undefined}>{rows.map(r=><tr key={r.id} className="hover:bg-[#fafcff]"><td className={`${cells} font-bold text-[#2255bb]`}>{r.code}</td><td className={cells}><div className="flex items-center gap-2.5"><Tile name={categories[r.category].icon} tone={keys.indexOf(r.category)} size={16}/><span className="font-semibold">{categories[r.category].name}</span></div></td>{admin&&<td className={`${cells} ${subtle}`}>{r.requester}</td>}<td className={`${cells} ${subtle}`}>{fmt(r.createdAt)}</td><td className={cells}><Badge value={r.status}/></td><td className="px-4"><button className={rowBtn} aria-label={`View ${r.code}`} onClick={()=>open({kind:'review',ticket:r})}><Icon name="eye" size={18}/></button></td></tr>)}</Table>
      {!recent&&<div className={`px-5 py-4 text-sm ${subtle}`}>{rows.length} of {list.length} requests</div>}
    </section>
  }
  function cards(manage=false) {
    return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{hub.settings.map((s,i)=><section key={s.category} className={`${panel} flex flex-col items-start p-5`}><Tile name={categories[s.category].icon} tone={i}/><h2 className="mt-4 text-base font-bold">{categories[s.category].name}</h2><p className={`mt-1 mb-5 flex-1 text-sm leading-6 ${subtle}`}>{s.description}</p>{manage?<div className="flex w-full flex-wrap items-center justify-between gap-2"><Badge value={s.enabled?'Enabled':'Disabled'}/><button className={btn} onClick={()=>open({kind:'settings',setting:s})}>Edit form</button></div>:<button disabled={!s.enabled} className={btn} onClick={()=>open({kind:'request',category:s.category})}>{s.enabled?'Create request':'Unavailable'}<Icon name="arrow" size={16}/></button>}</section>)}</div>
  }
  function movementTable(){
    return <Table head={['Material','On-hand change','Reserved change','Reason','Date']} empty={!hub.history.length?'No stock movements recorded yet.':undefined}>{hub.history.map(h=><tr key={h.id}><td className={cells}>{h.name}</td><td className={cells}>{h.change>0?'+':''}{h.change}</td><td className={cells}>{h.reservedChange>0?'+':''}{h.reservedChange}</td><td className={cells}>{h.reason}</td><td className={cells}>{fmt(h.createdAt)}</td></tr>)}</Table>
  }
  let dialog:ReactNode=null, title=''
  if(modal?.kind==='login'){
    title='Sign in to RequestHub'
    dialog=<form className="grid gap-4" onSubmit={onForm(async f=>{setBusy(true);setError('');try{await remote({action:'login',email:f.get('email'),password:f.get('password')});setLive(await remote());go('Overview');close();setNotice('Signed in to the live workspace.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}})}><p className={`text-sm ${subtle}`}>Use the school account issued by your administrator.</p><Field label="Email"><input required type="email" name="email" autoComplete="username" className={input}/></Field><Field label="Password"><input required type="password" name="password" autoComplete="current-password" className={input}/></Field><button type="button" className="min-h-11 justify-self-start text-sm font-semibold text-blue-700" onClick={()=>open({kind:'forgot'})}>Forgot password?</button><button className={primary} disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form>
  } else if(modal?.kind==='forgot'){
    title='Recover your account';dialog=<div className="grid gap-4"><p className={`text-sm leading-6 ${subtle}`}>Contact your school’s RequestHub administrator to verify your identity and reset your password. Automated reset emails are not configured.</p><button className={`${btn} justify-self-start`} onClick={()=>open({kind:'login'})}>Back to sign in</button></div>
  } else if(modal?.kind==='alerts'){
    title='Workspace alerts';dialog=<div className="grid gap-3"><p className={`text-sm ${subtle}`}>{admin?`${pending} requests are awaiting review.`:`${pending} of your requests are awaiting review.`}</p>{admin&&low.map(m=><div key={m.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm"><span>{m.name}</span><Badge value={stockStatus(m)}/></div>)}<button className={`${btn} justify-self-start`} onClick={()=>{go(admin?'Stock Management':'My Requests');close()}}>{admin?'Open stock management':'Open my requests'}</button></div>
  } else if(modal?.kind==='request'&&modal.category){
    const category=modal.category,c=categories[category],setting=hub.settings.find(s=>s.category===category)
    title=c.name
    dialog=<form className="grid gap-4 sm:grid-cols-2" onSubmit={onForm(f=>{
      const details=Object.fromEntries(c.fields.filter(k=>k!=='Material'&&k!=='Quantity').map(k=>[k,String(f.get(k)??'')]))
      const quantity=category==='material'?Number(f.get('Quantity')):undefined
      if(quantity!==undefined&&(!selected||quantity>available(selected))){setError('Insufficient stock for this quantity.');return}
      mutate('submit',{category,details,material:selected?.id,quantity},()=>({...hub,requests:[{id:localId(),code:`RH-${Math.max(1048,...hub.requests.map(r=>Number(r.code.slice(3))||0))+1}`,category,requester:user.name,details:{...details,...(selected?{Material:selected.name,Quantity:String(quantity)}:{})},material:selected?.id,quantity,status:'Pending',createdAt:new Date().toISOString()},...hub.requests]}),'Request submitted.',admin?'Requests':'My Requests')
    })}><p className={`text-sm sm:col-span-2 ${subtle}`}>{setting?.description}</p>{c.fields.map(k=>{
      const label=setting?.labels?.[k]||k, long=optional(k)||['Purpose','Purpose of request','Description'].includes(k)
      return <div className={long?'sm:col-span-2':''} key={k}><Field label={label+(optional(k)?' (optional)':'')}>{k==='Material'?<><select name={k} required className={input} value={materialId} onChange={e=>setMaterialId(e.target.value)}><option value="">Choose material</option>{hub.materials.map(m=><option key={m.id} value={m.id} disabled={!available(m)}>{m.name} · {available(m)} available</option>)}</select>{selected&&<span className="text-sm font-normal text-emerald-800">{available(selected)} units available</span>}</>:options[k]?<select className={input} name={k} required><option value="">Select an option</option>{options[k].map(o=><option key={o}>{o}</option>)}</select>:long?<textarea className={input} name={k} rows={3} maxLength={2000} required={!optional(k)}/>:<input name={k} className={input} required defaultValue={k==='Requester name'?user.name:undefined} type={k.includes('date')?'date':k==='Quantity'||k.startsWith('Number of')?'number':'text'} min={k==='Quantity'||k.startsWith('Number of')?1:undefined} max={k==='Quantity'&&selected?available(selected):k.startsWith('Number of')?100000:undefined}/>}</Field></div>
    })}<div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className={btn} onClick={close}>Cancel</button><button className={primary} disabled={busy}>Submit request</button></div></form>
  } else if(modal?.kind==='review'&&modal.ticket){
    const r=modal.ticket,m=hub.materials.find(m=>m.id===r.material)
    title=`Request ${r.code}`
    dialog=<div className="grid gap-4"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{categories[r.category].name}</strong><Badge value={r.status}/></div><p className={`text-sm ${subtle}`}>Submitted by {r.requester} · {fmt(r.createdAt)}</p><dl className="grid grid-cols-2 gap-3 rounded-xl bg-[#f5f8fd] p-4 text-sm">{Object.entries(r.details??{}).filter(([,v])=>v).map(([k,v])=><div key={k} className="min-w-0"><dt className={subtle}>{k}</dt><dd className="mt-1 font-semibold break-words">{v}</dd></div>)}</dl>
      {admin?<form className="grid gap-4" onSubmit={onForm(f=>{
        const status=String(f.get('status')) as Status,comment=String(f.get('comment')),quantity=r.quantity??0
        mutate('review',{id:r.id,status,previousStatus:r.status,comment},()=>{
          let materials=hub.materials,history=hub.history
          if(r.category==='material'&&status!==r.status&&(status==='Approved'||r.status==='Approved')){
            if(!m||(status==='Approved'&&available(m)<quantity))throw new Error('Insufficient stock to approve this request.')
            const delta=status==='Completed'?-quantity:0, reserved=status==='Approved'?quantity:-quantity
            materials=materials.map(x=>x.id===m.id?{...x,stock:x.stock+delta,reserved:Math.max(0,x.reserved+reserved)}:x)
            history=[historyRow(m,delta,reserved,`${r.code} · ${status}`),...history]
          }
          return {...hub,materials,history,requests:hub.requests.map(x=>x.id===r.id?{...x,status,comment}:x)}
        },'Request updated.')
      })}>{r.category==='material'&&<p className={`text-sm ${r.status==='Pending'&&(!m||available(m)<(r.quantity??0))?'font-semibold text-rose-800':subtle}`}>{r.status==='Pending'&&(!m||available(m)<(r.quantity??0))?'Insufficient stock. Approval is not available.':'Approval reserves stock; completion deducts the reserved units.'}</p>}<Field label="Status"><select className={input} name="status" defaultValue={r.status}>{[r.status,...transitions[r.status]].map(s=><option key={s} disabled={s==='Approved'&&r.category==='material'&&(!m||available(m)<(r.quantity??0))}>{s}</option>)}</select></Field><Field label="Administrator comment"><textarea className={input} name="comment" rows={3} maxLength={2000} defaultValue={r.comment??''}/></Field><button className={`${primary} justify-self-end`} disabled={busy}>Save changes</button></form>:r.comment&&<p className={`text-sm ${subtle}`}><strong>Administrator comment:</strong> {r.comment}</p>}</div>
  } else if(modal?.kind==='stock'){
    const m=modal.material; title=m?'Edit material':'Add new material'
    dialog=<form className="grid gap-4 sm:grid-cols-2" onSubmit={onForm(f=>{
      const d={code:String(f.get('code')).trim(),name:String(f.get('name')).trim(),category:String(f.get('category')).trim(),stock:Number(f.get('stock')),threshold:Number(f.get('threshold'))}
      mutate('material',{...d,id:m?.id},()=>{
        if(d.stock<(m?.reserved??0))throw new Error('Total stock cannot be less than reserved stock.')
        if(hub.materials.some(x=>x.code===d.code&&x.id!==m?.id))throw new Error('This material ID is already in use.')
        const item={...d,id:m?.id??localId(),reserved:m?.reserved??0},delta=item.stock-(m?.stock??0)
        return {...hub,materials:m?hub.materials.map(x=>x.id===m.id?item:x):[...hub.materials,item],history:!m||delta?[historyRow(item,delta,0,m?'Stock adjustment':'Opening balance'),...hub.history]:hub.history}
      },'Material saved.')
    })}>{[['code','Material ID',m?.code],['name','Material name',m?.name],['category','Category',m?.category],['stock','Total stock',m?.stock??0],['threshold','Low stock threshold',m?.threshold??10]].map(([key,label,value])=><Field key={key} label={String(label)}><input className={input} name={String(key)} defaultValue={value} required type={typeof value==='number'?'number':'text'} min={key==='stock'?m?.reserved??0:0} maxLength={160}/></Field>)}<div className="flex justify-end sm:col-span-2"><button className={primary} disabled={busy}>Save material</button></div></form>
  } else if(modal?.kind==='remove'&&modal.material){
    const m=modal.material;title='Remove material'
    dialog=<div className="grid gap-4"><p className={`text-sm ${subtle}`}>Remove {m.name} from the active inventory? Existing request records and stock history will be preserved.</p><button className={`${primary} justify-self-end`} disabled={busy||m.reserved>0} onClick={()=>mutate('remove',{id:m.id},()=>({...hub,materials:hub.materials.filter(x=>x.id!==m.id),history:[historyRow(m,0,0,'Material removed'),...hub.history]}),'Material removed.')}>Remove material</button>{m.reserved>0&&<p className="text-sm text-rose-800">Resolve existing reservations before removal.</p>}</div>
  } else if(modal?.kind==='settings'&&modal.setting){
    const s=modal.setting;title=`Edit ${categories[s.category].name}`
    dialog=<form className="grid gap-4" onSubmit={onForm(f=>{
      const updated={category:s.category,description:String(f.get('description')),enabled:f.get('enabled')==='on',labels:Object.fromEntries(categories[s.category].fields.map(k=>[k,String(f.get(k)).trim()||k]))}
      mutate('settings',updated,()=>({...hub,settings:hub.settings.map(x=>x.category===s.category?updated:x)}),'Form settings saved.')
    })}><Field label="Description"><textarea name="description" className={input} maxLength={160} required defaultValue={s.description}/></Field><label className="flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" name="enabled" defaultChecked={s.enabled}/> Accept new requests</label><div className="grid gap-3 sm:grid-cols-2">{categories[s.category].fields.map(k=><Field label={`${k} label`} key={k}><input className={input} name={k} required maxLength={80} defaultValue={s.labels?.[k]??k}/></Field>)}</div><button className={`${primary} justify-self-end`} disabled={busy}>Save settings</button></form>
  } else if(modal?.kind==='person'){
    const p=modal.person;title=p?'Edit account':'Add school account'
    dialog=<form className="grid gap-4" onSubmit={onForm(f=>{
      const updated={id:p?.id??localId(),name:String(f.get('name')).trim(),email:String(f.get('email')).trim(),role:String(f.get('role')) as Person['role']}
      mutate('person',{...updated,id:p?.id,password:f.get('password')},()=>({...hub,people:p?hub.people.map(x=>x.id===p.id?updated:x):[...hub.people,updated]}),'Account saved.')
    })}><Field label="Full name"><input className={input} name="name" required defaultValue={p?.name}/></Field><Field label="Email"><input className={input} name="email" type="email" required defaultValue={p?.email}/></Field><Field label="Role"><select className={input} name="role" defaultValue={p?.role??'Student'}>{roles.map(r=><option key={r} disabled={p?.id===user.id&&r!=='Administrator'}>{r}</option>)}</select></Field>{live&&<Field label={p?'New password (optional)':'Initial password'}><input className={input} name="password" type="password" minLength={12} maxLength={256} required={!p} autoComplete="new-password"/></Field>}<button className={`${primary} justify-self-end`} disabled={busy}>Save account</button></form>
  } else if(modal?.kind==='history'){title='Stock movement history';dialog=movementTable()}

  return <div className="min-h-screen bg-[#f4f7fc] text-[#14243c]">
    <aside className={`fixed inset-y-0 left-0 z-30 ${mobile?'flex':'hidden'} w-[216px] flex-col bg-[#112341] text-[#d1dcf0] min-[900px]:flex xl:w-[244px]`}>
      <div className="flex min-h-[72px] items-center gap-3 border-b border-white/10 px-5"><span className="grid size-10 place-items-center rounded-xl bg-[#2b64e9] text-white"><Icon name="logo" size={24}/></span><div><div className="text-xl leading-tight font-bold tracking-[-.04em] text-white">RequestHub</div><div className="mt-0.5 text-xs tracking-wide text-[#c0cce1]">School Operations</div></div><button className="ml-auto grid size-11 shrink-0 place-items-center min-[900px]:hidden" aria-label="Close navigation" onClick={()=>setMobile(false)}><Icon name="x"/></button></div>
      <div className="px-4 pt-7"><p className="mb-3 px-3 text-xs font-semibold tracking-[.14em] text-[#aabbda] uppercase">{admin?'Management':'Workspace'}</p><nav aria-label="Workspace navigation" className="grid gap-1.5">{nav.map(([label,icon])=><button key={label} aria-current={view===label?'page':undefined} onClick={()=>go(label)} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold ${view===label?'bg-[#285cce] text-white shadow-[0_3px_7px_#07183845]':'hover:bg-white/10'}`}><Icon name={icon}/>{label}</button>)}</nav></div>
      <div className="mt-auto p-4"><div className="flex items-center gap-3 rounded-xl border border-[#344868] bg-[#1a3052] px-3 py-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#284670] text-[#b9d3ff]"><Icon name="archive" size={18}/></span><div><div className="text-sm font-semibold text-white">Westbridge Academy</div><div className="text-xs text-[#c1d1ec]">{live?'Live workspace':'Demo workspace'}</div></div></div></div>
    </aside>
    {mobile&&<div onClick={()=>setMobile(false)} className="fixed inset-0 z-20 bg-slate-900/40 min-[900px]:hidden"/>}
    <div className="min-[900px]:pl-[216px] xl:pl-[244px]">
      <header className="relative z-10 flex min-h-[72px] items-center justify-between gap-3 border-b border-[#e3eaf5] bg-white px-4 sm:px-7">
        <div className="flex items-center gap-2 sm:gap-3"><button aria-label="Open navigation" className={`${rowBtn} min-[900px]:hidden`} onClick={()=>setMobile(true)}><Icon name="menu"/></button><span className={`hidden text-sm sm:inline ${subtle}`}>{admin?'Administration':'Requester portal'}</span><span className="hidden text-[#8797ad] sm:inline"><Icon name="right" size={14}/></span><span className="text-sm font-semibold">{view}</span></div>
        <div className="flex items-center gap-1 sm:gap-3">{!live&&<button className="hidden min-h-11 rounded-lg px-3 text-sm font-semibold text-[#2255bb] hover:bg-blue-50 sm:inline-flex sm:items-center" onClick={()=>open({kind:'login'})}>Sign in</button>}<button className={`${rowBtn} relative`} aria-label="Workspace alerts" onClick={()=>open({kind:'alerts'})}><Icon name="bell" size={20}/>{(pending>0||admin&&low.length>0)&&<i className="absolute top-2 right-2 size-2 rounded-full border border-white bg-[#e58b38]"/>}</button><div className="relative border-l border-slate-200 pl-2 sm:pl-3"><button className="flex min-h-11 items-center gap-2 rounded-lg px-1.5 text-left hover:bg-slate-50" aria-expanded={profile} aria-label="Account and workspace options" onClick={()=>setProfile(!profile)}><span className="grid size-9 place-items-center rounded-full bg-[#e6efff] text-sm font-bold text-[#2354b6]">{initials(user.name)}</span><span className="hidden text-sm leading-tight sm:block"><strong className="block">{user.name}</strong><span className={subtle}>{user.role}</span></span><Icon name="chevron" size={15}/></button>{profile&&<div className={`${panel} absolute top-13 right-0 w-56 p-2`} onKeyDown={e=>{if(e.key==='Escape')setProfile(false)}}>{!live?<><p className={`px-3 py-2 text-sm ${subtle}`}>Explore demo as</p>{[people[0],people[2],people[1]].map(p=><button key={p.id} className="block min-h-11 w-full rounded-lg px-3 text-left text-sm font-semibold hover:bg-blue-50" onClick={()=>switchRole(p)}>{p.role}</button>)}<button className="block min-h-11 w-full rounded-lg px-3 text-left text-sm font-semibold text-blue-700 hover:bg-blue-50" onClick={()=>open({kind:'login'})}>Sign in to live workspace</button></>:<button className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm hover:bg-slate-50" onClick={async()=>{try{await remote({action:'logout'});setLive(null);setProfile(false);go('Overview');setNotice('Signed out. You are now in the demo workspace.')}catch{setNotice('Could not sign out. Try again.')}}}><Icon name="exit"/>Sign out</button>}</div>}</div></div>
      </header>
      <main className="mx-auto grid max-w-[1580px] gap-5 px-4 py-6 sm:px-7" id="main-content">
        {view==='Overview'?<><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-[29px] leading-tight font-bold tracking-[-.04em]">{admin?'Dashboard overview':'My dashboard'}</h1><p className={`mt-1.5 text-sm ${subtle}`}>{admin?'Monitor requests and inventory across your institution.':'Create a school request and track its progress in one place.'}</p></div><span className={`${btn} cursor-default`}><Icon name="calendar" size={17}/>{fmt(now)}</span></div>
        <section className="relative isolate overflow-hidden rounded-xl bg-linear-to-r from-[#142d5a] via-[#1d428a] to-[#2965e2] px-6 py-6 text-white sm:px-7"><BannerArt/><div className="relative z-10 max-w-xl"><span className="text-xs font-semibold tracking-[.16em] text-[#dce8ff] uppercase">{admin?'Administration workspace':'School request portal'}</span><h2 className="mt-1 text-2xl font-bold tracking-[-.025em] sm:text-[28px]">Welcome back, {user.name.split(' ')[0]}.</h2><p className="mt-1.5 text-sm leading-6 text-[#edf3ff]">{admin?'Manage school requests, track approvals, and keep inventory in check.':'Choose from four request forms and follow each submission from start to finish.'}</p></div></section>
        <Metrics items={requestMetrics}/>{admin?<Charts list={list} period={period} setPeriod={setPeriod} now={now}/>:cards()}{requestsTable(list.slice(0,5),true)}</>:
        <><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-[29px] font-bold tracking-[-.04em]">{view}</h1><p className={`mt-1 text-sm ${subtle}`}>{intro[view]}</p></div>{view==='Stock Management'&&<div className="flex flex-wrap gap-2"><button className={btn} onClick={()=>open({kind:'history'})}><Icon name="clock"/> Stock history</button><button className={primary} onClick={()=>open({kind:'stock'})}><Icon name="plus"/> Add new material</button></div>}{view==='User Management'&&<button className={primary} onClick={()=>open({kind:'person'})}><Icon name="plus"/> Add account</button>}</div>
          {(view==='Requests'||view==='My Requests')&&<><div className={`${panel} grid gap-3 p-4 md:grid-cols-[2fr_1fr_1fr]`}><label className="relative"><span className="absolute top-3 left-3 text-[#52647e]"><Icon name="search"/></span><input aria-label="Search by ID or requester" className={`${input} pl-10`} placeholder="Search by request ID or requester…" value={query} onChange={e=>setQuery(e.target.value)}/></label><select aria-label="Filter by category" className={input} value={filterCat} onChange={e=>setFilterCat(e.target.value)}><option value="">All categories</option>{keys.map(k=><option key={k} value={k}>{categories[k].name}</option>)}</select><select aria-label="Filter by status" className={input} value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}><option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></div>{requestsTable(filtered)}</>}
          {view==='Request Categories'&&cards()}{view==='Form Management'&&cards(true)}
          {view==='Stock Management'&&<><Metrics items={stockMetrics}/>{low.length>0&&<div className="flex flex-wrap items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900"><Icon name="alert"/> <strong>Stock alert:</strong> {low.map(m=>`${m.name} (${available(m)} available)`).join(' · ')}</div>}<section className={panel}><div className="p-5"><h2 className="font-bold">Materials inventory</h2><p className={`mt-1 text-sm ${subtle}`}>Approval reserves units. Completion deducts them from on-hand stock.</p></div><Table head={['Material ID','Material name','Category','Total stock','Available','Reserved','Stock status','Actions']} empty={!hub.materials.length?'No materials yet. Add a material to get started.':undefined}>{hub.materials.map(m=><tr key={m.id}><td className={`${cells} font-semibold text-[#2255bb]`}>{m.code}</td><td className={`${cells} font-semibold`}>{m.name}</td><td className={cells}>{m.category}</td><td className={cells}>{m.stock}</td><td className={cells}>{available(m)}</td><td className={cells}>{m.reserved}</td><td className={cells}><Badge value={stockStatus(m)}/></td><td className="whitespace-nowrap px-3"><button className={rowBtn} aria-label={`Edit ${m.name}`} onClick={()=>open({kind:'stock',material:m})}><Icon name="edit" size={17}/></button><button className={rowBtn} aria-label={`Remove ${m.name}`} onClick={()=>open({kind:'remove',material:m})}><Icon name="trash" size={17}/></button></td></tr>)}</Table></section></>}
          {view==='User Management'&&<section className={panel}><Table head={['Name','Email','Role','Actions']} empty={!hub.people.length?'No accounts yet.':undefined}>{hub.people.map(p=><tr key={p.id}><td className={cells}><div className="flex items-center gap-3 font-semibold"><span className="grid size-9 place-items-center rounded-full bg-blue-50 text-blue-800">{initials(p.name)}</span>{p.name}</div></td><td className={cells}>{p.email}</td><td className={cells}><Badge value={p.role}/></td><td className={cells}><button className={rowBtn} aria-label={`Edit ${p.name}`} onClick={()=>open({kind:'person',person:p})}><Icon name="edit"/></button></td></tr>)}</Table></section>}
          {view==='Reports'&&<><div className="flex flex-wrap gap-2"><button className={btn} onClick={()=>download('request-statistics.csv',[['Request','Category','Requester','Status','Submitted'],...list.map(r=>[r.code,categories[r.category].name,r.requester,r.status,r.createdAt])])}><Icon name="download"/> Requests CSV</button><button className={btn} onClick={()=>download('material-usage.csv',[['Material','On hand','Available','Reserved','Completed units'],...hub.materials.map(m=>[m.name,m.stock,available(m),m.reserved,list.filter(r=>r.material===m.id&&r.status==='Completed').reduce((sum,r)=>sum+(r.quantity??0),0)])])}><Icon name="download"/> Material usage CSV</button><button className={btn} onClick={()=>download('stock-movements.csv',[['Material','Stock change','Reserved change','Reason','Date'],...hub.history.map(h=>[h.name,h.change,h.reservedChange,h.reason,h.createdAt])])}><Icon name="download"/> Stock history CSV</button></div><Charts list={list} period={period} setPeriod={setPeriod} now={now}/><section className={panel}><h2 className="p-5 font-bold">Stock movement history</h2>{movementTable()}</section></>}
        </>}
        <footer className={`flex flex-wrap justify-between gap-2 px-1 pb-2 text-sm ${subtle}`}><span>RequestHub · Westbridge Academy</span><span>{live?'Connected to the live workspace':'Demo data · Changes reset on reload'}</span></footer>
      </main>
    </div>
    {modal&&<Dialog title={title} close={close}>{error&&<p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-800">{error}</p>}{dialog}</Dialog>}
    {notice&&<div role="status" className="fixed right-4 bottom-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl bg-[#112341] px-4 text-sm font-semibold text-white shadow-xl"><Icon name="check"/>{notice}<button className="grid size-11 place-items-center" aria-label="Dismiss notification" onClick={()=>setNotice('')}><Icon name="x"/></button></div>}
  </div>
}
