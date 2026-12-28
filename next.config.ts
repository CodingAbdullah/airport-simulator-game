import type { NextConfig } from 'next'

const config: NextConfig = { output: 'export', assetPrefix: process.env.RELATIVE_ASSETS ? './' : undefined }
export default config
