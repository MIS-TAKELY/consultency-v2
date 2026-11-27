import { describe, expect, test, beforeEach } from "bun:test";
import { UmbrellaRepository } from "../src/modules/umbrella/umbrella.repository";
import { UmbrellaService } from "../src/modules/umbrella/umbrella.service";
import { UmbrellaController } from "../src/modules/umbrella/umbrella.controller";
import {
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";

describe("Umbrella API Suite: Hierarchy, Registration, Privacy & Directory Isolation", () => {
  let repository: UmbrellaRepository;
  let service: UmbrellaService;
  let controller: UmbrellaController;

  const headAId = "00000000-0000-0000-0001-000000000001";
  const branchA1Id = "00000000-0000-0000-0001-000000000002";
  const branchA2Id = "00000000-0000-0000-0001-000000000003";
  const branchA3Id = "00000000-0000-0000-0001-000000000004";
  const headBId = "00000000-0000-0000-0002-000000000001";
  const memberA1_1Id = "00000000-0000-0000-0001-000000000011";
  const memberA1_2Id = "00000000-0000-0000-0001-000000000012";

  beforeEach(() => {
    repository = new UmbrellaRepository();
    service = new UmbrellaService(repository);
    controller = new UmbrellaController(service);
  });

  describe("Sub-Branch Registration", () => {
    test("registers a sub-branch with minimal required fields (name and location)", async () => {
      const res = await service.registerSubBranch({
        name: "Pokhara Lakeside Assembly",
        location: "Pokhara, Kaski",
      });

      expect(res.id).toBeDefined();
      expect(res.name).toBe("Pokhara Lakeside Assembly");
      expect(res.city).toBe("Pokhara, Kaski");
      expect(res.slug).toContain("pokhara-lakeside-assembly");
      expect(res.parentOrganizationId).toBeNull();
      expect(res.umbrellaVisibility).toBe(false);
      expect(res.umbrellaVisibleFields).toEqual({});
      expect(res.isActive).toBe(true);
    });

    test("validates name and location length constraints", async () => {
      expect(
        service.registerSubBranch({ name: "A", location: "Kathmandu" }),
      ).rejects.toThrow(BadRequestException);

      expect(
        service.registerSubBranch({ name: "Grace", location: "K" }),
      ).rejects.toThrow(BadRequestException);

      expect(
        service.registerSubBranch({ name: "A".repeat(256), location: "Kathmandu" }),
      ).rejects.toThrow(BadRequestException);

      expect(
        service.registerSubBranch({ name: "Grace", location: "K".repeat(256) }),
      ).rejects.toThrow(BadRequestException);
    });

    test("generates unique collision-free slugs for duplicate names", async () => {
      const b1 = await service.registerSubBranch({
        name: "Bethel Fellowship Unique",
        location: "Chitwan",
      });
      const b2 = await service.registerSubBranch({
        name: "Bethel Fellowship Unique",
        location: "Hetauda",
      });

      expect(b1.id).not.toBe(b2.id);
      expect(b1.slug).not.toBe(b2.slug);
      expect(b2.slug).toMatch(/^bethel-fellowship-unique-\d+$/);
    });

    test("handles non-latin / Nepali Unicode names gracefully", async () => {
      const b = await service.registerSubBranch({
        name: "पोखरा अनुग्रह मण्डली",
        location: "पोखरा, कास्की",
      });

      expect(b.id).toBeDefined();
      expect(b.name).toBe("पोखरा अनुग्रह मण्डली");
      expect(b.slug).toMatch(/^branch-[a-z0-9]+$/);
    });

    test("rejects registration when parent head church does not exist", async () => {
      expect(
        service.registerSubBranch({
          name: "Invalid Sub Branch",
          location: "Dharan",
          parentOrganizationId: "00000000-dead-beef-0000-000000000000",
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("Umbrella Association & Unlinking", () => {
    test("associates an independent branch with an umbrella head", async () => {
      const b = await service.registerSubBranch({
        name: "Independent Branch",
        location: "Butwal",
      });
      expect(b.parentOrganizationId).toBeNull();

      const updated = await service.updateAssociation(b.id, headAId);
      expect(updated?.parentOrganizationId).toBe(headAId);
    });

    test("prevents circular reference when associating a branch as its own parent", async () => {
      expect(service.updateAssociation(branchA1Id, branchA1Id)).rejects.toThrow(
        BadRequestException,
      );
    });

    test("rejects association with nonexistent parent organization", async () => {
      expect(
        service.updateAssociation(branchA1Id, "00000000-dead-beef-0000-000000000000"),
      ).rejects.toThrow(NotFoundException);
    });

    test("unlinks a sub-branch to become independent", async () => {
      const updated = await service.updateAssociation(branchA1Id, null);
      expect(updated?.parentOrganizationId).toBeNull();
    });
  });

  describe("Umbrella Directory & Privacy Filtering", () => {
    test("rejects directory access with invalid tenant context identifier (SQL metacharacters or zero UUID)", async () => {
      expect(service.getDirectory("")).rejects.toThrow(BadRequestException);
      expect(service.getDirectory(" ' OR '1'='1 ")).rejects.toThrow(BadRequestException);
      expect(service.getDirectory("00000000-0000-0000-0000-000000000000")).rejects.toThrow(
        BadRequestException,
      );
    });

    test("rejects cross-tenant header spoofing with 403 Forbidden", async () => {
      expect(
        service.getDirectory(headAId, { "x-user-tenant": headBId }),
      ).rejects.toThrow(ForbiddenException);
    });

    test("directory is strictly scoped to caller's umbrella group", async () => {
      const dirAlpha = await service.getDirectory(headAId);
      expect(dirAlpha.umbrella).toEqual({
        headChurchId: headAId,
        headChurchName: "Grace Community Central",
      });

      // Branch A1 and A2 have umbrellaVisibility: true
      const branchIds = dirAlpha.branches.map((b) => b.id);
      expect(branchIds).toContain(branchA1Id);
      expect(branchIds).toContain(branchA2Id);

      // Branch A3 has umbrellaVisibility: false -> MUST be excluded
      expect(branchIds).not.toContain(branchA3Id);

      // Foreign Umbrella B entities MUST never appear
      expect(branchIds).not.toContain(headBId);
      const memberIds = dirAlpha.members.map((m) => m.id);
      expect(memberIds).toContain(memberA1_1Id);
      // Member A1_2 has umbrellaVisibility: false
      expect(memberIds).not.toContain(memberA1_2Id);
    });

    test("standalone church sees only itself and null umbrella envelope", async () => {
      const dirGamma = await service.getDirectory("00000000-0000-0000-0003-000000000001");
      expect(dirGamma.umbrella).toBeNull();
      expect(dirGamma.branches.length).toBe(1);
      expect(dirGamma.branches[0].id).toBe("00000000-0000-0000-0003-000000000001");
    });

    test("masks fields based on umbrellaVisibleFields preference and strips sensitive internal columns", async () => {
      const dir = await service.getDirectory(headAId);
      const branchA1 = dir.branches.find((b) => b.id === branchA1Id);
      expect(branchA1).toBeDefined();
      expect(branchA1!.city).toBe("Kathmandu");
      expect(branchA1!.phone).toBe("+977-1-4200000");
      // Address and email are false in umbrellaVisibleFields for branchA1
      expect(branchA1!.address).toBeUndefined();
      expect(branchA1!.email).toBeUndefined();

      const memberA1_1 = dir.members.find((m) => m.id === memberA1_1Id);
      expect(memberA1_1).toBeDefined();
      expect(memberA1_1!.fullName).toBe("David Thapa");
      expect(memberA1_1!.churchRole).toBe("Worship Leader");
      // Phone, email, address are not enabled for memberA1_1
      expect(memberA1_1!.phone).toBeUndefined();
      expect(memberA1_1!.email).toBeUndefined();
      // Sensitive columns must never exist on directory responses
      expect((memberA1_1 as any).pastoralNotes).toBeUndefined();
      expect((memberA1_1 as any).givingTotal).toBeUndefined();
      expect((memberA1_1 as any).baptismStatus).toBeUndefined();
    });

    test("inactive branches and members are excluded regardless of visibility setting", async () => {
      const branchA1 = repository.organizations.get(branchA1Id)!;
      branchA1.isActive = false;

      const memberA1_1 = repository.members.get(memberA1_1Id)!;
      memberA1_1.memberStatus = "INACTIVE";

      const dir = await service.getDirectory(headAId);
      expect(dir.branches.some((b) => b.id === branchA1Id)).toBe(false);
      expect(dir.members.some((m) => m.id === memberA1_1Id)).toBe(false);
    });
  });

  describe("Visibility Preferences Management", () => {
    test("gets and updates branch visibility preferences", async () => {
      const initial = await service.getBranchVisibility(branchA1Id);
      expect(initial.umbrellaVisibility).toBe(true);

      const updated = await service.updateBranchVisibility(branchA1Id, {
        umbrellaVisibility: false,
        umbrellaVisibleFields: { city: true, email: true },
      });
      expect(updated.umbrellaVisibility).toBe(false);
      expect(updated.umbrellaVisibleFields.email).toBe(true);

      const check = await service.getBranchVisibility(branchA1Id);
      expect(check.umbrellaVisibility).toBe(false);
    });

    test("rejects cross-tenant branch visibility mutation", async () => {
      expect(
        service.updateBranchVisibility(branchA1Id, {
          branchId: headBId,
          umbrellaVisibility: true,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    test("rejects empty body or non-boolean visibility values", async () => {
      expect(service.updateBranchVisibility(branchA1Id, {} as any)).rejects.toThrow(
        BadRequestException,
      );
      expect(
        service.updateBranchVisibility(branchA1Id, {
          umbrellaVisibility: "true" as any,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    test("gets and updates member visibility preferences with caller authorization", async () => {
      const initial = await service.getMemberVisibility(branchA1Id, memberA1_1Id);
      expect(initial.umbrellaVisibility).toBe(true);

      const updated = await service.updateMemberVisibility(
        branchA1Id,
        memberA1_1Id,
        {
          umbrellaVisibility: false,
          umbrellaVisibleFields: { phone: true, churchRole: true },
        },
      );
      expect(updated.umbrellaVisibility).toBe(false);
      expect(updated.umbrellaVisibleFields.phone).toBe(true);

      // Cross-member mutation rejection
      expect(
        service.updateMemberVisibility(branchA1Id, memberA1_1Id, {
          memberId: memberA1_2Id,
          umbrellaVisibility: true,
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe("Controller Integration", () => {
    test("controller delegates registration returning 201 Created", async () => {
      const res = await controller.registerBranch({
        name: "Lalitpur Central Fellowship",
        location: "Lalitpur",
      });
      expect(res.id).toBeDefined();
      expect(res.name).toBe("Lalitpur Central Fellowship");
    });

    test("controller handles association update endpoint", async () => {
      const res = await controller.updateBranchAssociation(branchA1Id, {
        parentOrganizationId: null,
      });
      expect(res?.parentOrganizationId).toBeNull();
    });

    test("controller handles directory query with headers", async () => {
      const res = await controller.getDirectory(headAId, undefined, {
        "x-tenant-id": headAId,
      });
      expect(res.umbrella?.headChurchId).toBe(headAId);
      expect(Array.isArray(res.branches)).toBe(true);
    });
  });
});
