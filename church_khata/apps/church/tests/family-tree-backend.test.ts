import { describe, it, expect } from "bun:test";
import { computeTopDownKinship, TreeMemberItem, FamilyRelationship } from "../lib/kinship";

describe("Family Tree Backend & Real Data Integrity", () => {
  it("places single registered member onto canvas when no relationships or HEAD exist", () => {
    const singleMember: TreeMemberItem = {
      id: "mem-1795365876706-4424",
      memberCode: "MEM-6706",
      fullName: "Sachin Shamra",
      phone: "+977-9812345678",
      gender: "MALE",
      familyId: "fam-1795365876705",
      familyRole: "CHILD",
      householdName: "Sharma Family Household",
      isHeadOfHousehold: false,
      membershipStatus: "ACTIVE",
      branchId: "br-ktm-central",
      branchName: "Kathmandu Central Hall",
    };

    const relationships: FamilyRelationship[] = [];

    // Simulate partition logic in InteractiveFamilyTree
    const ids = new Set<string>();
    for (const r of relationships) {
      ids.add(r.memberId);
      ids.add(r.relatedMemberId);
    }
    const head = [singleMember].find((m) => m.familyRole === "HEAD" || m.isHeadOfHousehold);
    if (head) {
      ids.add(head.id);
    }
    if (ids.size === 0) {
      for (const m of [singleMember]) {
        ids.add(m.id);
      }
    }

    expect(ids.has("mem-1795365876706-4424")).toBe(true);

    const treeMembers = [singleMember].filter((m) => ids.has(m.id));
    expect(treeMembers.length).toBe(1);

    const { tiers, kinshipMap } = computeTopDownKinship(treeMembers, relationships);
    expect(tiers.length).toBe(1);
    expect(tiers[0].members.length).toBe(1);
    expect(tiers[0].members[0].fullName).toBe("Sachin Shamra");

    const profile = kinshipMap.get("mem-1795365876706-4424");
    expect(profile).toBeDefined();
    expect(profile?.titleNepali).toBe("Shriman");
    expect(profile?.title).toBe("Husband");
  });

  it("dynamically clusters parent-child pairs into Generation I and II", () => {
    const parent: TreeMemberItem = {
      id: "mem-parent-1",
      fullName: "Sachin Shamra",
      gender: "MALE",
      familyRole: "HEAD",
      isHeadOfHousehold: true,
      membershipStatus: "ACTIVE",
    };

    const child: TreeMemberItem = {
      id: "mem-child-1",
      fullName: "Aarav Shamra",
      gender: "MALE",
      familyRole: "CHILD",
      isHeadOfHousehold: false,
      membershipStatus: "ACTIVE",
    };

    const relationships: FamilyRelationship[] = [
      {
        id: "rel-1",
        memberId: "mem-parent-1",
        relatedMemberId: "mem-child-1",
        type: "PARENT",
      },
    ];

    const { tiers, kinshipMap } = computeTopDownKinship([parent, child], relationships);
    expect(tiers.length).toBe(2);
    expect(tiers[0].members[0].fullName).toBe("Sachin Shamra");
    expect(tiers[1].members[0].fullName).toBe("Aarav Shamra");

    const parentProfile = kinshipMap.get("mem-parent-1");
    expect(parentProfile?.title).toBe("Father");
    expect(parentProfile?.titleNepali).toBe("Buwa");

    const childProfile = kinshipMap.get("mem-child-1");
    expect(childProfile?.title).toBe("Son");
    expect(childProfile?.titleNepali).toBe("Chhora");
  });

  it("normalizeMember preserves familyId, familyRole, fullName, and locationBadge accurately", () => {
    const { normalizeMember } = require("../lib/api-client");
    const rawBackendMember = {
      id: "a40ce1a0-0e50-41b8-9330-224250138bcf",
      memberCode: "MEM-5660",
      fullName: "Sachin Sharma",
      phone: "+977-9812345678",
      gender: "MALE",
      familyId: "8da2cc77-d851-45ff-96c4-0ee2a11535b9",
      familyRole: "HEAD",
      householdName: "Sharma Family Household",
      currentLocationBadge: "Active Resident",
      membershipStatus: "ACTIVE",
    };

    const normalized = normalizeMember(rawBackendMember);
    expect(normalized.id).toBe("a40ce1a0-0e50-41b8-9330-224250138bcf");
    expect(normalized.fullName).toBe("Sachin Sharma");
    expect(normalized.familyId).toBe("8da2cc77-d851-45ff-96c4-0ee2a11535b9");
    expect(normalized.familyRole).toBe("HEAD");
    expect(normalized.isHeadOfHousehold).toBe(true);
    expect(normalized.householdName).toBe("Sharma Family Household");
    expect(normalized.currentLocationBadge).toBe("Active Resident");
  });

  it("maps existing households with accurate memberCount for dropdown options", () => {
    const rawFamilies = [
      {
        id: "8da2cc77-d851-45ff-96c4-0ee2a11535b9",
        name: "Sharma Family Household",
        memberCount: 3,
      },
      {
        id: "bbaba252-e0d3-4b16-bca7-73e6fe8b1ea1",
        name: "Gurung Family Household",
        memberCount: 2,
      },
    ];

    const options = rawFamilies.map((f) => ({
      value: f.id,
      label: `${f.name} (${f.memberCount || 0} members)`,
    }));

    expect(options.length).toBe(2);
    expect(options[0].value).toBe("8da2cc77-d851-45ff-96c4-0ee2a11535b9");
    expect(options[0].label).toBe("Sharma Family Household (3 members)");
    expect(options[1].value).toBe("bbaba252-e0d3-4b16-bca7-73e6fe8b1ea1");
    expect(options[1].label).toBe("Gurung Family Household (2 members)");
  });

  it("formats placeholder correctly when households are loading, empty, or populated", () => {
    const getDropdownPlaceholder = (isLoading: boolean, familiesCount: number) => {
      if (isLoading) return "-- Loading Church Households... --";
      if (familiesCount === 0) return "-- No Registered Households Found --";
      return "-- Choose Family Household --";
    };

    expect(getDropdownPlaceholder(true, 0)).toBe("-- Loading Church Households... --");
    expect(getDropdownPlaceholder(true, 5)).toBe("-- Loading Church Households... --");
    expect(getDropdownPlaceholder(false, 0)).toBe("-- No Registered Households Found --");
    expect(getDropdownPlaceholder(false, 3)).toBe("-- Choose Family Household --");
  });

  it("relationship repository generates valid UUIDs when non-UUID string id is provided", async () => {
    const { RelationshipRepository } = await import(
      "../../api/src/modules/members/repositories/relationship.repository"
    );
    const repo = new RelationshipRepository();

    const created = await repo.create({
      id: "rel-legacy-string",
      organizationId: "default-tenant",
      memberId: "mem-101",
      relatedMemberId: "mem-102",
      type: "SPOUSE",
    });

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(created.id);
    expect(isUuid).toBe(true);

    // Verify retrieval
    const found = await repo.findById(created.id);
    expect(found).toBeDefined();
    expect(found?.type).toBe("SPOUSE");

    // Verify deletion
    const deleted = await repo.delete(created.id);
    expect(deleted).toBe(true);
    const foundAfterDelete = await repo.findById(created.id);
    expect(foundAfterDelete).toBeNull();
  });

  it("prioritizes members of currently selected household in dropdown options", () => {
    const selectedFamilyId = "fam-target";
    const members = [
      { id: "m-1", fullName: "Outside Member", familyId: "fam-other", familyRole: "MEMBER" },
      { id: "m-2", fullName: "Household Head", familyId: "fam-target", familyRole: "HEAD" },
      { id: "m-3", fullName: "Household Spouse", familyId: "fam-target", familyRole: "SPOUSE" },
    ];

    const sorted = members
      .slice()
      .sort((a, b) => {
        const aFam = selectedFamilyId && a.familyId === selectedFamilyId ? 1 : 0;
        const bFam = selectedFamilyId && b.familyId === selectedFamilyId ? 1 : 0;
        return bFam - aFam;
      });

    expect(sorted[0].id).toBe("m-2");
    expect(sorted[1].id).toBe("m-3");
    expect(sorted[2].id).toBe("m-1");
  });

  it("GetFamilyTreeService auto-heals unlinked household members so they appear in lineage", async () => {
    const { MemberRepository } = await import(
      "../../api/src/modules/members/repositories/member.repository"
    );
    const { FamilyRepository } = await import(
      "../../api/src/modules/members/repositories/family.repository"
    );
    const { RelationshipRepository } = await import(
      "../../api/src/modules/members/repositories/relationship.repository"
    );
    const { GetFamilyTreeService } = await import(
      "../../api/src/modules/members/services/get-family-tree.service"
    );

    const memRepo = new MemberRepository();
    const famRepo = new FamilyRepository();
    const relRepo = new RelationshipRepository();
    const treeService = new GetFamilyTreeService(memRepo, relRepo, famRepo);

    const famId = "fam-auto-heal-test";
    await famRepo.create({
      id: famId,
      organizationId: "tenant-heal-test",
      name: "Thapa Household",
    });

    const head = await memRepo.create({
      id: "mem-head-thapa",
      organizationId: "tenant-heal-test",
      memberCode: "MEM-801",
      fullName: "Bikash Thapa",
      phone: "+977-9800551122",
      familyId: famId,
      familyRole: "HEAD",
      membershipStatus: "ACTIVE",
    });

    const child = await memRepo.create({
      id: "mem-child-thapa",
      organizationId: "tenant-heal-test",
      memberCode: "MEM-802",
      fullName: "Samir Thapa",
      phone: "+977-9800551133",
      familyId: famId,
      familyRole: "CHILD",
      membershipStatus: "ACTIVE",
    });

    // Execute tree from child's perspective
    const tree = await treeService.execute(child.id, "tenant-heal-test");

    expect(tree.head.id).toBe(head.id);
    expect(tree.relations.length).toBe(1);
    expect(tree.relations[0].fullName).toBe("Samir Thapa");
    expect(tree.relations[0].relationType).toBe("CHILD");
    expect(tree.householdMembers?.length).toBe(2);
    expect(tree.relationships?.length).toBeGreaterThan(0);
    expect(tree.relationships?.some((r) => r.type === "PARENT" && r.memberId === head.id && r.relatedMemberId === child.id)).toBe(true);
  });
});
