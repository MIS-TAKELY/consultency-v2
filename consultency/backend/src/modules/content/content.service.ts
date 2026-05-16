import { Injectable, Inject } from '@nestjs/common';
import { DRIZZLE } from '../../shared/database/database.provider';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '../../shared/database/schema';
import { eq } from 'drizzle-orm';

@Injectable()
export class ContentService {
  constructor(
    @Inject(DRIZZLE)
    private db: NodePgDatabase<typeof schema>,
  ) {}

  async getDestinations() {
    return this.db.select().from(schema.destinations);
  }

  async getSuccessStories() {
    return this.db.select().from(schema.successStories);
  }

  async getStatistics() {
    return this.db.select().from(schema.statistics);
  }

  async getSiteSettings() {
    const settings = await this.db.select().from(schema.siteSettings);
    // Convert array of key-value pairs to an object for easier frontend consumption
    return settings.reduce((acc, curr) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {});
  }

  async getAllContent() {
    const [destinations, stories, stats, settings] = await Promise.all([
      this.getDestinations(),
      this.getSuccessStories(),
      this.getStatistics(),
      this.getSiteSettings(),
    ]);

    return {
      destinations,
      successStories: stories,
      statistics: stats,
      settings,
    };
  }

  // Admin methods to update content (simplified)
  async updateSetting(key: string, value: string, group: string = 'general') {
    return this.db
      .insert(schema.siteSettings)
      .values({ key, value, group })
      .onConflictDoUpdate({
        target: schema.siteSettings.key,
        set: { value, updatedAt: new Date() },
      })
      .returning();
  }

  async addDestination(name: string, description?: string, image?: string) {
    return this.db.insert(schema.destinations).values({ name, description, image }).returning();
  }

  async addSuccessStory(data: {
    studentName: string;
    university: string;
    destination: string;
    message: string;
    image?: string;
  }) {
    return this.db.insert(schema.successStories).values(data).returning();
  }

  async addStatistic(label: string, value: string, icon?: string) {
    return this.db.insert(schema.statistics).values({ label, value, icon }).returning();
  }
}
