---
layout: false
title: lllidan - 个人博客
titleTemplate: false
description: lllidan 的中文技术笔记。按主题浏览 Java、Linux、Docker、MySQL、Git、设计模式和技术选型，或在站内搜索全文。
---

<main class="home-fallback">
  <h1>lllidan - 个人博客</h1>
  <p>Java、Linux、Docker、MySQL、Git、设计模式和技术选型的中文学习笔记。</p>
  <nav aria-label="博客入口">
    <a href="/Notes/?search=1">搜索笔记</a>
    <a href="/Notes/">按主题浏览</a>
    <a href="/ai-ideas/">AI的奇思妙想</a>
  </nav>
</main>

<style>
.home-fallback { max-width: 680px; margin: 12vh auto; padding: 0 24px; font: 1rem/1.6 system-ui,sans-serif; }
.home-fallback h1 { font-size: clamp(1.6rem, 6vw, 2.5rem); }
.home-fallback nav { display: flex; flex-wrap: wrap; gap: 1rem; margin-top: 1rem; }
.home-fallback a { color: var(--vp-c-brand-1); text-decoration: underline; text-underline-offset: .2em; }
</style>

<!-- 双首页随机跳转：每次打开 50/50 在电影首页 /cinema/ 与空间首页 /space/ 之间随机 -->
<script setup>
import { onMounted } from 'vue'
onMounted(() => {
  const target = Math.random() < 0.5 ? '/cinema/' : '/space/'
  window.location.replace(target)
})
</script>
