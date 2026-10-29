// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2024-11-01",
  devtools: { enabled: true },
  modules: ["@nuxtjs/tailwindcss", "@pinia/nuxt", "@nuxtjs/i18n", "@nuxt/eslint"],
  css: ["~/assets/css/main.css"],
  app: {
    head: {
      link: [{ rel: "icon", type: "image/x-icon", href: "/favicon.ico" }],
      script: [
        {
          // Apply the saved theme before first paint so there is no flash.
          // Light is the default; ThemeSwitch.vue keeps it in sync afterwards.
          innerHTML:
            "try{var d=localStorage.getItem('theme')==='dark';document.documentElement.classList.add(d?'dark':'light')}catch(e){document.documentElement.classList.add('light')}",
          tagPosition: "head",
        },
      ],
    },
  },
  runtimeConfig: {
    // Server-side rendering calls the API over the private network when set
    // (NUXT_API_BASE_URL_SERVER, e.g. http://backend:4000/api in Docker); the
    // browser always uses the public address below.
    apiBaseUrlServer: "",
    public: {
      apiBaseUrl: process.env.NUXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api",
    },
  },
  i18n: {
    // The shop is Thai; staff may also use Lao or English.
    locales: [
      { code: "th", name: "ไทย", file: "th.json" },
      { code: "lo", name: "ລາວ", file: "lo.json" },
      { code: "en", name: "English", file: "en.json" },
    ],
    defaultLocale: "th",
    strategy: "no_prefix",
    compilation: { strictMessage: false },
  },
});
