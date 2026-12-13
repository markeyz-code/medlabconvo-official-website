import { GATEWAY_ENDPOINT } from '../axios.config'

export const liveStudio_api = {
  $_get_room: (roomId: string) => GATEWAY_ENDPOINT.get(`/live-studio/rooms/${roomId}`),
  $_get_guest_token: (payload: { roomName: string; name: string }) => GATEWAY_ENDPOINT.post('/live-studio/livekit/guest-token', payload),
}
