/**
 * Dynamic school RBAC is enforced in navigation, page rendering and database RLS.
 * Role templates are suggestions only; school roles remain configurable.
 */
export const ACCESS_CONTROL_CONFIG = {
  navigationMode: "enforced",
  enforceNavigationPermissions: true,
} as const;

export const SCHOOL_ROLE_TEMPLATES = [
  { key: "school_super_admin", label: "Super Admin", description: "Full institute-level administration" },
  { key: "principal", label: "Principal", description: "Academic and institutional leadership" },
  { key: "teacher", label: "Teacher", description: "Teaching and classroom responsibilities" },
  { key: "student", label: "Student", description: "Student self-service access" },
  { key: "parent_guardian", label: "Parent / Guardian", description: "Access to linked children and family services" },
  { key: "accountant", label: "Accountant", description: "Finance and accounts operations" },
  { key: "hr_manager", label: "HR Manager", description: "Staff and human-resource operations" },
] as const;

/** Templates are never used as a fixed role enum or authorization source. */
export function getVisibleSchoolModules<T extends { pages: { permissionKey: string }[] }>(
  modules: T[],
  grantedPermissions: readonly string[] = [],
): T[] {
  if (!ACCESS_CONTROL_CONFIG.enforceNavigationPermissions) return modules;
  return modules
    .map((module) => ({
      ...module,
      pages: module.pages.filter((page) => grantedPermissions.includes(page.permissionKey)),
    }) as T)
    .filter((module) => module.pages.length > 0);
}
