import React from "react";
import { Badge } from "@church-khata/ui";
import { Crown, Heart, User, MapPin, Phone, Home } from "lucide-react";

export interface FamilyMemberNodeProps {
  name: string;
  relationType: string;
  status: string;
  branchName: string;
  locationBadge?: string;
  phone: string;
  isHead?: boolean;
}

export const FamilyTreeNode: React.FC<FamilyMemberNodeProps> = ({
  name,
  relationType,
  status,
  branchName,
  locationBadge,
  phone,
  isHead,
}) => {
  return (
    <div
      className={`relative rounded-xl border p-4.5 transition-all shadow-xs ${
        isHead
          ? "border-primary/40 bg-card ring-1 ring-primary/20"
          : "border-border bg-card hover:border-foreground/20"
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            {isHead ? (
              <Crown className="h-4 w-4 text-amber-500" />
            ) : relationType === "SPOUSE" ? (
              <Heart className="h-4 w-4 text-rose-500" />
            ) : (
              <User className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
          <div>
            <h4 className="font-semibold text-sm text-foreground">{name}</h4>
            <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider block">
              {relationType}
            </span>
          </div>
        </div>

        <Badge
          variant={
            status === "ACTIVE"
              ? "success"
              : status === "TRANSFERRED_OUT"
              ? "warning"
              : "secondary"
          }
        >
          {status}
        </Badge>
      </div>

      <div className="mt-3 space-y-1.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Home className="h-3 w-3 shrink-0 text-muted-foreground" />
          <span>{branchName}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Phone className="h-3 w-3 shrink-0 text-muted-foreground" />
          <span className="font-mono">{phone}</span>
        </div>
      </div>

      {/* Relocated Member Location Badge (Crucial Blueprint Requirement) */}
      {locationBadge && (
        <div className="mt-3.5 rounded-lg border border-amber-500/20 bg-amber-500/10 p-2.5 text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{locationBadge}</span>
        </div>
      )}
    </div>
  );
};
