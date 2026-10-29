export default defineNuxtConfig({
  compatibilityDate: '2026-06-22',
  devtools: { enabled: true },
  // ลบบรรทัด css: [...] ออก
  modules: [
    '@nuxtjs/tailwindcss'
  ],
  tailwindcss: {
    cssPath: '~/assets/css/tailwind.css'
  },
  imports: {
    dirs: [
      'viewmodels',
      'models',
      'services'
    ]
  }
})