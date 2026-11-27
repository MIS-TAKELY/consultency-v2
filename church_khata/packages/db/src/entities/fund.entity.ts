import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from "typeorm";

export type FundType = "UNRESTRICTED" | "RESTRICTED" | "ENDOWMENT";

@Entity("funds")
export class FundEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string = "";

  @Index("idx_funds_tenant_id")
  @Column({ type: "varchar", length: 36 })
  tenantId: string = "";

  @Column({ type: "varchar", length: 36, nullable: true })
  branchId: string | null = null; // Null means church-wide fund

  @Column({ type: "varchar", length: 100 })
  name: string = "";

  @Column({ type: "varchar", length: 30 })
  code: string = "";

  @Column({ type: "varchar", length: 30, default: "UNRESTRICTED" })
  type: FundType = "UNRESTRICTED";

  @Column({ type: "text", nullable: true })
  description: string | null = null;

  @Column({ type: "numeric", precision: 14, scale: 2, default: 0 })
  currentBalance: number = 0;

  @Column({ type: "numeric", precision: 14, scale: 2, default: 0 })
  budgetAmount: number = 0;

  @Column({ type: "boolean", default: true })
  isActive: boolean = true;

  @CreateDateColumn()
  createdAt: Date = new Date();

  @UpdateDateColumn()
  updatedAt: Date = new Date();
}
