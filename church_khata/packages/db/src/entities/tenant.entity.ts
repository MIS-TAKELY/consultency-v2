import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from "typeorm";

@Entity("tenants")
export class TenantEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string = "";

  @Column({ type: "varchar", length: 150 })
  name: string = "";

  @Index({ unique: true })
  @Column({ type: "varchar", length: 80, unique: true })
  slug: string = "";

  @Column({ type: "varchar", length: 100, nullable: true })
  denomination: string | null = null;

  @Column({ type: "varchar", length: 30, default: "STARTER" })
  subscriptionPlan: string = "STARTER";

  @Column({ type: "boolean", default: true })
  isActive: boolean = true;

  @CreateDateColumn()
  createdAt: Date = new Date();

  @UpdateDateColumn()
  updatedAt: Date = new Date();
}
