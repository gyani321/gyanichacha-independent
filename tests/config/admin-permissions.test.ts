import { describe, expect, test } from "vitest";
import {
  hasPermission,
  isAdminRole,
  permissionsForRole,
} from "../../functions/src/modules/admin/permissions";
import { USER_ROLES } from "@/types/domain";

describe("admin permission model", () => {
  test("role identifiers extend (not replace) existing roles", () => {
    expect(USER_ROLES).toContain("admin");
    expect(USER_ROLES).toContain("reviewer");
    expect(USER_ROLES).toContain("super-admin");
    expect(USER_ROLES).toContain("editor");
  });

  test("super-admin has every permission", () => {
    const perms = permissionsForRole("super-admin");
    expect(perms).toContain("admin.bootstrap");
    expect(perms).toContain("users.read");
    expect(perms).toContain("audit.read");
    expect(perms).toContain("content.write");
    expect(perms).toContain("content.review");
  });

  test("admin cannot bootstrap or write content; editor/reviewer are scoped", () => {
    expect(hasPermission("admin", "admin.bootstrap")).toBe(false);
    expect(hasPermission("admin", "content.write")).toBe(false);
    expect(hasPermission("admin", "users.read")).toBe(true);
    expect(hasPermission("editor", "content.write")).toBe(true);
    expect(hasPermission("editor", "users.read")).toBe(false);
    expect(hasPermission("editor", "admin.overview")).toBe(false);
    expect(hasPermission("reviewer", "content.review")).toBe(true);
    expect(hasPermission("reviewer", "content.write")).toBe(false);
  });

  test("students, parents and teachers have no admin permissions", () => {
    for (const role of ["student", "parent", "teacher", null, undefined, "bogus"]) {
      expect(isAdminRole(role)).toBe(false);
      expect(permissionsForRole(role)).toEqual([]);
    }
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("super-admin")).toBe(true);
    expect(isAdminRole("editor")).toBe(true);
  });
});
