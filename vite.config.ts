import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rolldownOptions: {
      input: {
        popup: "index.html",
        welcome: "welcome.html",
        background: "src/background.ts",
      },
      output: {
        // The manifest refers to background.js by name, so it can't be hashed.
        entryFileNames: ({ name }) =>
          name === "background" ? "background.js" : "assets/[name]-[hash].js",
      },
    },
  },
});
