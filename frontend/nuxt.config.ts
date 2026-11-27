// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2024-11-01",
  devtools: { enabled: false },
  modules: ["@nuxtjs/tailwindcss", "@pinia/nuxt", "@nuxtjs/i18n", "@nuxt/eslint"],
  css: ["~/assets/css/main.css"],
  app: {
    head: {
      link: [
        { rel: "icon", type: "image/png", href: "/favicon.png" },
        { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
        // Home-screen app (PWA): needed on iPhone before it allows notifications.
        { rel: "manifest", href: "/manifest.webmanifest" },
        { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      ],
      meta: [
        { name: "theme-color", content: "#1D4ED8" },
        { name: "apple-mobile-web-app-capable", content: "yes" },
      ],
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
      // "Continue with Google" (NUXT_PUBLIC_GOOGLE_CLIENT_ID); empty = the button is not shown.
      googleClientId: process.env.NUXT_PUBLIC_GOOGLE_CLIENT_ID || "",
      // "Continue with Facebook" (NUXT_PUBLIC_FACEBOOK_APP_ID); empty = the button is not shown.
      facebookAppId: process.env.NUXT_PUBLIC_FACEBOOK_APP_ID || "",
      // The shop's public address (NUXT_PUBLIC_SITE_URL = PUBLIC_URL): canonical links, sitemap, structured data.
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || "",
    },
  },
  i18n: {
    // Lao first (the default); English for everyone else.
    locales: [
      { code: "lo", name: "ລາວ", file: "lo.json" },
      { code: "en", name: "English", file: "en.json" },
    ],
    defaultLocale: "lo",
    // The language is the visitor's choice, never the browser's (see plugins/locale.ts).
    detectBrowserLanguage: false,
    strategy: "no_prefix",
    compilation: { strictMessage: false },
  },
});
