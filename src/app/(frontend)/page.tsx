import type { Metadata } from 'next'
import RequestHub from './request-hub'

export const metadata: Metadata = {
  title: 'RequestHub – Request Form Management System',
  description: 'A unified school workspace for requests, approvals, and material inventory.',
}

export default function HomePage() {
  return <RequestHub now={new Date().toISOString()}/>
}
