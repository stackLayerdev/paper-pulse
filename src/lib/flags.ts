/**
 * Feature flags for PaperPilot.
 * V2 Bot Builder is built at the data/schema/registry layer but kept hidden behind FEATURE_BOT_BUILDER=false.
 */
export function isBotBuilderEnabled(): boolean {
  const serverFlag = process.env.FEATURE_BOT_BUILDER;
  const clientFlag = process.env.NEXT_PUBLIC_FEATURE_BOT_BUILDER;
  return serverFlag === 'true' || clientFlag === 'true';
}
