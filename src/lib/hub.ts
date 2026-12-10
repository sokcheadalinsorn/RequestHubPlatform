export const categories = {
  material: { name: 'Material Request', icon: 'box', description: 'Request available materials and equipment.', fields: ['Requester name','Department / Class','Material','Quantity','Purpose of request','Required date','Additional notes'] },
  event: { name: 'Event Support', icon: 'calendar', description: 'Request logistical and operational support for school events.', fields: ['Event name','Event date','Event location','Type of support required','Description','Additional requirements'] },
  archive: { name: 'Archived File Request', icon: 'archive', description: 'Check archived files in or out of the school records office.', fields: ['Request type','File name or reference number','Department','Purpose','Request date','Additional notes'] },
  copying: { name: 'Copying Request', icon: 'copy', description: 'Submit documents for copying or printing.', fields: ['Document title','Number of pages','Number of copies','Printing type','Required date','Additional instructions'] },
} as const
export type Category = keyof typeof categories
export const keys = Object.keys(categories) as Category[]
export const statuses = ['Pending','Approved','Rejected','Completed'] as const
export type Status = typeof statuses[number]
export const roles = ['Student','Teacher','Administrator'] as const
export type Person = { id: string | number; name: string; email: string; role: typeof roles[number] }
export type Material = { id: Person['id']; code: string; name: string; category: string; stock: number; reserved: number; threshold: number; retired?: boolean | null }
export type Ticket = { id: Person['id']; code: string; category: Category; requester: string; material?: Material['id'] | null; quantity?: number | null; details: Record<string,string>; status: Status; comment?: string | null; createdAt: string }
export type Setting = { category: Category; description: string; enabled: boolean; labels?: Record<string,string> }
export type Movement = { id: Person['id']; name: string; change: number; reservedChange: number; reason: string; createdAt: string }
export type Hub = { person: Person; requests: Ticket[]; materials: Material[]; settings: Setting[]; people: Person[]; history: Movement[] }
export const available = (m: Material) => m.stock - m.reserved
export const stockStatus = (m: Material) => available(m) === 0 ? 'Out of stock' : available(m) <= m.threshold ? 'Low stock' : 'Available'
export const transitions: Record<Status,Status[]> = { Pending:['Approved','Rejected'], Approved:['Completed','Rejected'], Rejected:['Pending'], Completed:[] }
export const options: Record<string,string[]> = { 'Request type':['IN','OUT'], 'Printing type':['Black & white','Full color','Double-sided'], 'Type of support required':['Venue setup','Audio / visual','Equipment','Staff support','Other'] }
export const optional = (label: string) => label.startsWith('Additional')
export const defaults = keys.map(category => ({category, description:categories[category].description,enabled:true}))
