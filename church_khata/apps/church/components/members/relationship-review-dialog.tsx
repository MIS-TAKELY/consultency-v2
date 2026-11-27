"use client";

import React, { useState, useEffect } from "react";
import {
  Modal,
  ModalHeader,
  ModalTitle,
  ModalDescription,
  ModalContent,
  ModalFooter,
  Button,
  Badge,
} from "@church-khata/ui";
import { Users, Link2, Trash2, Plus, AlertCircle, Heart } from "lucide-react";
import { apiClient } from "../../lib/api-client";
import { TreeMemberItem, FamilyRelationship } from "../../lib/kinship";

interface RelationshipReviewDialogProps {
  isOpen: boolean;
  onClose: () => void;
  member: TreeMemberItem | null;
  relationships: FamilyRelationship[];
  allMembers: TreeMemberItem[];
  onSaved?: () => void;
  onOpenAddRelationship?: () => void;
}

export function RelationshipReviewDialog({
  isOpen,
  onClose,
  member,
  relationships,
  allMembers,
  onSaved,
  onOpenAddRelationship,
}: RelationshipReviewDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!member) return null;

  // Filter relationships that touch this member
  const memberEdges = relationships.filter(
    (r) => r.memberId === member.id || r.relatedMemberId === member.id
  );

  const memberMap = new Map<string, TreeMemberItem>(allMembers.map((m) => [m.id, m]));

  const handleDelete = async (relId: string) => {
    setDeletingId(relId);
    setError(null);
    try {
      await apiClient.members.deleteRelationship(member.id, relId);
      onSaved?.();
    } catch (err: any) {
      setError(err?.message || "Failed to remove relationship.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleUpdateNature = async (relId: string, nature: any) => {
    try {
      await apiClient.members.updateRelationship(member.id, relId, { nature });
      onSaved?.();
    } catch (err: any) {
      setError(err?.message || "Failed to update relationship nature.");
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="md">
      <div className="space-y-4">
        <ModalHeader>
          <ModalTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <span>Kinship Connections</span>
            </div>
            {onOpenAddRelationship && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onClose();
                  onOpenAddRelationship();
                }}
                className="h-7 text-xs gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Link Another</span>
              </Button>
            )}
          </ModalTitle>
          <ModalDescription>
            {`All recorded family bonds and lineage connections for ${member.fullName}.`}
          </ModalDescription>
        </ModalHeader>

        <ModalContent className="space-y-3 py-2">
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-xs text-destructive border border-destructive/20">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {memberEdges.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground bg-muted/10">
              No family relationships currently connected to this member.
            </div>
          ) : (
            <div className="space-y-2">
              {memberEdges.map((edge) => {
                const otherId = edge.memberId === member.id ? edge.relatedMemberId : edge.memberId;
                const otherMember = memberMap.get(otherId);
                const isParentOfThisMember =
                  edge.type === "PARENT" && edge.memberId === otherId;
                const isChildOfThisMember =
                  edge.type === "PARENT" && edge.memberId === member.id;

                let relationLabel: string = edge.type;
                if (isParentOfThisMember) relationLabel = "Parent";
                else if (isChildOfThisMember) relationLabel = "Child";
                else if (edge.type === "SPOUSE") relationLabel = "Spouse";
                else if (edge.type === "SIBLING") relationLabel = "Sibling";

                return (
                  <div
                    key={edge.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-border bg-card shadow-xs gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-foreground truncate">
                          {otherMember ? otherMember.fullName : `Member (${otherId})`}
                        </span>
                        <Badge variant="outline" className="text-[10px] h-4.5 px-1.5">
                          {relationLabel}
                        </Badge>
                      </div>

                      {otherMember?.phone && (
                        <span className="text-[11px] text-muted-foreground font-mono block">
                          {otherMember.phone}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={edge.nature || "BIOLOGICAL"}
                        onChange={(e) => handleUpdateNature(edge.id, e.target.value)}
                        className="rounded-lg border border-border bg-background px-2 py-1 text-[11px] text-foreground"
                      >
                        <option value="BIOLOGICAL">Biological</option>
                        <option value="ADOPTIVE">Adoptive</option>
                        <option value="STEP">Step</option>
                        <option value="FOSTER">Foster</option>
                        <option value="GUARDIAN">Guardian</option>
                      </select>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(edge.id)}
                        disabled={deletingId === edge.id}
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                        title="Sever Kinship Link"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ModalContent>

        <ModalFooter className="flex justify-end pt-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </ModalFooter>
      </div>
    </Modal>
  );
}

