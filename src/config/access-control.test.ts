import { describe, expect, it } from "vitest";
import { ACCESS_CONTROL_CONFIG, getVisibleSchoolModules } from "@/config/access-control";

describe("school module navigation RBAC", () => {
  const modules = [
    { slug: "academic", title: "Academic", pages: [
      { slug: "records", permissionKey: "academic.records.view" },
      { slug: "settings", permissionKey: "academic.settings.view" },
    ] },
    { slug: "finance", title: "Finance", pages: [
      { slug: "vouchers", permissionKey: "accounts.vouchers.view" },
    ] },
  ];

  it("enforces permission-aware navigation", () => {
    expect(ACCESS_CONTROL_CONFIG.enforceNavigationPermissions).toBe(true);
  });

  it("keeps only pages explicitly granted to the signed-in member", () => {
    expect(getVisibleSchoolModules(modules, ["academic.records.view"])).toEqual([
      { slug: "academic", title: "Academic", pages: [{ slug: "records", permissionKey: "academic.records.view" }] },
    ]);
  });

  it("hides modules when none of their pages are granted", () => {
    expect(getVisibleSchoolModules(modules, [])).toEqual([]);
  });
});
