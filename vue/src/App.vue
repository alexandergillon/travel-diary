<!--
  App.vue

  The main Vue application.
-->
<template>
  <div :id="MAP_DIV_ID" />
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import { Map } from "maplibre-gl";
import { MAP_DIV_ID } from "@/utils/constants";

onMounted(() => {
  const map = new Map({
    container: MAP_DIV_ID,
    style: "https://tiles.openfreemap.org/styles/liberty",
    center: [0, 0], // [lng, lat]
    zoom: 1,
  });

  map.on("style.load", () => {
    map.setProjection({ type: "globe" });
  });
});
</script>
