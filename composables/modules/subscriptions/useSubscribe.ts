import { ref } from 'vue'
import { subscriptions_api } from '@/api_factory/modules/subscriptions'
import { useCustomToast } from '@/composables/core/useCustomToast'
import { useAttribution } from '@/composables/core/useAttribution'

export const useSubscribe = () => {
  const loading = ref(false)
  const { showToast } = useCustomToast()
  const route = useRoute()
  const { getAttribution } = useAttribution()

  const subscribe = async (email: string) => {
    if (!email) {
      showToast({
        title: 'Validation Error',
        message: 'Please provide a valid email address.',
        toastType: 'error'
      })
      return false
    }

    loading.value = true
    try {
      await subscriptions_api.$_create_subscription({
        email,
        subscribedTo: ['All'],
        attribution: getAttribution(route.path, 'newsletter'),
      })
      showToast({
        title: 'Subscription Successful',
        message: 'You are subscribed to MedLabConvo updates.',
        toastType: 'success'
      })
      return true
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Failed to subscribe. Please try again later.'
      showToast({
        title: 'Subscription Failed',
        message: msg,
        toastType: 'error'
      })
      return false
    } finally {
      loading.value = false
    }
  }

  return { subscribe, loading }
}
