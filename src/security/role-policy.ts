export function isValidOrganizationRoleKey(key: string): boolean {
  return /^[a-z][a-z0-9-]{1,63}$/.test(key);
}

export function canDelegatePermissions(
  actorPermissions: readonly string[],
  requestedPermissions: readonly string[],
): boolean {
  const held = new Set(actorPermissions);
  return requestedPermissions.length > 0 &&
    requestedPermissions.every((permission) => held.has(permission));
}
