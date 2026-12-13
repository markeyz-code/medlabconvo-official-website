<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { io, type Socket } from 'socket.io-client'
import { liveStudio_api } from '@/api_factory/modules/liveStudio'
import { useCustomToast } from '@/composables/core/useCustomToast'

definePageMeta({ layout: false })

const route = useRoute()
const { showToast } = useCustomToast()
const roomId = String(route.params.roomId)
const apiBase = (import.meta.env.VITE_BASE_URL as string) || ''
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
const socket = ref<Socket | null>(null)
let pcs = new Map<string, RTCPeerConnection>()

const attachLocal = () => nextTick(() => { if (localVideo.value && localStream.value) localVideo.value.srcObject = localStream.value })
const makePeer = (socketId: string, initiator: boolean) => {
  if (!localStream.value) return null
  const existing = pcs.get(socketId)
  if (existing) return existing
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
  pcs.set(socketId, pc)
  localStream.value.getTracks().forEach(track => pc.addTrack(track, localStream.value!))
  pc.onicecandidate = e => { if (e.candidate) socket.value?.emit('live:signal', { to: socketId, signal: { candidate: e.candidate } }) }
  pc.ontrack = e => { const peer = peers.value.find(p => p.socketId === socketId); if (peer) peer.stream = e.streams[0] }
  pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) { peers.value = peers.value.filter(p => p.socketId !== socketId); pcs.delete(socketId) } }
  if (initiator) pc.createOffer().then(async offer => { await pc.setLocalDescription(offer); socket.value?.emit('live:signal', { to: socketId, signal: { sdp: pc.localDescription } }) })
  return pc
}

const join = async () => {
  if (!name.value.trim()) return
  joining.value = true
  try {
    localStream.value = await navigator.mediaDevices.getUserMedia({ audio: true, video: true })
    attachLocal()
    socket.value = io(apiBase, { transports: ['websocket'] })
    socket.value.on('connect', () => socket.value?.emit('live:join', { roomId, name: name.value.trim(), role: 'guest' }))
    socket.value.on('live:joined', (payload: any) => {
      joined.value = true
      peers.value = (payload.peers || []).map((p: any) => ({ ...p, stream: null }))
      nextTick(attachLocal)
      for (const peer of payload.peers || []) makePeer(peer.socketId, true)
    })
    socket.value.on('live:peer-joined', (peer: any) => { if (!peers.value.find(p => p.socketId === peer.socketId)) peers.value.push({ ...peer, stream: null }) })
    socket.value.on('live:peer-left', ({ socketId }: any) => { peers.value = peers.value.filter(p => p.socketId !== socketId); pcs.get(socketId)?.close(); pcs.delete(socketId) })
    socket.value.on('live:peer-state', (peer: any) => { const found = peers.value.find(p => p.socketId === peer.socketId); if (found) Object.assign(found, peer) })
    socket.value.on('live:signal', async ({ from, signal }: any) => {
      let pc = pcs.get(from)
      if (!pc) pc = makePeer(from, false) as RTCPeerConnection
      if (!pc) return
      if (signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp))
        if (signal.sdp.type === 'offer') {
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          socket.value?.emit('live:signal', { to: from, signal: { sdp: pc.localDescription } })
        }
      } else if (signal.candidate) await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {})
    })
    socket.value.on('live:error', ({ message }: any) => showToast({ title: 'Studio closed', message, toastType: 'error' }))
  } catch {
    showToast({ title: 'Camera unavailable', message: 'Allow camera and microphone access to join.', toastType: 'error' })
  } finally { joining.value = false }
}

const toggleAudio = () => {
  if (!localStream.value) return
  audioOn.value = !audioOn.value
  localStream.value.getAudioTracks().forEach(t => t.enabled = audioOn.value)
  socket.value?.emit('live:media-state', { audio: audioOn.value })
}
const toggleVideo = () => {
  if (!localStream.value) return
  videoOn.value = !videoOn.value
  localStream.value.getVideoTracks().forEach(t => t.enabled = videoOn.value)
  socket.value?.emit('live:media-state', { video: videoOn.value })
}
const leave = () => {
  socket.value?.emit('live:leave')
  socket.value?.disconnect()
  localStream.value?.getTracks().forEach(t => t.stop())
  pcs.forEach(pc => pc.close())
  pcs.clear()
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
