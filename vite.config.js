import { defineConfig } from "vite";
import { readdirSync } from "node:fs";
import { createHash } from "node:crypto";
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("three/build/three.core")) return "geometry";
          if (id.includes("three/build/three.module")) return "renderer";
        },
      },
    },
  },
  plugins: [
    {
      name: "offline-expedition",
      apply: "build",
      enforce: "post",
      generateBundle(_, bundle) {
        const paths = [
          "./",
          "./index.html",
          "./manifest.webmanifest",
          "./grain.svg",
          ...Object.keys(bundle)
            .filter((k) => k !== "index.html")
            .map((k) => "./" + k),
          ...readdirSync("public/icons").map((f) => "./icons/" + f),
        ];
        const revision = createHash("sha256")
          .update(paths.join())
          .digest("hex")
          .slice(0, 12);
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: `
const version="wild-origins-${revision}"
const paths=${JSON.stringify(paths)}
self.addEventListener("install",e=>e.waitUntil(caches.open(version).then(c=>c.addAll(paths))))
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("wild-origins-")&&k!==version).map(k=>caches.delete(k)))).then(()=>clients.claim())))
self.addEventListener("fetch",e=>{
 if(e.request.method!=="GET"||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(version).then(async c=>await c.match(e.request,{ignoreSearch:true,ignoreVary:true})||fetch(e.request)))
})
`,
        });
      },
    },
  ],
});
