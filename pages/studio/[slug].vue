<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { studio_api, type StudioItem } from '@/api_factory/modules/studio'

const route = useRoute()
const item = ref<StudioItem | null>(null)
const loading = ref(true)
const messages = ref<any[]>([])
const messageName = ref('')
const messageBody = ref('')
const posting = ref(false)
const labels: Record<string, string> = { note: 'Note', chat: 'Conversation', live: 'Live session', recording: 'Recording' }
const date = computed(() => item.value?.publishedAt || item.value?.scheduledAt)
const formattedDate = computed(() => date.value ? new Date(date.value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '')

onMounted(async () => {
  try {
    const res = await studio_api.$_get_public_by_slug(String(route.params.slug))
    item.value = res.data
    if (item.value?.type === 'chat') {
      const messagesRes = await studio_api.$_get_messages(item.value._id)
      messages.value = messagesRes.data || []
    }
  } finally { loading.value = false }
})
const postMessage = async () => {
  if (!item.value?._id || !messageName.value.trim() || !messageBody.value.trim()) return
  posting.value = true
  try {
    const res = await studio_api.$_add_message(item.value._id, { name: messageName.value.trim(), body: messageBody.value.trim() })
    messages.value.push(res.data)
    messageBody.value = ''
  } finally { posting.value = false }
}
</script>

<template>
  <main class="bg-white">
    <section v-if="loading" class="site-container py-20"><div class="site-skeleton h-96" /></section>
    <section v-else-if="item" class="site-container max-w-4xl py-12 sm:py-16">
      <NuxtLink to="/studio" class="site-link-arrow text-[10px]">Back to Studio</NuxtLink>
      <div class="mt-6 flex flex-wrap items-center gap-2">
        <span class="site-chip">{{ labels[item.type] }}</span>
        <span v-if="item.status === 'live'" class="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-[9px] font-bold uppercase text-rose-600"><span class="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" /> Live now</span>
        <span class="text-[10px] text-[#8a9ba5]">{{ formattedDate }}</span>
      </div>
      <h1 class="mt-4 text-[clamp(2rem,4vw,3.2rem)] font-bold leading-[1.08] tracking-[-0.045em] text-[#0a202b]">{{ item.title }}</h1>
      <p v-if="item.participants?.length" class="mt-3 text-[11px] font-semibold text-[#27628C]">{{ item.participants.join(' · ') }}</p>
      <div v-if="item.coverImage" class="mt-7 overflow-hidden rounded-2xl border border-[#e4ebf0]"><img :src="item.coverImage" :alt="item.title" class="w-full object-cover" /></div>

      <div v-if="item.type === 'live'" class="mt-8 rounded-2xl border border-[#e4ebf0] bg-[#f7f9f8] p-5">
        <p class="text-[10px] font-bold uppercase tracking-[0.12em] text-[#27628C]">{{ item.status === 'live' ? 'Live session' : 'Session details' }}</p>
        <a v-if="item.streamUrl" :href="item.streamUrl" target="_blank" rel="noopener noreferrer" class="site-btn site-btn-primary mt-3">Join the session <Icon name="lucide:arrow-up-right" class="h-4 w-4" /></a>
        <p v-else class="mt-2 text-[12px] text-[#5f7482]">Stream link will appear here.</p>
      </div>

      <div v-if="item.type === 'recording' && item.mediaUrl" class="mt-8">
        <video v-if="item.mediaUrl.match(/\.(mp4|webm|mov)(\?|$)/i)" :src="item.mediaUrl" controls class="w-full rounded-2xl border border-[#e4ebf0]" />
        <audio v-else :src="item.mediaUrl" controls class="w-full" />
      </div>

      <div v-if="item.body" class="mt-8 whitespace-pre-line text-[1.02rem] leading-8 text-[#283f4d]">{{ item.body }}</div>

      <section v-if="item.type === 'chat'" class="mt-10 border-t border-[#e4ebf0] pt-6">
        <h2 class="text-[1.15rem] font-bold text-[#0a202b]">The thread</h2>
        <div class="mt-4 space-y-3">
          <div v-for="message in messages" :key="message._id" class="rounded-xl border border-[#e4ebf0] bg-[#fbfcfc] p-4">
            <p class="text-[10px] font-bold text-[#27628C]">{{ message.name }}</p>
            <p class="mt-1 whitespace-pre-line text-[12px] leading-6 text-[#3b5361]">{{ message.body }}</p>
          </div>
          <p v-if="!messages.length" class="rounded-xl border border-dashed border-[#e4ebf0] px-4 py-6 text-center text-[11px] text-[#8a9ba5]">Be the first to reply to this thread.</p>
        </div>
        <div class="mt-4 rounded-xl border border-[#e4ebf0] bg-[#fbfcfc] p-4">
          <input v-model="messageName" class="h-9 w-full rounded-lg border border-[#dfe7ee] bg-white px-3 text-[11px] outline-none focus:border-[#27628C]/40" placeholder="Your name" />
          <textarea v-model="messageBody" rows="3" class="mt-2 w-full resize-y rounded-lg border border-[#dfe7ee] bg-white px-3 py-2.5 text-[12px] leading-6 outline-none placeholder:text-[#b6c2cd] focus:border-[#27628C]/40" placeholder="Add to the conversation…" />
          <button type="button" class="site-btn site-btn-primary mt-2 min-h-0 px-4 py-2 text-[10.5px]" :disabled="posting || !messageName.trim() || !messageBody.trim()" @click="postMessage">{{ posting ? 'Posting…' : 'Post message' }}</button>
        </div>
      </section>
      <div v-if="item.tags?.length" class="mt-8 flex flex-wrap gap-1.5"><span v-for="tag in item.tags" :key="tag" class="rounded-full bg-[#eef5f9] px-2.5 py-1 text-[9px] font-semibold text-[#27628C]">{{ tag }}</span></div>
    </section>
    <section v-else class="site-container py-20"><div class="site-card mx-auto max-w-lg p-8 text-center"><h1 class="text-lg font-bold">This update could not be found.</h1><NuxtLink to="/studio" class="site-btn site-btn-primary mt-5">Back to Studio</NuxtLink></div></section>
  </main>
</template>
