import { Controller, Get, Post, Body } from '@nestjs/common';
import { ContentService } from './content.service';

@Controller('content')
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  @Get()
  async getAll() {
    return this.contentService.getAllContent();
  }

  @Get('destinations')
  async getDestinations() {
    return this.contentService.getDestinations();
  }

  @Get('success-stories')
  async getSuccessStories() {
    return this.contentService.getSuccessStories();
  }

  @Get('statistics')
  async getStatistics() {
    return this.contentService.getStatistics();
  }

  @Get('settings')
  async getSettings() {
    return this.contentService.getSiteSettings();
  }

  @Post('seed')
  async seedInitialData() {
    // Seed settings (Hero text, etc.)
    await this.contentService.updateSetting('hero_title', "Let's Grow Together", 'hero');
    await this.contentService.updateSetting(
      'hero_description',
      'We guide ambitious Nepali students to world-class universities in India, Australia, Canada & beyond. Free counseling • 98% visa success.',
      'hero',
    );
    await this.contentService.updateSetting('office_address', 'Itahari • Sunsari • Nepal', 'contact');

    // Seed destinations
    const destinations = ['USA', 'Australia', 'Canada', 'UK'];
    for (const name of destinations) {
      await this.contentService.addDestination(name);
    }

    // Seed statistics
    await this.contentService.addStatistic('Students Placed', '1,200+');
    await this.contentService.addStatistic('Partner Universities', '50+');
    await this.contentService.addStatistic('Visa Success Rate', '98%');

    // Seed success story
    await this.contentService.addSuccessStory({
      studentName: 'Sita',
      university: 'University of Sydney',
      destination: 'Australia',
      message: 'Sita just secured her visa for University of Sydney!',
    });

    return { message: 'Initial data seeded successfully' };
  }
}
