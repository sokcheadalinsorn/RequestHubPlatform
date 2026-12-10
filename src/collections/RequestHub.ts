import { APIError, type Access, type CollectionConfig, type Field, type PayloadRequest } from 'payload'
import { categories, keys, optional, options, roles, statuses, transitions } from '../lib/hub'

const app: Access = ({req:{user}}) => user?.collection === 'users'
const operator = ({req:{user}}: {req: PayloadRequest}) => user?.collection === 'admins' || (user?.collection === 'users' && 'role' in user && user.role === 'Administrator')
const deny = () => false
const own: Access = args => operator(args) === true || (app(args) === true ? { id: {equals:args.req.user?.id} } : false)
const text = (name: string, required = true): Field => ({name,type:'text',required,maxLength:160})
const number = (name: string, defaultValue=0): Field => ({name,type:'number',required:true,min:0,max:1e7,defaultValue,validate:(value:unknown)=>(typeof value==='number' && Number.isSafeInteger(value) && value>=0 && value<=1e7) || 'Enter a whole number between 0 and 10,000,000.'})
const locked = {create:deny,update:deny}
const fail = (message: string) => { throw new APIError(message,400,undefined,true) }
export const Users: CollectionConfig = {
  slug:'users',auth:{tokenExpiration:28800},admin:{useAsTitle:'name',group:'RequestHub'},
  access:{admin:deny,read:own,create:operator,update:operator,delete:deny},
  fields:[text('name'),{name:'role',type:'select',options:[...roles],required:true,defaultValue:'Student',saveToJWT:true}],
}
export const Materials: CollectionConfig = {
  slug:'materials',admin:{useAsTitle:'name',group:'RequestHub'},
  access:{read:args=>operator(args) === true || (app(args) === true ? {retired:{not_equals:true}} : false),create:operator,update:operator,delete:deny},
  fields:[{...text('code'),unique:true} as Field,text('name'),text('category'),number('stock'),{...number('reserved'),access:locked} as Field,number('threshold',10),{name:'retired',type:'checkbox',defaultValue:false}],
  hooks:{
    beforeChange:[({data,originalDoc})=>{
      const reserved=data.reserved ?? originalDoc?.reserved ?? 0
      if ((data.stock ?? originalDoc?.stock ?? 0)<reserved) fail('Total stock cannot be less than reserved stock.')
      if (data.retired && reserved) fail('Resolve outstanding reservations before removing this material.')
      return data
    }],
    afterChange:[async ({doc,data,previousDoc,operation,req,context})=>{
      const old=operation==='update' ? previousDoc : null
      // CLI writes can project the saved document down to id only.
      const stock=doc.stock ?? data.stock ?? old?.stock ?? 0
      const reserved=doc.reserved ?? data.reserved ?? old?.reserved ?? 0
      const retired=doc.retired ?? data.retired ?? old?.retired ?? false
      const change=stock-(old?.stock ?? 0), reservedChange=reserved-(old?.reserved ?? 0)
      if (!old || change || reservedChange || Boolean(old.retired)!==retired) await req.payload.create({collection:'stock-movements',overrideAccess:true,req,data:{
        name:doc.name ?? data.name ?? old?.name, material:doc.id,change,reservedChange,reason:context.stockReason as string || (retired ? 'Material removed' : old ? 'Stock adjustment' : 'Opening balance'),
      }})
    }],
  },
}
export const Movements: CollectionConfig = {
  slug:'stock-movements',admin:{useAsTitle:'name',group:'RequestHub'},
  access:{read:operator,create:deny,update:deny,delete:deny},
  fields:[text('name'),{name:'material',type:'relationship',relationTo:'materials',required:true},{name:'change',type:'number',required:true},{name:'reservedChange',type:'number',required:true},text('reason')],
}
export const FormSettings: CollectionConfig = {
  slug:'form-settings',admin:{useAsTitle:'category',group:'RequestHub'},
  access:{read:args=>operator(args) === true || app(args) === true,create:operator,update:operator,delete:deny},
  fields:[{name:'category',type:'select',options:keys,required:true,unique:true},text('description'),{name:'enabled',type:'checkbox',defaultValue:true},{name:'labels',type:'json'}],
  hooks:{beforeChange:[({data,originalDoc})=>{
    const category=categories[(data.category ?? originalDoc?.category) as keyof typeof categories]
    if (data.labels && (!category || Array.isArray(data.labels) || typeof data.labels!=='object' || Object.entries(data.labels).some(([key,val])=>!(category.fields as readonly string[]).includes(key) || typeof val!=='string' || !val.trim() || val.length>80))) fail('Use a valid label of 1–80 characters.')
    return data
  }]},
}
export const Requests: CollectionConfig = {
  slug:'requests',admin:{useAsTitle:'code',group:'RequestHub'},
  access:{read:args=>operator(args) === true || (app(args)===true ? {owner:{equals:args.req.user?.id}} : false),create:app,update:operator,delete:deny},
  fields:[
    {name:'code',type:'text',required:true,unique:true,defaultValue:()=>`RH-${crypto.randomUUID().slice(0,8).toUpperCase()}`,access:locked},
    {name:'owner',type:'relationship',relationTo:'users',required:true,access:locked},
    {name:'requester',type:'text',required:true,access:locked},
    {name:'category',type:'select',options:keys,required:true,access:{update:deny}},
    {name:'material',type:'relationship',relationTo:'materials',access:{update:deny}},
    {name:'quantity',type:'number',min:1,max:1e7,access:{update:deny}},
    {name:'details',type:'json',required:true,access:{update:deny}},
    {name:'status',type:'select',options:[...statuses],defaultValue:'Pending',required:true,access:{create:deny,update:args=>operator(args)===true}},
    {name:'comment',type:'textarea',maxLength:2000,access:{create:deny,update:args=>operator(args)===true}},
  ],
  hooks:{
    beforeValidate:[({data,operation,req})=>{
      if (data && operation==='create' && req.user?.collection==='users' && 'name' in req.user) {
        data.code=`RH-${crypto.randomUUID().slice(0,8).toUpperCase()}`
        data.owner=req.user.id
        data.requester=req.user.name
        data.status='Pending'
      }
      return data
    }],
    beforeChange:[async ({data,originalDoc,operation,req})=>{
      if (operation==='create') {
        const category=categories[data.category as keyof typeof categories]
        if (!category) throw new APIError('Unknown request category.',400)
        const policy=await req.payload.find({collection:'form-settings',where:{category:{equals:data.category}},limit:1,depth:0,req,user:req.user,overrideAccess:false})
        if (policy.docs[0]?.enabled===false) fail('This form is currently disabled.')
        const cleaned: Record<string,string>={}
        for (const field of category.fields) {
          if (field==='Material' || field==='Quantity') continue
          const value=typeof data.details?.[field]==='string' ? data.details[field].trim() : ''
          if (!value && !optional(field)) fail(`${field} is required.`)
          if (value.length>2000 || (options[field] && !options[field].includes(value))) fail(`${field} is invalid.`)
          if (field.includes('date') && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)))) fail(`${field} is invalid.`)
          if (field.startsWith('Number of') && (!/^\d+$/.test(value) || +value<1 || +value>100000)) fail(`${field} must be a positive whole number.`)
          if (value) cleaned[field]=value
        }
        if (data.category==='material') {
          const m= data.material && await req.payload.findByID({collection:'materials',id:data.material,depth:0,disableErrors:true,req,user:req.user,overrideAccess:false})
          if (!m || m.retired || !Number.isSafeInteger(data.quantity) || data.quantity<1 || data.quantity>m.stock-m.reserved) fail('Insufficient stock. Select an available material and quantity.')
          cleaned.Material=m.name
          cleaned.Quantity=String(data.quantity)
        } else { data.material=null; data.quantity=null }
        data.details=cleaned
      }
      if (operation==='update' && data.status && data.status!==originalDoc.status) {
        if (!transitions[originalDoc.status as keyof typeof transitions]?.includes(data.status)) fail('This status change is not allowed.')
        if (originalDoc.category==='material' && (data.status==='Approved' || originalDoc.status==='Approved')) {
          const m=await req.payload.findByID({collection:'materials',id:originalDoc.material,depth:0,req,overrideAccess:true})
          const quantity=originalDoc.quantity
          if (data.status==='Approved' && (m.retired || m.stock-m.reserved<quantity)) fail('Insufficient stock to approve this request.')
          const reserved=m.reserved+(data.status==='Approved'?quantity:-quantity)
          if (reserved<0) fail('The reservation could not be reconciled.')
          const updated=await req.payload.update({collection:'materials',where:{and:[{id:{equals:m.id}},{stock:{equals:m.stock}},{reserved:{equals:m.reserved}},{retired:{equals:m.retired ?? false}}]},data:{reserved,stock:m.stock-(data.status==='Completed'?quantity:0)},depth:0,req,overrideAccess:true,context:{stockReason:`${originalDoc.code} · ${data.status}`}})
          if (!updated.docs.length || updated.errors.length) fail('Stock changed. Refresh and try again.')
        }
      }
      return data
    }],
  },
}
