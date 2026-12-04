import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const port = process.env.BLOG_VERIFY_PORT || '4178'
const origin = `http://127.0.0.1:${port}`
const root = fileURLToPath(new URL('../', import.meta.url))
const vitepress = fileURLToPath(new URL('../node_modules/vitepress/bin/vitepress.js', import.meta.url))
const preview = spawn(process.execPath, [vitepress, 'preview', 'docs', '--host', '127.0.0.1', '--port', port], {
  cwd: root,
  stdio: 'inherit',
})

async function waitForPreview() {
  for (let attempt = 0; attempt < 40; attempt++) {
    if (preview.exitCode !== null) throw new Error('VitePress preview stopped before accepting connections')
    const response = await fetch(`${origin}/robots.txt`, { signal: AbortSignal.timeout(1000) }).catch(() => null)
    if (response?.ok) {
      assert.match(await response.text(), /^Sitemap: https:\/\/lllidan\.cc\/sitemap\.xml$/m)
      return
    }
    await delay(250)
  }
  throw new Error('VitePress preview did not start')
}

let browser
try {
  await waitForPreview()
  browser = await chromium.launch({ executablePath: process.env.BLOG_VERIFY_BROWSER || undefined })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  const hydrationErrors = []
  page.on('console', message => {
    if (/hydrat\w+.*mismatch/i.test(message.text())) hydrationErrors.push(`${page.url()} ${message.text()}`)
  })

  const articles = [
    { path: '/Notes/Lang/Java/第一阶段/00.Java-环境配置', body: /本文介绍如何在 Windows 中配置 Java 环境变量/, description: /JAVA_HOME/ },
    { path: '/Stack/00.技术选型指南', body: /React Native \/ Flutter/, description: /技术的常见组合/ },
  ]
  for (const { path, body, description } of articles) {
    const response = await page.goto(`${origin}${path}`, { waitUntil: 'domcontentloaded' })
    assert.equal(response?.status(), 200)
    // The reading-time text is populated on mount. Check the article only after hydration.
    await page.locator('.word').getByText(/字数:\s*[1-9]\d* 字/).waitFor()
    await page.locator('.vp-doc').getByText(body).first().waitFor({ timeout: 10000 })
    assert.match(await page.locator('meta[name="description"]').getAttribute('content'), description)
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), `https://lllidan.cc${encodeURI(path)}`)
  }

  await page.goto(`${origin}/cinema/`)
  const hero = page.getByRole('navigation', { name: '笔记入口' })
  const searchLink = hero.getByRole('link', { name: '搜索笔记' })
  await searchLink.waitFor()
  assert.equal(await searchLink.evaluate(link => link.getBoundingClientRect().bottom <= window.innerHeight), true)
  const sky = page.locator('.sky-img')
  await sky.evaluate(image => image.decode())
  assert.match(await sky.evaluate(image => image.currentSrc), /sky-800\.webp$/)
  assert.equal(await page.locator('.frame-two-img').getAttribute('src'), null)
  const secondScene = page.waitForResponse(response => /\/cinema\/images\/second-\d+\.webp$/.test(response.url()))
  await page.evaluate(() => window.scrollTo(0, 700))
  assert.equal((await secondScene).ok(), true)
  await page.evaluate(() => window.scrollTo(0, 0))

  await searchLink.click()
  const search = page.getByRole('searchbox')
  await search.waitFor()
  await search.fill('Docker')
  await page.getByRole('link', { name: /Docker 安装教程/ }).first().click()
  await page.locator('.vp-doc').getByText(/本教程将指导你在 Linux 系统上安装 Docker/).waitFor()

  await page.goto(`${origin}/cinema/`)
  await hero.getByRole('link', { name: '按主题浏览' }).click()
  await page.locator('.vp-doc h1').getByText('学习笔记').waitFor()
  await page.locator('.vp-doc').getByRole('link', { name: 'MySQL', exact: true }).click()
  await page.locator('.vp-doc').getByText(/MySQL 是一个开源的关系型数据库管理系统/).first().waitFor()

  assert.deepEqual(hydrationErrors, [])
  console.log('Verified hydrated articles, mobile homepage links and responsive images, notes search, and crawl metadata.')
} finally {
  await browser?.close()
  preview.kill()
}
