import type { NextConfig } from "next";
const live=process.env.RATION_LIVE_SERVER==="1";
const config: NextConfig = {
 images: {unoptimized:true},trailingSlash:true,
 ...(live?{async rewrites(){return [{source:"/api/live-report/",destination:`http://127.0.0.1:${process.env.NFSA_API_PORT||4315}/api/live-report`}]}}:{output:"export" as const})
};
export default config;
