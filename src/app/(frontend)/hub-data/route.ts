import { APIError } from 'payload'
import { auth, payloadClient } from '@/lib/app-auth'
import { keys, defaults, roles, statuses, type Hub } from '@/lib/hub'
import type { Material } from '@/payload-types'

const response = (value: unknown, status=200) => Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}})
const person = (u: {id: Hub['person']['id']; name: string; email: string; role: Hub['person']['role']}) => ({id:u.id,name:u.name,email:u.email,role:u.role})
export async function GET() {
  try {
    const user=await auth.current()
    if (!user) return response({error:'Sign in to continue.'},401)
    const p=await payloadClient(), admin=user.role==='Administrator'
    const args={user,overrideAccess:false as const,depth:0,pagination:false as const}
    const [requests,materials,forms,users,history]=await Promise.all([
      p.find({...args,collection:'requests',sort:'-createdAt'}),
      p.find({...args,collection:'materials',sort:'name',where:{retired:{not_equals:true}}}),
      p.find({...args,collection:'form-settings'}),
      admin ? p.find({...args,collection:'users',sort:'name'}) : null,
      admin ? p.find({...args,collection:'stock-movements',sort:'-createdAt'}) : null,
    ])
    return response({
      person:person(user), requests:requests.docs.map(({id,code,category,requester,material,quantity,details,status,comment,createdAt})=>({id,code,category,requester,material,quantity,details,status,comment,createdAt})),
      materials:materials.docs,settings:defaults.map(setting=>({...setting,...forms.docs.find(f=>f.category===setting.category)})),
      people:users?.docs.map(person) ?? [],history:history?.docs ?? [],
    })
  } catch { return response({error:'Could not load the workspace. Try again.'},500) }
}
export async function POST(request:Request) {
  if (request.headers.get('sec-fetch-site')==='cross-site' || !request.headers.get('content-type')?.startsWith('application/json')) return response({error:'Invalid origin or content type.'},403)
  try {
    const b=await request.json()
    const str=(x:unknown,max=160)=>typeof x==='string' ? x.trim().slice(0,max) : ''
    const id=(x:unknown): Material['id'] | undefined => typeof x==='string' && x.length<=128 && x ? x : undefined
    if (b.action==='logout') { await auth.logout(); return response({ok:true}) }
    if (b.action==='login') {
      try { await auth.login(str(b.email,254),typeof b.password==='string' ? b.password.slice(0,256) : ''); return response({ok:true}) }
      catch { return response({error:'Check your email and password and try again.'},401) }
    }
    const user=await auth.current()
    if (!user) return response({error:'Sign in to continue.'},401)
    const p=await payloadClient(), args={user,overrideAccess:false as const,depth:0}
    if (b.action==='submit' && keys.includes(b.category)) {
      await p.create({...args,collection:'requests',data:{code:`RH-${crypto.randomUUID().slice(0,8).toUpperCase()}`,owner:user.id,requester:user.name,status:'Pending',category:b.category,material:id(b.material),quantity:typeof b.quantity==='number'?b.quantity:undefined,details:b.details}})
      return response({ok:true})
    }
    if (user.role!=='Administrator') return response({error:'Administrator access required.'},403)
    if (b.action==='review' && id(b.id)!==undefined && statuses.includes(b.status)) {
      const result=await p.update({...args,collection:'requests',where:{and:[{id:{equals:b.id}},{status:{equals:b.previousStatus}}]},data:{status:b.status,comment:str(b.comment,2000)}})
      if (!result.docs.length || result.errors.length) return response({error:result.errors[0]?.message || 'This request changed. Refresh and try again.'},400)
    } else if (b.action==='material') {
      const data={code:str(b.code),name:str(b.name),category:str(b.category),stock:Number(b.stock),threshold:Number(b.threshold)}
      if (![data.stock,data.threshold].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e7)) return response({error:'Enter valid whole stock quantities.'},400)
      if (id(b.id)!==undefined) await p.update({...args,collection:'materials',id:b.id,data})
      else await p.create({...args,collection:'materials',data:{...data,reserved:0}})
    } else if (b.action==='remove' && id(b.id)!==undefined) {
      await p.update({...args,collection:'materials',id:b.id,data:{retired:true}})
    } else if (b.action==='settings' && keys.includes(b.category)) {
      const data={category:b.category,description:str(b.description),enabled:b.enabled===true,labels:b.labels}
      const existing=await p.find({...args,collection:'form-settings',where:{category:{equals:b.category}},limit:1})
      if (existing.docs[0]) await p.update({...args,collection:'form-settings',id:existing.docs[0].id,data})
      else await p.create({...args,collection:'form-settings',data})
    } else if (b.action==='person' && roles.includes(b.role)) {
      const data={name:str(b.name),email:str(b.email,254),role:b.role}
      if (id(b.id)!==undefined) {
        if (b.id===user.id && b.role!=='Administrator') return response({error:'You cannot remove your own administrator role.'},400)
        const password=typeof b.password==='string' && b.password ? b.password : undefined
        if (password && (password.length<12 || password.length>256)) return response({error:'Use a password of 12–256 characters.'},400)
        await p.update({...args,collection:'users',id:b.id,data:{...data,...(password?{password}:{})}})
      } else {
        if (typeof b.password!=='string' || b.password.length<12 || b.password.length>256) return response({error:'Use a password of 12–256 characters.'},400)
        await p.create({...args,collection:'users',data:{...data,password:b.password}})
      }
    } else return response({error:'Unknown or invalid operation.'},400)
    return response({ok:true})
  } catch (error) { return response({error:error instanceof APIError && error.status<500 ? error.message : 'The change could not be saved. Check the values and try again.'},400) }
}
