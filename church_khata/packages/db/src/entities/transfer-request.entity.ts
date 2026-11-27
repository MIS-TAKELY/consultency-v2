import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from "typeorm";

export type TransferStatus = "REQUESTED" | "CLEARED_BY_SOURCE" | "ACCEPTED_BY_DESTINATION" | "REJECTED" | "CANCELLED";

@Entity("transfer_requests")
export class TransferRequestEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string = "";

  @Index("idx_transfer_source_tenant")
  @Column({ type: "varchar", length: 36 })
  sourceTenantId: string = "";

  @Column({ type: "varchar", length: 36 })
  sourceBranchId: string = "";

  @Index("idx_transfer_dest_tenant")
  @Column({ type: "varchar", length: 36 })
  destinationTenantId: string = "";

  @Column({ type: "varchar", length: 36 })
  destinationBranchId: string = "";

  @Column({ type: "varchar", length: 36 })
  memberId: string = "";

  @Column({ type: "varchar", length: 30, default: "REQUESTED" })
  status: TransferStatus = "REQUESTED";

  @Column({ type: "text" })
  reason: string = "";

  @Column({ type: "text", nullable: true })
  financialClearanceNotes: string | null = null;

  @Column({ type: "text", nullable: true })
  pastoralAttestation: string | null = null;

  @Column({ type: "varchar", length: 255, nullable: true })
  clearanceCertificateUrl: string | null = null;

  @Column({ type: "varchar", length: 36, nullable: true })
  approvedByUserId: string | null = null;

  @Column({ type: "varchar", length: 36, nullable: true })
  acceptedByUserId: string | null = null;

  @CreateDateColumn()
  createdAt: Date = new Date();

  @UpdateDateColumn()
  updatedAt: Date = new Date();
}
