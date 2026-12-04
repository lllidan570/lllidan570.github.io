---
title: 学习笔记
description: 按主题浏览 lllidan 的学习笔记，或直接搜索 Java、Linux、Docker、MySQL、Git 和 AI 工具等技术文章。
aside: false
comment: false
---

<script setup>
import { nextTick, onMounted } from 'vue'

function openSearch() {
  document.querySelector('#local-search button')?.click()
}

onMounted(async () => {
  const url = new URL(location.href)
  if (url.searchParams.get('search') !== '1') return
  await nextTick()
  openSearch()
  url.searchParams.delete('search')
  history.replaceState(history.state, '', url)
})
</script>

# 学习笔记

按主题找一篇入门笔记，或搜索全文和章节标题。

<button class="notes-search" type="button" @click="openSearch">搜索笔记</button>

## 编程语言

- [Java](/Notes/Lang/Java/第一阶段/00.Java-环境配置) · Windows 环境配置到集合、多线程和反射
- [Shell](/Notes/Lang/Shell/00.Shell-脚本-学习笔记) · 脚本语法和命令行自动化
- [Python](/Notes/Lang/Python/01.pip-常用命令) · pip 和包管理
- [Markdown](/Notes/Lang/Markdown/00.Markdown-入门教程) · 基础语法与文档排版

## 系统运维与数据

- [Linux](/Notes/Sys/Linux/00.Linux-学习笔记) · 目录、权限和常用命令
- [Docker](/Notes/Sys/Docker/00.Docker-安装教程) · 安装、镜像和容器管理
- [MySQL](/Notes/DB/MySQL/00.MySQL-学习笔记) · 数据库和 SQL 基础
- [Hadoop](/Notes/DB/Hadoop/00.虚拟机中搭建-Hadoop-集群) · 从虚拟机开始搭建集群

## 开发工具与实践

- [Git](/Notes/Tool/Git/00.Git-学习笔记) · 工作区、暂存区和版本管理
- [GitHub](/Notes/Tool/GitHub/00.GitHub-基础操作) · 仓库协作与基本操作
- [Cursor](/Notes/AI/Cursor/01.Cursor-基本使用) · 编辑器迁移与常用配置
- [技术选型](/Stack/00.技术选型指南) · 常见项目的前后端组合
- [设计模式](/DP/创建型模式/00.工厂方法) · 从工厂方法开始学习

<style scoped>
.notes-search {
  padding: 0.55rem 1rem;
  border-radius: 8px;
  background: var(--vp-button-brand-bg);
  color: var(--vp-button-brand-text);
  font-weight: 600;
  cursor: pointer;
}
.notes-search:hover { background: var(--vp-button-brand-hover-bg); }
.notes-search:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 4px; }
</style>
