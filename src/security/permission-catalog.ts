import catalogue from "./permission-catalog.json";
import { moduleRegistry, type ModuleKey } from "../modules/registry";
import { canDelegatePermissions } from "./role-policy";

export type PermissionDefinition = (typeof catalogue.permissions)[number];
export type RoleTemplate = (typeof catalogue.roles)[number];

export const permissionCatalog: readonly PermissionDefinition[] = catalogue.permissions;
export const roleTemplates: readonly RoleTemplate[] = catalogue.roles;

const permissionsByCode = new Map(permissionCatalog.map((permission) => [permission.code, permission]));

export function getPermission(code: string): PermissionDefinition | undefined {
  return permissionsByCode.get(code);
}

export function getPermissionsForModule(module: ModuleKey): readonly PermissionDefinition[] {
  return permissionCatalog.filter((permission) => permission.module === module);
}

export function getRoleTemplate(key: string): RoleTemplate | undefined {
  return roleTemplates.find((role) => role.key === key);
}

/** Validate catalogue integrity against the authoritative module registry. */
export function validatePermissionCatalog(): string[] {
  const errors: string[] = [];
  const codes = new Set<string>();
  for (const permission of permissionCatalog) {
    if (!/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)+$/.test(permission.code)) {
      errors.push(`Invalid permission code: ${permission.code}`);
    }
    if (codes.has(permission.code)) errors.push(`Duplicate permission code: ${permission.code}`);
    codes.add(permission.code);
    if (!permission.description.trim()) errors.push(`Missing description: ${permission.code}`);
  }

  for (const manifest of moduleRegistry) {
    for (const code of manifest.permissions) {
      if (!permissionsByCode.has(code)) errors.push(`Module ${manifest.key} references unknown permission ${code}`);
    }
    if (!permissionCatalog.some((permission) => permission.module === manifest.key)) {
      errors.push(`Module ${manifest.key} has no granular permission definitions`);
    }
  }

  const roleKeys = new Set<string>();
  for (const role of roleTemplates) {
    if (roleKeys.has(role.key)) errors.push(`Duplicate role template: ${role.key}`);
    roleKeys.add(role.key);
    if (!role.name.trim() || !role.description.trim()) errors.push(`Incomplete role template: ${role.key}`);
    if (new Set(role.permissionCodes).size !== role.permissionCodes.length) {
      errors.push(`Duplicate permission in role template: ${role.key}`);
    }
    for (const code of role.permissionCodes) {
      const permission = permissionsByCode.get(code);
      if (!permission) errors.push(`Role ${role.key} references unknown permission ${code}`);
      if (role.scope !== "PLATFORM" && permission?.scope === "platform") {
        errors.push(`Non-platform role ${role.key} contains platform permission ${code}`);
      }
      if (role.scope === "PROPERTY" && permission?.scope !== "property") {
        errors.push(`Property role ${role.key} contains non-property permission ${code}`);
      }
      if (role.scope === "PLATFORM" && permission?.scope !== "platform") {
        errors.push(`Platform role ${role.key} contains tenant permission ${code}`);
      }
    }
  }
  return errors;
}

/** A template can only be instantiated by an actor already holding every grant. */
export function canInstantiateRoleTemplate(
  actorPermissions: readonly string[],
  templateKey: string,
): boolean {
  const template = getRoleTemplate(templateKey);
  return Boolean(template && canDelegatePermissions(actorPermissions, template.permissionCodes));
}

export function getPermissionCatalogSummary() {
  return {
    permissions: permissionCatalog.length,
    roles: roleTemplates.length,
    modulesCovered: new Set(permissionCatalog.map((permission) => permission.module)).size,
    platformPermissions: permissionCatalog.filter((permission) => permission.scope === "platform").length,
  };
}
