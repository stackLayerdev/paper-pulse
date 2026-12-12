export const siteConfig = {
  name: 'PaperPilot',
  tagline: 'Read the papers that matter. Skip the rest.',
  description:
    'An AI research agent that collects daily papers, ranks them by keyword relevance and trend, deeply reads the top picks, and generates one citation-verified report ready for Google Drive.',
  url:
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000',
  links: {
    youtube:
      process.env.NEXT_PUBLIC_YOUTUBE_URL || 'https://www.youtube.com/@StackLayerDev',
    github:
      process.env.NEXT_PUBLIC_GITHUB_URL || 'https://github.com/stackLayerdev/paper-pulse',
    discord: process.env.NEXT_PUBLIC_DISCORD_URL || 'https://discord.gg/paperpilot',
    supportEmail:
      process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@paperpilot.dev',
    docs: '/api-docs',
  },
} as const;
