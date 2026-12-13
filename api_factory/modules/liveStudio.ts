import { GATEWAY_ENDPOINT } from '../axios.config'

export const liveStudio_api = {
  $_get_room: (roomId: string) => GATEWAY_ENDPOINT.get(`/live-studio/rooms/${roomId}`),
}
