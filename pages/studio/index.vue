<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { studio_api, type StudioItem, type StudioType } from '@/api_factory/modules/studio'

const route = useRoute()
const items = ref<StudioItem[]>([])
const loading = ref(true)
const active = ref<'all' | StudioType>((route.query.type as StudioType) || 'all')

const tabs = [
  { key: 'all', label: 'All' },
  { key: 'note', label: 'Notes' },
  { key: 'chat', label: 'Conversations' },
  { key: 'live', label: 'Live' },
  { key: 'recording', label: 'Recordings' },
  { key: 'podcast', label: 'Podcasts' },
  { key: 'video', label: 'Videos' },
] as const

const labels: Record<string, string> = { note: 'Note', chat: 'Conversation', live: 'Live', recording: 'Recording', podcast: 'Podcast', video: 'Video' }
const filtered = computed(() => active.value === 'all' ? items.value : items.value.filter(item => item.type === active.value))
const formatDate = (value?: string) => value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

onMounted(async () => {
  try {
    const res = await studio_api.$_get_public()
    items.value = res.data || []
  } finally {
    loading.value = false
  }
})

useHead({ title: 'Studio | Notes, conversations and live sessions | MedLabConvo', meta: [{ name: 'description', content: 'Short notes, conversations, live sessions and recordings from the MedLabConvo team.' }] })
</script>

<template>
  <main class="bg-[#f7f9f8]">
    <section class="bg-[#033958] py-16 text-white sm:py-20">
      <div class="site-container">
        <p class="site-eyebrow !text-white/65 before:!bg-[#DE6129]">MedLabConvo Studio</p>
        <h1 class="site-display mt-4 max-w-3xl text-[clamp(2.4rem,5vw,4rem)] !text-white">More than the article.</h1>
        <p class="mt-4 max-w-xl text-[0.95rem] leading-7 text-white/60">Notes from the team, conversations worth following, live sessions and recordings from the laboratory.</p>
      </div>
    </section>

    <div class="site-container py-10 sm:py-14">
      <div class="flex flex-wrap gap-2">
        <button v-for="tab in tabs" :key="tab.key" class="rounded-full border px-3.5 py-1.5 text-[10px] font-bold transition" :class="active === tab.key ? 'border-[#27628C] bg-[#27628C] text-white' : 'border-[#dfe7ee] bg-white text-[#5f7482] hover:border-[#27628C]/40'" @click="active = tab.key">{{ tab.label }}</button>
      </div>

      <div v-if="loading" class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div v-for="i in 6" :key="i" class="site-skeleton h-64" />
      </div>
      <div v-else-if="filtered.length" class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <NuxtLink v-for="item in filtered" :key="item._id" :to="`/studio/${item.slug}`" class="group overflow-hidden rounded-2xl border border-[#e4ebf0] bg-white transition hover:-translate-y-0.5 hover:border-[#27628C]/30 hover:shadow-[0_16px_40px_rgba(10,32,43,0.08)]">
          <div v-if="item.coverImage" class="aspect-[16/10] overflow-hidden"><img :src="item.coverImage" :alt="item.title" class="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /></div>
          <div class="p-5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[9px] font-bold uppercase tracking-[0.12em] text-[#27628C]">{{ labels[item.type] }}</span>
              <span v-if="item.status === 'live'" class="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[8px] font-bold uppercase text-rose-600"><span class="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" /> Live</span>
            </div>
            <h2 class="mt-3 text-[1.1rem] font-bold leading-snug tracking-[-0.02em] text-[#0a202b]">{{ item.title }}</h2>
            <p class="mt-2 line-clamp-3 text-[11px] leading-6 text-[#5f7482]">{{ item.body }}</p>
            <p class="mt-4 text-[9.5px] text-[#8a9ba5]">{{ item.status === 'live' ? 'Happening now' : formatDate(item.publishedAt || item.scheduledAt) }}</p>
          </div>
        </NuxtLink>
      </div>
      <div v-else class="site-card mt-6 px-6 py-16 text-center">
        <h2 class="text-lg font-bold text-[#0a202b]">Nothing published here yet.</h2>
        <p class="mt-1 text-[12px] text-[#5f7482]">Check back soon for notes, conversations and live sessions.</p>
      </div>
    </div>
  </main>
</template>
