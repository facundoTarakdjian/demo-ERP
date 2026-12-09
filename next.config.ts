import type { NextConfig } from 'next'
const config: NextConfig = {
  output: 'export',
  images: { unoptimized: true },
  trailingSlash: true,
  env: {
    NEXT_PUBLIC_DEMO_CODE: process.env.NEXT_PUBLIC_DEMO_CODE ?? '',
  },
}
export default config
