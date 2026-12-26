import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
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
  const scripts = []
  page.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(new URL(request.url()).pathname)
  })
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
  assert.equal(scripts.some(path => /mermaid|katex|diagram/i.test(path)), false)
  assert.equal(await page.locator('link[type="application/rss+xml"]').getAttribute('href'), '/feed.rss')

  const home = await page.goto(`${origin}/`)
  assert.equal(home?.status(), 200)
  assert.equal(home.request().redirectedFrom(), null)
  assert.equal(new URL(page.url()).pathname, '/')
  assert.equal(await page.locator('script[src^="/assets/"]').count(), 0)
  const spaceHeading = page.getByRole('heading', { level: 1, name: /Learn Past Textbooks/ })
  await spaceHeading.waitFor()
  const hero = page.getByRole('navigation', { name: '笔记入口' })
  const searchLink = hero.getByRole('link', { name: '搜索笔记' })
  await searchLink.waitFor()
  assert.equal(await searchLink.evaluate(link => link.getBoundingClientRect().bottom <= window.innerHeight), true)

  await page.getByRole('link', { name: '电影首页' }).click()
  assert.equal(new URL(page.url()).pathname, '/cinema/')
  const sky = page.locator('.sky-img')
  await sky.evaluate(image => image.decode())
  assert.match(await sky.evaluate(image => image.currentSrc), /sky-800\.webp$/)
  assert.equal(await page.locator('.frame-two-img').getAttribute('src'), null)
  const secondScene = page.waitForResponse(response => /\/cinema\/images\/second-\d+\.webp$/.test(response.url()))
  await page.evaluate(() => window.scrollTo(0, 700))
  assert.equal((await secondScene).ok(), true)
  await page.getByRole('link', { name: '太空首页' }).click()
  await spaceHeading.waitFor()
  assert.equal(new URL(page.url()).pathname, '/')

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
  await page.getByRole('link', { name: 'lllidan - 个人博客', exact: true }).click()
  await spaceHeading.waitFor()
  assert.equal(new URL(page.url()).pathname, '/')

  // First-click progress must work before any separate map scripts load.
  const mapScripts = `${origin}/star-map/*.js`
  await page.route(mapScripts, route => route.abort())
  await hero.getByRole('link', { name: '探索学习星图' }).click()
  await page.getByRole('heading', { level: 1, name: '学习星图' }).waitFor()
  assert.equal(new URL(page.url()).pathname, '/star-map/')
  assert.equal(await page.locator('.star-link').count(), 9)
  const resume = page.getByRole('link', { name: /继续上次阅读/ })
  assert.equal(await resume.count(), 0)
  await page.getByRole('link', { name: 'Docker 安装' }).press('Enter')
  await page.locator('.vp-doc').getByText(/本教程将指导你在 Linux 系统上安装 Docker/).waitFor()
  await page.goBack()
  await page.reload()
  await page.getByRole('link', { name: 'Docker 安装 已打开' }).waitFor()
  assert.match(await resume.getAttribute('href'), /Docker-.*$/)
  await resume.click()
  await page.locator('.vp-doc').getByText(/本教程将指导你在 Linux 系统上安装 Docker/).waitFor()
  await page.goBack()
  await page.getByRole('link', { name: '连接查询' }).click()
  await page.locator('.vp-doc h3').getByText('连接查询', { exact: true }).waitFor()
  assert.equal(decodeURIComponent(new URL(page.url()).hash), '#连接查询')
  await page.unroute(mapScripts)

  await page.goto(`${origin}/cinema/`)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const next = page.getByRole('button', { name: '下一条笔记' })
  const previous = page.getByRole('button', { name: '上一条笔记' })
  await previous.waitFor()
  await previous.press('Enter')
  const featured = page.locator('.sight-card:not([inert])')
  assert.equal(await featured.count(), 1)
  assert.equal(await featured.getAttribute('aria-label'), 'Cursor 笔记')
  await next.press('Enter')
  assert.equal(await featured.getAttribute('aria-label'), 'Java 笔记')
  await featured.press('ArrowRight')
  assert.equal(await featured.getAttribute('aria-label'), 'Docker 笔记')
  await featured.press('Enter')
  await page.locator('.vp-doc').getByText(/本教程将指导你在 Linux 系统上安装 Docker/).waitFor()

  // The six previews should work even with WebGL disabled. A visit to the
  // blog or the preview selector must not transfer the town or its textures.
  const coast = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  const bundles = []
  coast.on('request', r => {
    if (/\/bikini-bottom\/(?:town-.*\.js|.*\.json)$/.test(new URL(r.url()).pathname)) bundles.push(r.url())
  })
  await coast.addInitScript(() => Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }))
  await coast.goto(origin + '/')
  const entrance = coast.getByRole('link', { name: '进入比奇堡' })
  assert.equal(await entrance.evaluate(a => a.getBoundingClientRect().bottom <= innerHeight), true)
  await entrance.tap()
  await coast.locator('#line button').first().waitFor()
  assert.equal(await coast.locator('#line button').count(), 6)
  assert.equal(await coast.locator('#manage, a[href*="manage/"]').count(), 0)
  assert.equal(await coast.locator('.routes a').count(), 1)
  assert.equal(await coast.locator('#enter').textContent(), '自由漫游')
  assert.doesNotMatch(await coast.title(), /经营/)
  await coast.locator('#tips').tap()
  assert.doesNotMatch(await coast.locator('#guide').innerText(), /经营|开店|营业时/)
  await coast.locator('#guide .close').tap()
  // Development builds remain accessible directly, without a public link.
  await coast.goto(origin + '/bikini-bottom/manage/')
  await coast.getByRole('heading', { name: '当前设备无法开启 3D' }).waitFor()
  const management = await coast.evaluate(() => shifts)
  assert.deepEqual(Object.keys(management.dialogues).sort(), ['core', 'exam', 'farm', 'leash', 'moon'])
  assert.equal(await coast.evaluate(() => window.coastScore.status().active), false)
  await coast.locator('#loading [data-web="back"]').tap()
  await coast.locator('#line button').first().waitFor()
  assert.deepEqual(bundles, [])
  await coast.locator('#previewScore').tap()
  await coast.locator('#playlistPanel[open]').waitFor()
  const listUrl = await coast.locator('#playlistLink').getAttribute('href')
  assert.equal(listUrl, 'https://music.163.com/m/playlist?id=4936252290&creatorId=1299933719')
  assert.equal(await coast.locator('#musicFile').evaluate(input => input.multiple), true)
  assert.equal(await coast.locator('#saveSongs').isChecked(), true)
  assert.equal(await coast.locator('#queueBar').isVisible(), true)
  assert.equal(await coast.locator('#songPicker option').count(), 14)
  assert.equal(await coast.evaluate(() => window.coastScore.status().playing), false)
  const album = await coast.evaluate(() => coastPlaylist)
  assert.equal(album.tracks.length, 14)
  assert.equal(Math.floor(album.tracks.reduce((s, t) => s + t.frames, 0) / album.rate), 1618)
  await coast.locator('#closePlaylist').tap()
  await coast.locator('#line button').nth(3).tap()
  await coast.locator('#scenery img').evaluate(image => image.decode())
  assert.equal(await coast.locator('#place').textContent(), '水母田')
  assert.match(await coast.locator('#enter').getAttribute('href'), /place=fields/)
  await coast.locator('#enter').tap()
  await coast.getByText('当前设备无法开启 3D').waitFor()
  const coastAssets = await coast.evaluate(() => assets)
  assert.equal(Object.keys(coastAssets.clips).length, 18)
  const clipUrl = await coast.locator('#playlistLink').getAttribute('href')
  assert.equal(clipUrl, listUrl)
  assert.equal(await coast.locator('#player').getAttribute('src'), null)
  assert.deepEqual(await coast.evaluate(() => coastPlaylist), album)
  const manifest = [...Object.values(coastAssets.clips)]
  for (const song of album.tracks) {
    assert.ok(song.name && song.artist && song.parts.length)
    assert.equal(song.parts.reduce((sum, part) => sum + part[1], 0), song.frames)
    for (const [digest] of song.parts) {
      assert.match(digest, /^[a-f0-9]{64}$/)
      manifest.push({ url: '../music/track-' + digest.slice(0, 16) + '.json', digest })
    }
  }
  for (const key of ['compact', 'standard', 'world', 'people', 'smallPeople']) {
    assert.ok(coastAssets[key].files.length > 1)
    manifest.push(...coastAssets[key].files)
  }
  for (const key of ['people', 'smallPeople']) assert.deepEqual(management[key], coastAssets[key])
  for (const group of [management.restaurant, management.lane, management.house, management.town, ...Object.values(management.dialogues)]) {
    assert.ok(group.size > 0 && group.files.length > 1)
    manifest.push(...group.files)
  }
  // Both device profiles reuse the same mesh files. Check every published
  // part once, including audio that is never requested on the fallback page.
  const seenFiles = new Set()
  for (const file of manifest) {
    if (seenFiles.has(file.url)) continue
    seenFiles.add(file.url)
    const assetUrl = new URL(file.url, coast.url())
    assert.equal(assetUrl.origin, origin)
    assert.match(assetUrl.pathname, /^\/bikini-bottom\/(packs|voices|music)\//)
    const item = await fetch(assetUrl)
    assert.equal(item.status, 200)
    const bytes = new Uint8Array(await item.arrayBuffer())
    if (file.bytes !== undefined) assert.equal(bytes.length, file.bytes)
    else assert.ok(bytes.length > 60 && bytes.length <= 330000)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.digest)
  }
  await coast.locator('#returnView').tap()
  await coast.locator('#line button').first().waitFor()
  assert.equal(await coast.locator('#place').textContent(), '水母田')
  assert.deepEqual(bundles, [])
  await coast.close()

  const staticPage = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })
  await staticPage.goto(`${origin}/space/`)
  const spaceActions = staticPage.getByRole('navigation', { name: '笔记入口' })
  await spaceActions.getByRole('link', { name: '搜索笔记' }).waitFor()
  await spaceActions.getByRole('link', { name: '按主题浏览' }).waitFor()
  assert.equal(await staticPage.locator('script[src^="https:"]').count(), 0)
  await spaceActions.getByRole('link', { name: '探索学习星图' }).click()
  assert.equal(await staticPage.getByRole('link', { name: 'Linux 基础' }).isVisible(), true)
  await staticPage.close()

  await page.goto(`${origin}/Stack/05.部署方案`)
  await page.locator('.site-diagram svg').waitFor({ timeout: 15000 })
  await page.locator('.site-diagram').getByText('Nginx 服务器', { exact: true }).waitFor()
  await page.goto(`${origin}/Exam/SDE/01.软件设计师-计算机系统`)
  await page.locator('.vp-doc mjx-container').first().waitFor()

  const feed = await (await fetch(`${origin}/feed.rss`)).text()
  const entries = Array.from(feed.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>[\s\S]*?<\/item>/g), match => new URL(match[1]).pathname)
  assert.ok(entries.some(path => path.startsWith('/Notes/')))
  assert.ok(entries.every(path => /^\/(?:Notes|Stack|DP|Exam|GFW)\/.+/.test(path) && !path.endsWith('/')))
  const sitemap = await (await fetch(`${origin}/sitemap.xml`)).text()
  assert.doesNotMatch(sitemap, /<loc>https:\/\/lllidan\.cc\/test(?:\.html)?<\/loc>/)
  const fixturePage = await fetch(`${origin}/test`)
  assert.equal(fixturePage.status, 404)

  assert.deepEqual(hydrationErrors, [])
  console.log('Verified article hydration, both homepages, mobile world entry and WebGL fallback, learning star map progress, keyboard navigation, search, on-demand diagrams and math, and RSS.')
} finally {
  await browser?.close()
  preview.kill()
}
