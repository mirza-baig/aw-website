import { isEqualIgnoreCase } from 'lib/utils/string-utils/is-equal-ignore-case';

import { Environments, LegacyEnvironments } from './environments';
import { Roles } from './roles';

export class Environment {
  readonly environmentName: string;
  readonly applicationName: string;
  readonly roleName: string;

  constructor({
    environmentName,
    applicationName,
    roleName,
  }: {
    environmentName: Environments | string;
    applicationName: string;
    roleName: Roles | string;
  }) {
    this.applicationName = applicationName;
    this.environmentName = LegacyEnvironments[environmentName?.toLowerCase()] ?? environmentName;
    this.roleName = roleName;
  }

  isEnvironment(environment: Environments | string): boolean {
    return isEqualIgnoreCase(this.environmentName, environment);
  }

  isRole(role: Roles | string): boolean {
    return isEqualIgnoreCase(this.roleName, role);
  }

  isProduction(): boolean {
    return this.isEnvironment(Environments.production);
  }

  isStage(): boolean {
    return this.isEnvironment(Environments.stage);
  }

  isTest(): boolean {
    return this.isEnvironment(Environments.test);
  }

  isLocal(): boolean {
    return this.isEnvironment(Environments.local);
  }

  isPreview(): boolean {
    return this.isRole(Roles.preview);
  }

  isWww(): boolean {
    return this.isRole(Roles.www);
  }
}
