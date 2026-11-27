import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from "typeorm";

export type MembershipStatus = "PROSPECTIVE" | "ACTIVE" | "INACTIVE" | "TRANSFERRED_OUT" | "DECEASED";

@Entity("members")
export class MemberEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string = "";

  @Index("idx_members_tenant_id")
  @Column({ type: "varchar", length: 36 })
  tenantId: string = "";

  @Index("idx_members_branch_id")
  @Column({ type: "varchar", length: 36 })
  branchId: string = "";

  @Column({ type: "varchar", length: 36, nullable: true })
  userId: string | null = null;

  @Column({ type: "varchar", length: 30 })
  memberCode: string = "";

  @Column({ type: "varchar", length: 60 })
  firstName: string = "";

  @Column({ type: "varchar", length: 60 })
  lastName: string = "";

  @Column({ type: "varchar", length: 10, default: "MALE" })
  gender: "MALE" | "FEMALE" | "OTHER" = "MALE";

  @Column({ type: "date", nullable: true })
  dateOfBirth: string | null = null;

  @Column({ type: "varchar", length: 30 })
  phone: string = "";

  @Column({ type: "varchar", length: 120, nullable: true })
  email: string | null = null;

  @Column({ type: "text", nullable: true })
  address: string | null = null;

  @Column({ type: "varchar", length: 30, default: "ACTIVE" })
  membershipStatus: MembershipStatus = "ACTIVE";

  @Column({ type: "date", nullable: true })
  baptismDate: string | null = null;

  @Column({ type: "varchar", length: 36, nullable: true })
  householdId: string | null = null;

  @Column({ type: "boolean", default: false })
  isHeadOfHousehold: boolean = false;

  @Column({ type: "varchar", length: 255, nullable: true })
  currentLocationNote: string | null = null;

  @CreateDateColumn()
  createdAt: Date = new Date();

  @UpdateDateColumn()
  updatedAt: Date = new Date();
}
