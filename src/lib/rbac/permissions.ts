export const SCHOOL_PERMISSIONS = {
  staffView: "staff.view",
  staffCreate: "staff.create",
  staffInvite: "staff.invite",
  studentsView: "students.view",
  studentsCreate: "students.create",
  studentsUpdate: "students.update",
  studentReviewManage: "students.review.manage",
  studentSensitiveProfileView: "students.profile.sensitive.view",
  studentCardsView: "students.id_access_cards.view",
  studentCardsCreate: "students.create.create",
  studentCardsUpdate: "students.update.update",
  studentCardsManage: "students.manage.manage",
  rolesAssign: "roles.assign",
  dashboardView: "dashboard.view",
} as const;

export type SchoolPermission =
  (typeof SCHOOL_PERMISSIONS)[keyof typeof SCHOOL_PERMISSIONS];

export function hasPermission(
  grantedPermissions: readonly string[],
  requiredPermission: SchoolPermission,
): boolean {
  return grantedPermissions.includes(requiredPermission);
}
