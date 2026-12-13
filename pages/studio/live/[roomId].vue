<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { Room, RoomEvent, Track } from 'livekit-client'
import { liveStudio_api } from '@/api_factory/modules/liveStudio'
import { useCustomToast } from '@/composables/core/useCustomToast'

definePageMeta({ layout: false })
const route = useRoute()
const { showToast } = useCustomToast()
const roomId = String(route.params.roomId)
const room = ref<any>(null)
const loading = ref(true)
const closed = ref(false)
const joined = ref(false)
const joining = ref(false)
const name = ref('')
const localStream = ref<MediaStream | null>(null)
const localVideo = ref<HTMLVideoElement | null>(null)
const peers = ref<any[]>([])
const audioOn = ref(true)
const videoOn = ref(true)
let lkRoom: Room | null = null

const attachLocal = () => nextTick(() => { if (localVideo.value && localStream.value) localVideo.value.srcObject = localStream.value })
const updateLocalStream = () => {
  if (!lkRoom) return
  const tracks: MediaStreamTrack[] = []
  const cam = lkRoom.localParticipant.getTrackPublication(Track.Source.Camera)?.track
  const mic = lkRoom.localParticipant.getTrackPublication(Track.Source.Microphone)?.track
  if (cam) tracks.push(cam.mediaStreamTrack)
  if (mic) tracks.push(mic.mediaStreamTrack)
  localStream.value = tracks.length ? new MediaStream(tracks) : null
  attachLocal()
}
const updatePeers = () => {
  if (!lkRoom) return
  peers.value = [...lkRoom.remoteParticipants.values()].map(participant => {
    const screen = participant.getTrackPublication(Track.Source.ScreenShare)?.track
    const camera = participant.getTrackPublication(Track.Source.Camera)?.track
    const mic = participant.getTrackPublication(Track.Source.Microphone)?.track
    const tracks: MediaStreamTrack[] = []
    if (screen) tracks.push(screen.mediaStreamTrack)
    else if (camera) tracks.push(camera.mediaStreamTrack)
    if (mic) tracks.push(mic.mediaStreamTrack)
    return { socketId: participant.identity, name: participant.name || 'Guest', stream: tracks.length ? new MediaStream(tracks) : null, audio: participant.isMicrophoneEnabled, video: participant.isCameraEnabled }
  })
}
const sync = () => { updateLocalStream(); updatePeers() }

const join = async () => {
  if (!name.value.trim()) return
  joining.value = true
  try {
    const auth = await liveStudio_api.$_get_guest_token({ roomName: roomId, name: name.value.trim() })
    if (auth.data?.closed) { closed.value = true; return }
    lkRoom = new Room({ adaptiveStream: true, dynacast: true })
    ;[RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted, RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished, RoomEvent.ActiveSpeakersChanged].forEach(event => lkRoom!.on(event, sync))
    await lkRoom.connect(auth.data.url, auth.data.token)
    await lkRoom.localParticipant.setCameraEnabled(true).catch(() => {})
    await lkRoom.localParticipant.setMicrophoneEnabled(true).catch(() => {})
    joined.value = true
    sync()
  } catch (error: any) {
    showToast({ title: 'Could not join', message: error?.response?.data?.message || 'The studio may have closed.', toastType: 'error' })
  } finally { joining.value = false }
}

const toggleAudio = async () => {
  if (!lkRoom) return
  audioOn.value = !audioOn.value
  await lkRoom.localParticipant.setMicrophoneEnabled(audioOn.value)
}
const toggleVideo = async () => {
  if (!lkRoom) return
  videoOn.value = !videoOn.value
  await lkRoom.localParticipant.setCameraEnabled(videoOn.value)
}
const leave = () => {
  lkRoom?.disconnect(); lkRoom = null
  localStream.value?.getTracks().forEach(t => t.stop()); localStream.value = null
  peers.value = []
  joined.value = false
}

onMounted(async () => {
  try {
    const res = await liveStudio_api.$_get_room(roomId)
    room.value = res.data
    closed.value = Boolean(res.data?.closed)
  } finally { loading.value = false }
})
onBeforeUnmount(leave)
useHead({ title: room.value?.title ? `${room.value.title} | Live studio` : 'Live studio | MedLabConvo' })
</script>

<template>
  <main class="min-h-screen bg-[#0b0d10] text-white">
    <div v-if="loading" class="flex min-h-screen items-center justify-center text-sm text-white/40">Loading studio…</div>
    <div v-else-if="closed || !room" class="flex min-h-screen items-center justify-center px-5 text-center"><div><h1 class="text-xl font-bold">This studio has closed.</h1><p class="mt-2 text-sm text-white/40">Ask the host for a new invite link.</p><NuxtLink to="/studio" class="site-btn site-btn-light mt-5">Back to Studio</NuxtLink></div></div>
    <div v-else-if="!joined" class="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <p class="text-[10px] font-bold uppercase tracking-[0.16em] text-[#f1a37f]">Live studio</p>
      <h1 class="mt-2 text-[2rem] font-bold tracking-[-0.04em]">{{ room.title }}</h1>
      <p class="mt-2 text-sm text-white/45">Hosted by {{ room.hostName }}</p>
      <div class="mt-7 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <label class="text-[10px] font-semibold text-white/50">Your name</label>
        <input v-model="name" class="mt-1.5 h-11 w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 text-sm text-white outline-none focus:border-[#f1a37f]/60" placeholder="How guests will see you" />
        <button class="mt-3 flex h-11 w-full items-center justify-center rounded-lg bg-[#27628C] text-sm font-bold hover:bg-[#1F5378] disabled:opacity-50" :disabled="joining || !name.trim()" @click="join">{{ joining ? 'Joining…' : 'Join studio' }}</button>
      </div>
      <p class="mt-3 text-[9px] text-white/25">By joining you allow camera and microphone access.</p>
    </div>
    <div v-else class="flex min-h-screen flex-col">
      <div class="flex items-center justify-between border-b border-white/10 px-4 py-3"><div><p class="text-[9px] font-bold uppercase tracking-[0.12em] text-[#f1a37f]">Live now</p><p class="text-[11px] text-white/50">{{ room.title }} · {{ peers.length + 1 }} in room</p></div><button class="text-[10px] text-white/40" @click="leave">Leave</button></div>
      <div class="grid flex-1 grid-cols-1 gap-2 p-3 md:grid-cols-2">
        <div class="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-xl bg-black/50"><video ref="localVideo" autoplay muted playsinline class="h-full w-full object-cover" /><span class="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-[9px]">{{ name }} (you)</span></div>
        <div v-for="peer in peers" :key="peer.socketId" class="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-xl bg-black/50"><video :srcObject="peer.stream" autoplay playsinline class="h-full w-full object-cover" /><span class="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-[9px]">{{ peer.name }}</span></div>
      </div>
      <div class="flex justify-center gap-2 border-t border-white/10 p-3"><button class="site-btn site-btn-light !bg-white/10 !text-white" @click="toggleAudio">{{ audioOn ? 'Mute' : 'Unmute' }}</button><button class="site-btn site-btn-light !bg-white/10 !text-white" @click="toggleVideo">{{ videoOn ? 'Camera off' : 'Camera on' }}</button></div>
    </div>
  </main>
</template>
