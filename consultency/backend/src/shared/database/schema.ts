import { pgTable, serial, text, timestamp, varchar } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const destinations = pgTable('destinations', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  image: text('image'), // URL to flag or country image
  description: text('description'),
  isActive: text('is_active').default('true').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const successStories = pgTable('success_stories', {
  id: serial('id').primaryKey(),
  studentName: varchar('student_name', { length: 255 }).notNull(),
  university: varchar('university', { length: 255 }).notNull(),
  destination: varchar('destination', { length: 100 }).notNull(),
  message: text('message').notNull(),
  image: text('image'),
  isFeatured: text('is_featured').default('false').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const statistics = pgTable('statistics', {
  id: serial('id').primaryKey(),
  label: varchar('label', { length: 100 }).notNull(),
  value: varchar('value', { length: 100 }).notNull(),
  icon: text('icon'),
  order: serial('order'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  key: varchar('key', { length: 100 }).unique().notNull(),
  value: text('value').notNull(),
  group: varchar('group', { length: 50 }).default('general').notNull(), // e.g., 'hero', 'contact', 'about'
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

