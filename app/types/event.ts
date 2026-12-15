export interface Event {
  id: number
  title: string
  slug: string
  description: string | null
  content: string | null
  start_time: string // ISO
  end_time: string | null
  location: string | null
  image_url: string | null
  color: string | null
  is_public: boolean
  attendees_count: number
  is_attending: boolean
  is_past: boolean
  status: 'active' | 'cancelled'
}

export interface AttendResponse {
  attending: boolean
  count: number
}