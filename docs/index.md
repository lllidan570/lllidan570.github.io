---
layout: false
---
<a class="ai-ideas-fallback" href="/ai-ideas/">打开「AI的奇思妙想」</a>

<style>
.ai-ideas-fallback{display:inline-block;margin:1.25rem;padding:.65rem 1rem;border-radius:999px;background:#263727;color:#fff;font:600 1rem/1.5 system-ui,sans-serif;text-underline-offset:.2em}
</style>

<!-- 双首页随机跳转：每次打开 50/50 在电影首页 /cinema/ 与空间首页 /space/ 之间随机 -->
<script setup>
import { onMounted } from 'vue'
onMounted(() => {
  const target = Math.random() < 0.5 ? '/cinema/' : '/space/'
  window.location.replace(target)
})
</script>
