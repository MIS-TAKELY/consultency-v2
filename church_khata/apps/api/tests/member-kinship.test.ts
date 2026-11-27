import { describe, expect, test } from "bun:test";
import { MemberRepository } from "../src/modules/members/repositories/member.repository";
import { RelationshipRepository } from "../src/modules/members/repositories/relationship.repository";
import { RegisterMemberService } from "../src/modules/members/services/register-member.service";
import { GetFamilyTreeService } from "../src/modules/members/services/get-family-tree.service";

describe("Members and Kinship Graph Engine", () => {
  const memberRepo = new MemberRepository();
  const relRepo = new RelationshipRepository();

  test("RegisterMemberService registers new congregant and generates member code", async () => {
    const service = new RegisterMemberService(memberRepo);
    const member = await service.execute({
      organizationId: "default-tenant",
      branchId: "br-ktm-central",
      fullName: "Enoch Tamang",
      phone: "+977-9812345678",
      gender: "MALE",
      dateOfBirth: "1998-05-10",
      membershipStatus: "ACTIVE",
    });

    expect(member.id).toBeDefined();
    expect(member.fullName).toBe("Enoch Tamang");
    expect(member.memberCode).toMatch(/^MEM-\d+/);
  });

  test("RegisterMemberService rejects duplicate member registration with same phone", async () => {
    const service = new RegisterMemberService(memberRepo);
    expect(
      service.execute({
        organizationId: "default-tenant",
        fullName: "Duplicate User",
        phone: "+977-9841238901", // Barnabas Gurung's registered phone
      }),
    ).rejects.toThrow("already registered");
  });

  test("GetFamilyTreeService traverses graph safely and assigns location badges to relocated family members", async () => {
    const service = new GetFamilyTreeService(memberRepo, relRepo);
    const tree = await service.execute("mem-101");

    expect(tree.member.id).toBe("mem-101");
    expect(tree.relations.length).toBeGreaterThan(0);

    // Priscilla (spouse) and Timothy (relocated child)
    const spouse = tree.relations.find((r) => r.relationType === "SPOUSE");
    expect(spouse).toBeDefined();
    expect(spouse?.fullName).toBe("Priscilla Gurung");

    const relocated = tree.relations.find((r) => r.locationBadge);
    expect(relocated).toBeDefined();
    expect(relocated?.locationBadge).toContain("Pokhara Branch");
  });

  test("GetFamilyTreeService handles cycle-safe traversal when cyclic relationships exist", async () => {
    // Add reciprocal cycle edge: mem-103 -> mem-101
    await relRepo.create({
      id: "rel-cycle-test",
      organizationId: "default-tenant",
      memberId: "mem-103",
      relatedMemberId: "mem-101",
      type: "PARENT",
    });

    const service = new GetFamilyTreeService(memberRepo, relRepo);
    // Traversal must terminate without infinite loop stack overflow
    const tree = await service.execute("mem-101");
    expect(tree.relations.length).toBeGreaterThan(0);
  });

  test("RegisterMemberService auto-creates new household and links initial relationships cycle-safely", async () => {
    const famRepo = new (await import("../src/modules/members/repositories/family.repository")).FamilyRepository();
    const service = new RegisterMemberService(memberRepo, famRepo, relRepo);

    // Register Father
    const father = await service.execute({
      organizationId: "default-tenant",
      fullName: "Luka Shrestha",
      phone: "+977-9800112233",
      gender: "MALE",
      householdMode: "new",
      newFamilyName: "Shrestha Household",
      familyRole: "HEAD",
    });

    expect(father.familyId).toBeDefined();

    // Register Daughter linking Luka as parent
    const daughter = await service.execute({
      organizationId: "default-tenant",
      fullName: "Esther Shrestha",
      phone: "+977-9800112244",
      gender: "FEMALE",
      householdMode: "existing",
      familyId: father.familyId || undefined,
      familyRole: "CHILD",
      initialRelationships: [
        {
          relatedMemberId: father.id,
          type: "PARENT",
          nature: "BIOLOGICAL",
        },
      ],
    });

    expect(daughter.familyId).toBe(father.familyId);

    // Verify relationship exists
    const daughterEdges = await relRepo.findByMemberId(daughter.id);
    expect(daughterEdges.length).toBeGreaterThan(0);
    const parentEdge = daughterEdges.find(
      (e) => e.memberId === father.id && e.relatedMemberId === daughter.id && e.type === "PARENT",
    );
    expect(parentEdge).toBeDefined();

    // Cycle check: would creating Esther -> Luka as parent create cycle?
    const isCycle = await relRepo.wouldCreateParentCycle("default-tenant", daughter.id, father.id);
    expect(isCycle).toBe(true);
  });

  test("MembersController.getFamilies returns households with memberCount and members array", async () => {
    const { MembersController } = await import("../src/modules/members/controllers/members.controller");
    const { FamilyRepository } = await import("../src/modules/members/repositories/family.repository");

    const memRepo = new MemberRepository();
    const famRepo = new FamilyRepository();
    const rRepo = new RelationshipRepository();
    const regService = new RegisterMemberService(memRepo, famRepo, rRepo);
    const treeService = new GetFamilyTreeService(memRepo, rRepo, famRepo);

    const controller = new MembersController(memRepo, famRepo, rRepo, regService, treeService);

    // Register a head and child
    const parent = await controller.registerMember(
      {
        fullName: "Samuel Pokharel",
        phone: "+977-9877112233",
        gender: "MALE",
        householdMode: "new",
        newFamilyName: "Pokharel Household",
        familyRole: "HEAD",
      },
      "tenant-pokharel",
    );

    expect(parent.householdName).toBe("Pokharel Household");
    expect(parent.isHeadOfHousehold).toBe(true);

    const child = await controller.registerMember(
      {
        fullName: "Grace Pokharel",
        phone: "+977-9877112244",
        gender: "FEMALE",
        householdMode: "existing",
        familyId: parent.familyId || undefined,
        familyRole: "CHILD",
      },
      "tenant-pokharel",
    );

    expect(child.householdName).toBe("Pokharel Household");
    expect(child.isHeadOfHousehold).toBe(false);

    const families = await controller.getFamilies("tenant-pokharel");
    expect(families.length).toBeGreaterThan(0);
    const pokharelFam = families.find((f) => f.name === "Pokharel Household");
    expect(pokharelFam).toBeDefined();
    expect(pokharelFam?.memberCount).toBe(2);
    expect(pokharelFam?.members.length).toBe(2);

    // Verify automatic household kinship linking and family tree generation
    const samuelTree = await treeService.execute(parent.id, "tenant-pokharel");
    expect(samuelTree.head.id).toBe(parent.id);
    expect(samuelTree.relations.length).toBe(1);
    expect(samuelTree.relations[0].fullName).toBe("Grace Pokharel");
    expect(samuelTree.relations[0].relationType).toBe("CHILD");
    expect(samuelTree.relationships?.length).toBe(1);
    expect(samuelTree.relationships?.[0].type).toBe("PARENT");

    // Also verify from child's perspective
    const graceTree = await treeService.execute(child.id, "tenant-pokharel");
    expect(graceTree.head.id).toBe(parent.id);
    expect(graceTree.relations.length).toBe(1);
    expect(graceTree.relations[0].fullName).toBe("Grace Pokharel");
    expect(graceTree.relations[0].relationType).toBe("CHILD");
  });

  test("MembersController.addRelationship creates relationship with valid UUID and prevents self-relation", async () => {
    const { MembersController } = await import("../src/modules/members/controllers/members.controller");
    const { FamilyRepository } = await import("../src/modules/members/repositories/family.repository");

    const memRepo = new MemberRepository();
    const famRepo = new FamilyRepository();
    const rRepo = new RelationshipRepository();
    const regService = new RegisterMemberService(memRepo, famRepo, rRepo);
    const treeService = new GetFamilyTreeService(memRepo, rRepo, famRepo);

    const controller = new MembersController(memRepo, famRepo, rRepo, regService, treeService);

    const m1 = await memRepo.create({
      organizationId: "tenant-rel-test",
      memberCode: "MEM-991",
      fullName: "Danial Karki",
      phone: "+977-9866112233",
      membershipStatus: "ACTIVE",
    });

    const m2 = await memRepo.create({
      organizationId: "tenant-rel-test",
      memberCode: "MEM-992",
      fullName: "Ruth Karki",
      phone: "+977-9866112244",
      membershipStatus: "ACTIVE",
    });

    // Rejects self-relation
    expect(
      controller.addRelationship(m1.id, { relatedMemberId: m1.id, type: "SPOUSE" }, "tenant-rel-test"),
    ).rejects.toThrow("cannot be related to themselves");

    // Creates spouse relation
    const rel = await controller.addRelationship(
      m1.id,
      { relatedMemberId: m2.id, type: "SPOUSE", nature: "BIOLOGICAL" },
      "tenant-rel-test",
    );

    expect(rel.id).toBeDefined();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rel.id);
    expect(isUuid).toBe(true);

    // Verify family tree includes spouse
    const tree = await controller.getFamilyTree(m1.id, "tenant-rel-test");
    expect(tree.relations.length).toBe(1);
    expect(tree.relations[0].fullName).toBe("Ruth Karki");
    expect(tree.relations[0].relationType).toBe("SPOUSE");
  });
});
