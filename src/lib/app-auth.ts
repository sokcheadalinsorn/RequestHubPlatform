import 'server-only'
import { cookies } from 'next/headers'
import { getPayload, JWTAuthentication } from 'payload'
import config from '@/payload.config'

export const payloadClient = () => getPayload({config})
export function createAppAuth(collection: 'users') {
  return {
    async current() {
      const token=(await cookies()).get('app-session')?.value
      if (!token) return null
      const payload=await payloadClient()
      // Use Payload's native verifier directly so only the app session is
      // considered, even when the configured strategy chain is CMS-only.
      const {user}=await JWTAuthentication({payload,headers:new Headers({Authorization:`JWT ${token}`,DisableAutologin:'true'})})
      return user?.collection===collection ? user : null
    },
    async login(email:string,password:string) {
      const payload=await payloadClient()
      const {token}=await payload.login({collection,data:{email,password},overrideAccess:false})
      if (!token) throw new Error('Unable to sign in.')
      const local=process.env.NODE_ENV!=='production' && !process.env.FIGMA_PUBLIC_URL
      ;(await cookies()).set('app-session',token,{httpOnly:true,secure:!local,sameSite:local?'lax':'none',partitioned:!local,path:'/',maxAge:28800})
    },
    async logout() {
      const local=process.env.NODE_ENV!=='production' && !process.env.FIGMA_PUBLIC_URL
      ;(await cookies()).set('app-session','',{httpOnly:true,secure:!local,sameSite:local?'lax':'none',partitioned:!local,path:'/',maxAge:0})
    },
  }
}
export const auth=createAppAuth('users')
