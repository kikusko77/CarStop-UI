/** @type {import('next').NextConfig} */

const basePath = process.env.NEXT_PUBLIC_APP_BASE_PATH || ''
const assetPrefix = process.env.NEXT_PUBLIC_ASSET_PREFIX || (basePath + '/')

const nextConfig = {
    output: 'standalone',
    reactStrictMode: true,
    basePath,
    assetPrefix,

    rewrites(){
        return [
            {
                source: '/',
                destination: '/dashBoard'
            }
        ]
    }
};

module.exports = nextConfig;
