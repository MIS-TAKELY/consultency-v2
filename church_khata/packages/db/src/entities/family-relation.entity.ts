export type RelationshipType = "SPOUSE" | "PARENT" | "CHILD" | "SIBLING" | "GUARDIAN" | "COHABITANT";

export class FamilyRelationEntity {
  id: string = "";
  tenantId: string = "";
  memberId: string = "";
  relatedMemberId: string = "";
  relationType: RelationshipType = "SPOUSE";
  locationNote: string | null = null; // e.g. "Currently at Pokhara Branch"
  createdAt: Date = new Date();
}

