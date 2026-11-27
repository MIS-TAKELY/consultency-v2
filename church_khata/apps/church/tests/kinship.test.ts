import { describe, expect, test } from "bun:test";
import { computeTopDownKinship, computeKinshipMap, TreeMemberItem, FamilyRelationship } from "../lib/kinship";

describe("Kinship Engine (church_khata)", () => {
  const members: TreeMemberItem[] = [
    { id: "abraham", fullName: "Abraham Gurung", gender: "MALE", familyRole: "HEAD" },
    { id: "sarah", fullName: "Sarah Gurung", gender: "FEMALE", familyRole: "SPOUSE" },
    { id: "john", fullName: "John Gurung", gender: "MALE", familyRole: "CHILD" },
    { id: "mary", fullName: "Mary Gurung", gender: "FEMALE", familyRole: "RELATIVE" },
    { id: "daniel", fullName: "Daniel Gurung", gender: "MALE", familyRole: "CHILD" },
    { id: "jonathan", fullName: "Jonathan Gurung", gender: "MALE", familyRole: "CHILD" },
  ];

  const relationships: FamilyRelationship[] = [
    { id: "r1", memberId: "abraham", relatedMemberId: "sarah", type: "SPOUSE" },
    { id: "r2", memberId: "abraham", relatedMemberId: "john", type: "PARENT" },
    { id: "r3", memberId: "sarah", relatedMemberId: "john", type: "PARENT" },
    { id: "r4", memberId: "john", relatedMemberId: "mary", type: "SPOUSE" },
    { id: "r5", memberId: "john", relatedMemberId: "daniel", type: "PARENT" },
    { id: "r6", memberId: "mary", relatedMemberId: "daniel", type: "PARENT" },
    { id: "r7", memberId: "daniel", relatedMemberId: "jonathan", type: "PARENT" },
  ];

  test("computes 4-generation hierarchy from great-grandparent to great-grandchild", () => {
    const { tiers, kinshipMap } = computeTopDownKinship(members, relationships);

    expect(tiers.length).toBeGreaterThanOrEqual(3);

    // Generation I: Abraham & Sarah
    const abrahamProfile = kinshipMap.get("abraham");
    expect(abrahamProfile?.generationTier).toBe(1);
    expect(abrahamProfile?.title).toBe("Grandfather");
    expect(abrahamProfile?.titleNepali).toBe("Baje");

    const sarahProfile = kinshipMap.get("sarah");
    expect(sarahProfile?.generationTier).toBe(1);
    expect(sarahProfile?.title).toBe("Grandmother");
    expect(sarahProfile?.titleNepali).toBe("Bojyu");

    // Generation II: John & Mary
    const johnProfile = kinshipMap.get("john");
    expect(johnProfile?.generationTier).toBe(2);
    expect(johnProfile?.title).toBe("Father");
    expect(johnProfile?.titleNepali).toBe("Buwa");

    // Generation III: Daniel
    const danielProfile = kinshipMap.get("daniel");
    expect(danielProfile?.generationTier).toBe(3);
    expect(danielProfile?.title).toBe("Son");
    expect(danielProfile?.titleNepali).toBe("Chhora");

    // Generation IV: Jonathan
    const jonathanProfile = kinshipMap.get("jonathan");
    expect(jonathanProfile?.generationTier).toBe(4);
    expect(jonathanProfile?.title).toBe("Grandson");
    expect(jonathanProfile?.titleNepali).toBe("Nati");
  });

  test("computeKinshipMap marks Ego correctly with Self label", () => {
    const map = computeKinshipMap(members, relationships, "daniel");
    expect(map.get("daniel")?.title).toBe("Self");
    expect(map.get("abraham")?.titleNepali).toBe("Baje");
  });

  test("cycle safety: handles cyclic parent edges without crashing", () => {
    const cyclicEdges: FamilyRelationship[] = [
      ...relationships,
      { id: "r-cycle", memberId: "jonathan", relatedMemberId: "abraham", type: "PARENT" },
    ];
    // Must complete without infinite loop
    const result = computeTopDownKinship(members, cyclicEdges);
    expect(result.tiers.length).toBeGreaterThan(0);
  });
});

