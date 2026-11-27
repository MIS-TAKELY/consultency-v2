import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from "typeorm";

@Entity("branches")
export class BranchEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string = "";

  @Index("idx_branches_tenant_id")
  @Column({ type: "varchar", length: 36 })
  tenantId: string = "";

  @Column({ type: "varchar", length: 120 })
  name: string = "";

  @Column({ type: "varchar", length: 30 })
  code: string = "";

  @Column({ type: "text", nullable: true })
  address: string | null = null;

  @Column({ type: "varchar", length: 30, nullable: true })
  phone: string | null = null;

  @Column({ type: "boolean", default: false })
  isMainBranch: boolean = false;

  @Column({ type: "varchar", length: 36, nullable: true })
  headUserId: string | null = null;

  @CreateDateColumn()
  createdAt: Date = new Date();

  @UpdateDateColumn()
  updatedAt: Date = new Date();
}
