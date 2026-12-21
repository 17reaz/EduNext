/**
 * EduNex access-control rollout switch.
 *
 * Keep navigation in preview mode until the dynamic RBAC backend and UI
 * are implemented and verified. In preview mode every school module is
 * visible to the signed-in school workspace user.
 *
 * This is a frontend presentation setting, NOT an authorization boundary.
 * Supabase RLS and trusted RPC checks remain authoritative.
 */
export const ACCESS_CONTROL_CONFIG = {
  navigationMode: "preview",
  enforceNavigationPermissions: false,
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

/**
 * Suggested templates only. Schools may create, rename, deactivate or add
 * roles. Never use this list as a fixed role enum or authorization source.
 */

/**
 * Returns the complete menu during the preview phase. When RBAC is implemented,
 * replace the preview branch with permission-aware module and page filtering.
 */
export function getVisibleSchoolModules<T extends { pages: { permissionKey: string }[] }>(
  modules: T[],
  grantedPermissions: readonly string[] = [],
): T[] {
  if (!ACCESS_CONTROL_CONFIG.enforceNavigationPermissions) return modules;
  return modules.filter((module) =>
    module.pages.some((page) => grantedPermissions.includes(page.permissionKey)),
  );
}
