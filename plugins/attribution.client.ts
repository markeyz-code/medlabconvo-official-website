import { nextTick } from 'vue'
import { useAttribution } from '@/composables/core/useAttribution'

export default defineNuxtPlugin(() => {
  const { capture } = useAttribution()
  const router = useRouter()

  capture()
  router.afterEach(() => nextTick(() => capture()))
})
