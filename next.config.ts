import type { NextConfig } from 'next'

const config: NextConfig = {
  poweredByHeader: false,
  // `next dev` would add its own sections to AGENTS.md, which the owner maintains.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'same-origin' },
        ],
      },
    ]
  },
}

export default config
