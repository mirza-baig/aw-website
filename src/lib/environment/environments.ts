export enum Environments {
  local = 'local',
  test = 'test',
  stage = 'stage',
  production = 'production',
}

// Environment names used before the test/stage rename, mapped to their new names.
// Lets builds that still pass the old value (e.g. NEXT_PUBLIC_AW_ENVIRONMENT=development)
// resolve correctly. Remove once every pipeline and Vercel environment uses the new names.

export const LegacyEnvironments: Readonly<Record<string, Environments>> = {
  development: Environments.test,
  dev: Environments.test,
  uat: Environments.stage,
};
