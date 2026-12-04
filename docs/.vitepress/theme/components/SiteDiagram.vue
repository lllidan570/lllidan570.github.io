<script setup lang="ts">
import { useData } from 'vitepress'
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

const props = defineProps<{ source: string }>()
const { isDark } = useData()
const id = `diagram-${useId()}`
const graph = computed(() => decodeURIComponent(props.source))
const diagram = ref<HTMLElement | null>(null)
const ready = ref(false)
const failed = ref(false)
let revision = 0

async function renderDiagram() {
  const version = ++revision
  try {
    const { default: mermaid } = await import('mermaid')
    if (version !== revision || !diagram.value) return
    mermaid.initialize({ startOnLoad: false, theme: isDark.value ? 'dark' : 'default', securityLevel: 'strict' })
    const { svg, bindFunctions } = await mermaid.render(`${id}-${version}`, graph.value)
    if (version !== revision || !diagram.value) return
    diagram.value.innerHTML = svg
    bindFunctions?.(diagram.value)
    ready.value = true
    failed.value = false
  } catch {
    if (version === revision) failed.value = true
  }
}

onMounted(renderDiagram)
watch([isDark, graph], renderDiagram)
onBeforeUnmount(() => { revision++ })
</script>

<template>
  <figure class="site-diagram">
    <div v-show="ready" ref="diagram" class="site-diagram__drawing"></div>
    <details v-if="!ready || failed" :open="failed">
      <summary>{{ failed ? '图表加载失败，查看源代码' : '查看图表源代码' }}</summary>
      <pre><code>{{ graph }}</code></pre>
    </details>
  </figure>
</template>

<style scoped>
.site-diagram { margin: 1.5rem 0; }
.site-diagram__drawing { overflow: auto; }
.site-diagram__drawing :deep(svg) { display: block; margin: 0 auto; }
.site-diagram summary { cursor: pointer; }
</style>
