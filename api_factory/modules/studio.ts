import { GATEWAY_ENDPOINT } from '../axios.config'

export type StudioType = 'note' | 'chat' | 'live' | 'recording' | 'podcast' | 'video'

export type StudioItem = {
  _id: string
  type: StudioType
  title: string
  slug: string
  body?: string
  subtitle?: string
  coverImage?: string
  mediaUrl?: string
  streamUrl?: string
  status: 'published' | 'live' | 'ended'
  publishedAt?: string
  scheduledAt?: string
  duration?: number
  participants?: string[]
  tags?: string[]
  authorName?: string
  createdAt?: string
}

export const studio_api = {
  $_get_public: () => GATEWAY_ENDPOINT.get('/studio/public'),
  $_get_public_by_slug: (slug: string) => GATEWAY_ENDPOINT.get(`/studio/public/${slug}`),
  $_get_messages: (id: string) => GATEWAY_ENDPOINT.get(`/studio/public/${id}/messages`),
  $_add_message: (id: string, payload: { name: string; body: string; title?: string; parentId?: string; mediaUrl?: string }) => GATEWAY_ENDPOINT.post(`/studio/public/${id}/messages`, payload),
}
