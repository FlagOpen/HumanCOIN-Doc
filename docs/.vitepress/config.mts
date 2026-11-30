import { defineConfig } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'
import katexModule from '@vscode/markdown-it-katex'

const katex = (katexModule as unknown as { default?: typeof katexModule }).default ?? katexModule

const enSidebar = [
  {
    text: 'Getting started',
    items: [
      { text: 'Introduction', link: '/' },
      { text: 'Quick start', link: '/getting-started' },
    ],
  },
  {
    text: 'Data',
    items: [
      { text: 'What is in the data', link: '/data' },
      { text: 'On-disk format', link: '/format' },
      { text: 'Reading and alignment', link: '/reading' },
    ],
  },
  {
    text: 'Download and use',
    items: [
      { text: 'Download and access', link: '/download' },
      { text: 'Visualization', link: '/visualization' },
      { text: 'Using the data', link: '/usage' },
    ],
  },
  {
    text: 'Collection',
    items: [
      { text: 'Hardware configuration', link: '/collection' },
      { text: 'Environment preparation', link: '/collection-environment' },
      { text: 'Installation', link: '/collection-install' },
      { text: 'Collection configuration', link: '/collection-config' },
      { text: 'Collection workflow', link: '/collection-workflow' },
      { text: 'Quality check and packing', link: '/collection-qc-packing' },
    ],
  },
  {
    text: 'About',
    items: [{ text: 'About', link: '/reference' }],
  },
]

const zhSidebar = [
  {
    text: '开始',
    items: [
      { text: '简介', link: '/zh/' },
      { text: '快速开始', link: '/zh/getting-started' },
    ],
  },
  {
    text: '数据',
    items: [
      { text: '数据里有什么', link: '/zh/data' },
      { text: '磁盘上的格式', link: '/zh/format' },
      { text: '读取与对齐', link: '/zh/reading' },
    ],
  },
  {
    text: '下载与使用',
    items: [
      { text: '下载与访问', link: '/zh/download' },
      { text: '可视化', link: '/zh/visualization' },
      { text: '使用数据', link: '/zh/usage' },
    ],
  },
  {
    text: '采集',
    items: [
      { text: '硬件配置', link: '/zh/collection' },
      { text: '环境准备', link: '/zh/collection-environment' },
      { text: '安装', link: '/zh/collection-install' },
      { text: '采集配置', link: '/zh/collection-config' },
      { text: '采集流程', link: '/zh/collection-workflow' },
      { text: '质量检查与打包', link: '/zh/collection-qc-packing' },
    ],
  },
  {
    text: '关于',
    items: [{ text: '关于', link: '/zh/reference' }],
  },
]

// GitHub Pages serves the site from a sub-path, and VitePress does not prefix
// `head` links with `base`, so the icon URLs are built from it explicitly.
const base = '/HumanCOIN-Doc/'

// The favicon is the HumanCOIN mascot, mirroring the project homepage
// (https://flagopen.github.io/HumanCOIN/) so the tab, the bookmark and the
// home-screen shortcut all carry the same mark. The dark-scheme PNG is the
// white-ink variant; browsers that ignore `media` on an icon fall back to the
// black one.
const icons = [
  ['link', { rel: 'icon', href: `${base}favicon.ico`, sizes: 'any' }],
  ['link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: `${base}favicon-32.png` }],
  [
    'link',
    {
      rel: 'icon',
      type: 'image/png',
      sizes: '32x32',
      href: `${base}favicon-32-dark.png`,
      media: '(prefers-color-scheme: dark)',
    },
  ],
  ['link', { rel: 'apple-touch-icon', href: `${base}apple-touch-icon.png` }],
]

export default withMermaid(defineConfig({
  mermaid: {
    theme: 'base',
    themeVariables: {
      primaryColor: '#eef2ff',
      primaryTextColor: '#1e293b',
      primaryBorderColor: '#c7d2fe',
      lineColor: '#64748b',
      secondaryColor: '#e0e7ff',
      tertiaryColor: '#f8fafc',
      edgeLabelBackground: '#ffffff',
      clusterBkg: '#f8fafc',
      clusterBorder: '#e2e8f0',
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
    },
  },
  lang: 'en-US',
  title: 'HumanCOIN',
  description: 'Documentation for the HumanCOIN egocentric manipulation dataset.',
  base,
  head: icons,
  markdown: {
    config: (md) => md.use(katex, { throwOnError: false, errorColor: '#dc2626' }),
  },
  lastUpdated: true,
  cleanUrls: false,
  themeConfig: {
    logo: '/assets/wordmark.png',
    siteTitle: false,
    nav: [
      { text: 'Home', link: 'https://flagopen.github.io/HumanCOIN/' },
      { text: 'Data portal', link: 'https://flagopen.github.io/HumanCOIN-DataManager/' },
      { text: 'Technical report', link: 'https://arxiv.org/abs/2611.26434' },
      { text: 'GitHub', link: 'https://github.com/FlagOpen/HumanCOIN' },
    ],
    sidebar: enSidebar,
    search: { provider: 'local' },
    outline: { level: [2, 3], label: 'On this page' },
    editLink: {
      pattern: 'https://github.com/FlagOpen/HumanCOIN-Doc/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },
    footer: {
      message: 'HumanCOIN · BAAI AhaData Group',
      copyright: 'Data CC BY-NC 4.0 · Code Apache-2.0',
    },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/FlagOpen/HumanCOIN' },
    ],
  },
  locales: {
    root: {
      label: 'English',
      lang: 'en-US',
    },
    zh: {
      label: '中文',
      lang: 'zh-CN',
      link: '/zh/',
      themeConfig: {
        logo: '/assets/wordmark.png',
        siteTitle: false,
        nav: [
          { text: '主页', link: 'https://flagopen.github.io/HumanCOIN/' },
          { text: '数据门户', link: 'https://flagopen.github.io/HumanCOIN-DataManager/' },
          { text: '技术报告', link: 'https://arxiv.org/abs/2611.26434' },
          { text: 'GitHub', link: 'https://github.com/FlagOpen/HumanCOIN' },
        ],
        sidebar: zhSidebar,
        search: {
          provider: 'local',
          options: {
            translations: {
              button: { buttonText: '搜索', buttonAriaLabel: '搜索文档' },
              modal: {
                noResultsText: '没有找到结果',
                resetButtonTitle: '清除查询',
                footer: {
                  selectText: '选择',
                  navigateText: '切换',
                  closeText: '关闭',
                },
              },
            },
          },
        },
        outline: { level: [2, 3], label: '本页目录' },
        editLink: {
          pattern: 'https://github.com/FlagOpen/HumanCOIN-Doc/edit/main/docs/:path',
          text: '在 GitHub 上编辑此页',
        },
        footer: {
          message: 'HumanCOIN · BAAI AhaData Group',
          copyright: '数据 CC BY-NC 4.0 · 代码 Apache-2.0',
        },
        docFooter: { prev: '上一篇', next: '下一篇' },
      },
    },
  },
}))
