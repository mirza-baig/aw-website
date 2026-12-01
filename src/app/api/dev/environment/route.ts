import environment from 'lib/environment';

export async function GET(): Promise<Response> {
  const result = {
    application: environment.applicationName,
    environment: environment.environmentName,
    role: environment.roleName,
    isLocal: environment.isLocal(),
    isTest: environment.isTest(),
    isStage: environment.isStage(),
    isProduction: environment.isProduction(),
    isPreview: environment.isPreview(),
    isWww: environment.isWww(),
  };

  return Response.json(result);
}
