import { Injectable, Optional } from "@nestjs/common";
import { MemberRepository, MemberRecord } from "../repositories/member.repository";
import { RelationshipRepository, RelationshipRecord } from "../repositories/relationship.repository";
import { FamilyRepository, FamilyRecord } from "../repositories/family.repository";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

export interface FamilyTreeNode {
  id: string;
  fullName: string;
  relationType: "SPOUSE" | "PARENT" | "CHILD" | "SIBLING";
  membershipStatus: string;
  branchId?: string | null;
  locationBadge?: string;
  phone: string;
}

export interface FamilyTreeResponse {
  member: MemberRecord;
  head: MemberRecord;
  family?: FamilyRecord | null;
  householdMembers?: MemberRecord[];
  relations: FamilyTreeNode[];
  allMembers?: MemberRecord[];
  relationships?: RelationshipRecord[];
}

@Injectable()
export class GetFamilyTreeService {
  constructor(
    private readonly memberRepository: MemberRepository,
    private readonly relationshipRepository: RelationshipRepository,
    @Optional()
    private readonly familyRepository?: FamilyRepository,
  ) {}

  async execute(memberId: string, tenantId?: string): Promise<FamilyTreeResponse> {
    const rootMember = await this.memberRepository.findById(memberId);
    if (!rootMember) {
      throw new Error(`Member not found: ${memberId}`);
    }

    if (tenantId && tenantId !== "default-tenant") {
      let matches = rootMember.organizationId === tenantId;
      if (!matches && (this.memberRepository as any).db) {
        try {
          const resolved = await resolveTenantOrganization((this.memberRepository as any).db, tenantId);
          matches = rootMember.organizationId === resolved.organizationId;
        } catch {}
      }
      if (!matches) {
        throw new Error(`Member not found in current church: ${memberId}`);
      }
    }

    let family: FamilyRecord | null = null;
    let household: MemberRecord[] = [rootMember];
    if (rootMember.familyId && this.familyRepository) {
      family = await this.familyRepository.findById(rootMember.familyId);
      household = await this.memberRepository.findByFamilyId(rootMember.familyId);
      if (household.length === 0) {
        household = [rootMember];
      }
    }

    // Determine household head
    const head =
      household.find((m) => m.familyRole === "HEAD") ??
      household.find((m) => m.familyRole === "SPOUSE") ??
      rootMember;

    const relations: FamilyTreeNode[] = [];
    const allMembersMap = new Map<string, MemberRecord>([[rootMember.id, rootMember]]);
    for (const h of household) {
      allMembersMap.set(h.id, h);
    }

    const collectedEdgeIds = new Set<string>();
    const allEdges: RelationshipRecord[] = [];

    // Traverse starting with head to establish proper perspective for spouses and children
    const startId = head.id || memberId;
    const visited = new Set<string>([startId]);
    const queue: string[] = [startId];

    // Traverse up to 50 nodes
    let hop = 0;
    while (queue.length > 0 && hop < 50) {
      const currentId = queue.shift()!;
      hop++;
      const edges = await this.relationshipRepository.findByMemberId(currentId);

      for (const edge of edges) {
        if (!collectedEdgeIds.has(edge.id)) {
          collectedEdgeIds.add(edge.id);
          allEdges.push(edge);
        }

        const otherId = edge.memberId === currentId ? edge.relatedMemberId : edge.memberId;
        if (visited.has(otherId)) {
          continue; // Cycle-safe
        }
        visited.add(otherId);

        const otherMember = await this.memberRepository.findById(otherId);
        if (!otherMember) continue;

        allMembersMap.set(otherMember.id, otherMember);

        let inferredType: "SPOUSE" | "PARENT" | "CHILD" | "SIBLING" = edge.type;
        if (edge.type === "PARENT") {
          if (edge.memberId === currentId) {
            inferredType = "CHILD";
          } else {
            inferredType = "PARENT";
          }
        }

        relations.push({
          id: otherMember.id,
          fullName: otherMember.fullName,
          relationType: inferredType,
          membershipStatus: otherMember.membershipStatus,
          branchId: otherMember.branchId,
          locationBadge: otherMember.currentLocationBadge || undefined,
          phone: otherMember.phone,
        });

        queue.push(otherId);
      }
    }

    // Safe auto-heal: If any household members have no recorded edges, connect them to head based on familyRole
    if (head && household.length > 1) {
      const spouse = household.find((m) => m.familyRole === "SPOUSE");
      for (const h of household) {
        if (h.id === head.id) continue;

        const hasEdgeWithHead = allEdges.some(
          (e) =>
            (e.memberId === head.id && e.relatedMemberId === h.id) ||
            (e.memberId === h.id && e.relatedMemberId === head.id),
        );

        if (!hasEdgeWithHead) {
          if (h.familyRole === "CHILD") {
            const relId =
              typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : `rel-${Date.now()}-${h.id.slice(-4)}`;
            const edge: RelationshipRecord = {
              id: relId,
              organizationId: head.organizationId,
              memberId: head.id,
              relatedMemberId: h.id,
              type: "PARENT",
              nature: "BIOLOGICAL",
            };
            if (!collectedEdgeIds.has(relId)) {
              collectedEdgeIds.add(relId);
              allEdges.push(edge);
            }
            this.relationshipRepository.create(edge).catch?.(() => {});

            if (!relations.some((r) => r.id === h.id)) {
              relations.push({
                id: h.id,
                fullName: h.fullName,
                relationType: "CHILD",
                membershipStatus: h.membershipStatus,
                branchId: h.branchId,
                locationBadge: h.currentLocationBadge || undefined,
                phone: h.phone,
              });
            }
          } else if (h.familyRole === "SPOUSE") {
            const relId =
              typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : `rel-${Date.now()}-${h.id.slice(-4)}`;
            const [first, second] = head.id < h.id ? [head.id, h.id] : [h.id, head.id];
            const edge: RelationshipRecord = {
              id: relId,
              organizationId: head.organizationId,
              memberId: first,
              relatedMemberId: second,
              type: "SPOUSE",
              nature: "BIOLOGICAL",
            };
            if (!collectedEdgeIds.has(relId)) {
              collectedEdgeIds.add(relId);
              allEdges.push(edge);
            }
            this.relationshipRepository.create(edge).catch?.(() => {});

            if (!relations.some((r) => r.id === h.id)) {
              relations.push({
                id: h.id,
                fullName: h.fullName,
                relationType: "SPOUSE",
                membershipStatus: h.membershipStatus,
                branchId: h.branchId,
                locationBadge: h.currentLocationBadge || undefined,
                phone: h.phone,
              });
            }
          }
        }

        // If spouse exists and h is CHILD, ensure spouse is also connected as parent
        if (spouse && spouse.id !== h.id && h.familyRole === "CHILD") {
          const hasEdgeWithSpouse = allEdges.some(
            (e) =>
              (e.memberId === spouse.id && e.relatedMemberId === h.id) ||
              (e.memberId === h.id && e.relatedMemberId === spouse.id),
          );
          if (!hasEdgeWithSpouse) {
            const relId =
              typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : `rel-${Date.now()}-sp-${h.id.slice(-4)}`;
            const edge: RelationshipRecord = {
              id: relId,
              organizationId: head.organizationId,
              memberId: spouse.id,
              relatedMemberId: h.id,
              type: "PARENT",
              nature: "BIOLOGICAL",
            };
            if (!collectedEdgeIds.has(relId)) {
              collectedEdgeIds.add(relId);
              allEdges.push(edge);
            }
            this.relationshipRepository.create(edge).catch?.(() => {});
          }
        }
      }
    }

    return {
      member: rootMember,
      head,
      family,
      householdMembers: household,
      relations,
      allMembers: Array.from(allMembersMap.values()),
      relationships: allEdges,
    };
  }

  async executeForFamily(familyId: string, organizationId: string): Promise<FamilyTreeResponse> {
    const household = await this.memberRepository.findByFamilyId(familyId);
    let family: FamilyRecord | null = null;
    if (this.familyRepository) {
      family = await this.familyRepository.findById(familyId);
    }

    const head =
      household.find((m) => m.familyRole === "HEAD") ??
      household.find((m) => m.familyRole === "SPOUSE") ??
      household[0];

    if (!head) {
      throw new Error(`No members found in household: ${familyId}`);
    }

    return this.execute(head.id);
  }
}
