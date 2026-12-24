import { describe, expect, it } from "vitest"
import { hasPermission, SCHOOL_PERMISSIONS } from "./permissions"

describe("hasPermission", () => {
  it("returns true when the required permission is granted", () => {
    expect(
      hasPermission(["staff.view", "staff.create"], SCHOOL_PERMISSIONS.staffView),
    ).toBe(true)
  })

  it("returns false when the required permission is not granted", () => {
    expect(hasPermission(["staff.view"], SCHOOL_PERMISSIONS.staffCreate)).toBe(
      false,
    )
  })
})
