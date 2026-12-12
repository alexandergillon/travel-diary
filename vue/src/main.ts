import { createApp } from "vue";
import App from "@/App.vue";
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "@/assets/style.css";
import "maplibre-gl/dist/maplibre-gl.css";

setWorkerUrl(workerUrl);
createApp(App).mount("#app");
