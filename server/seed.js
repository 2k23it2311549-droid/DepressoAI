import 'dotenv/config';
import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';
import { MongoClient } from 'mongodb';

const scrypt = promisify(scryptCallback);

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error('Error: MONGODB_URI is not set in environment or .env file.');
  process.exit(1);
}

const mongo = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const passwordHash = (await scrypt(password, salt, 64)).toString('hex');
  return { salt, passwordHash };
}

function daysAgo(days, hours = 9, minutes = 0) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

function toIsoDate(date) {
  return date.toISOString().split('T')[0];
}

async function seed() {
  console.log('Connecting to MongoDB Atlas...');
  await mongo.connect();
  const db = mongo.db();

  console.log(`Connected to database: "${db.databaseName}"`);

  const users = db.collection('users');
  const screenings = db.collection('screenings');
  const moodEntries = db.collection('mood_entries');

  // Migrate the old full unique email index before allowing phone-only accounts.
  const userIndexes = await users.listIndexes().toArray();
  const emailIndex = userIndexes.find((index) => index.name === 'email_1');
  if (emailIndex && !emailIndex.partialFilterExpression) {
    await users.dropIndex('email_1');
  }

  // Ensure indexes
  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } }),
    users.createIndex({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } }),
    screenings.createIndex({ userId: 1, createdAt: -1 }),
    moodEntries.createIndex({ userId: 1, createdAt: -1 }),
  ]);

  console.log('Indexes confirmed on users, screenings, and mood_entries.');

  // Define test accounts
  const sampleUsers = [
    {
      email: 'demo@emotionvision.ai',
      password: 'Password12345!',
      displayName: 'Demo User (Primary)',
    },
    {
      email: 'alex.wellness@emotionvision.ai',
      password: 'Password12345!',
      displayName: 'Alex Wellness (Clinical Tester)',
    },
  ];

  const seededUsers = [];

  for (const sample of sampleUsers) {
    const existing = await users.findOne({ email: sample.email });
    let userId;

    if (existing) {
      console.log(`User ${sample.email} already exists (_id: ${existing._id}). Refreshing credentials and data...`);
      const { salt, passwordHash } = await hashPassword(sample.password);
      await users.updateOne(
        { _id: existing._id },
        { $set: { passwordHash, salt, updatedAt: new Date() } }
      );
      userId = existing._id;
    } else {
      console.log(`Creating new user: ${sample.email}...`);
      const { salt, passwordHash } = await hashPassword(sample.password);
      const insertResult = await users.insertOne({
        email: sample.email,
        passwordHash,
        salt,
        createdAt: new Date(),
      });
      userId = insertResult.insertedId;
      console.log(`Created user ${sample.email} with _id: ${userId}`);
    }

    // Clean old test data for this user to ensure clean, consistent seeding
    await screenings.deleteMany({ userId });
    await moodEntries.deleteMany({ userId });

    seededUsers.push({ ...sample, id: userId });
  }

  // --- Seed Screenings for demo@emotionvision.ai ---
  const demoUserId = seededUsers[0].id;
  const demoScreenings = [
    { daysAgo: 14, mood: 3, anxiety: 4, total: 7 },
    { daysAgo: 11, mood: 3, anxiety: 3, total: 6 },
    { daysAgo: 9,  mood: 2, anxiety: 3, total: 5 },
    { daysAgo: 7,  mood: 2, anxiety: 2, total: 4 },
    { daysAgo: 5,  mood: 1, anxiety: 2, total: 3 },
    { daysAgo: 3,  mood: 1, anxiety: 1, total: 2 },
    { daysAgo: 1,  mood: 0, anxiety: 1, total: 1 },
    { daysAgo: 0,  mood: 1, anxiety: 0, total: 1 },
  ].map((item) => ({
    userId: demoUserId,
    mood: item.mood,
    anxiety: item.anxiety,
    total: item.total,
    createdAt: daysAgo(item.daysAgo, 10, 30),
  }));

  const insertedScreenings = await screenings.insertMany(demoScreenings);
  console.log(`Inserted ${insertedScreenings.insertedCount} PHQ-4 screenings for demo@emotionvision.ai.`);

  // --- Seed Mood Entries for demo@emotionvision.ai ---
  const demoMoodEntries = [
    {
      daysAgo: 0,
      hours: 9,
      mood: 'calm',
      intensity: 4,
      source: 'voice',
      notes: 'Morning voice reflection: Feeling centered after 10-minute mindfulness breathing.',
      tags: ['morning', 'breathwork', 'calm'],
    },
    {
      daysAgo: 0,
      hours: 14,
      mood: 'happy',
      intensity: 5,
      source: 'face',
      notes: 'Face analysis detected sustained genuine smiles during sprint demo.',
      tags: ['work', 'presentation', 'accomplishment'],
    },
    {
      daysAgo: 1,
      hours: 19,
      mood: 'anxious',
      intensity: 3,
      source: 'text',
      notes: 'Evening journal: Overwhelmed by project timelines, practiced 4-7-8 breathing.',
      tags: ['journaling', 'deadline', 'anxiety'],
    },
    {
      daysAgo: 2,
      hours: 17,
      mood: 'calm',
      intensity: 4,
      source: 'manual',
      notes: 'Took a brisk 30-minute walk through campus. Tension noticeably dissolved.',
      tags: ['exercise', 'nature', 'refresh'],
    },
    {
      daysAgo: 3,
      hours: 11,
      mood: 'excited',
      intensity: 5,
      source: 'voice',
      notes: 'Voice companion check-in: Received approval on the thesis abstract!',
      tags: ['academic', 'celebration', 'energy'],
    },
    {
      daysAgo: 5,
      hours: 21,
      mood: 'sad',
      intensity: 2,
      source: 'text',
      notes: 'Felt depleted and isolated. Listened to acoustic soundscapes before sleep.',
      tags: ['rest', 'low-energy', 'evening'],
    },
    {
      daysAgo: 6,
      hours: 12,
      mood: 'neutral',
      intensity: 3,
      source: 'face',
      notes: 'Midday webcam scan: Focused, neutral affective state with low blink strain.',
      tags: ['focus', 'routine', 'neutral'],
    },
    {
      daysAgo: 8,
      hours: 8,
      mood: 'anxious',
      intensity: 4,
      source: 'voice',
      notes: 'Elevated vocal pitch and speech rate detected. Recommended box breathing.',
      tags: ['morning', 'stress', 'voice-companion'],
    },
    {
      daysAgo: 10,
      hours: 16,
      mood: 'happy',
      intensity: 4,
      source: 'manual',
      notes: 'Coffee with friends and family. Social connection energized me.',
      tags: ['social', 'gratitude', 'recharge'],
    },
    {
      daysAgo: 12,
      hours: 20,
      mood: 'calm',
      intensity: 4,
      source: 'text',
      notes: 'Completed bedtime body scan meditation. Sleeping better this week.',
      tags: ['sleep', 'meditation', 'wellness'],
    },
    {
      daysAgo: 13,
      hours: 10,
      mood: 'anxious',
      intensity: 3,
      source: 'face',
      notes: 'Slight furrowing detected during exam prep. Prompted micro-break.',
      tags: ['study', 'fatigue'],
    },
  ].map((item) => {
    const timestamp = daysAgo(item.daysAgo, item.hours, 15);
    return {
      userId: demoUserId,
      date: toIsoDate(timestamp),
      mood: item.mood,
      intensity: item.intensity,
      notes: item.notes,
      tags: item.tags,
      source: item.source,
      createdAt: timestamp,
    };
  });

  const insertedMoods = await moodEntries.insertMany(demoMoodEntries);
  console.log(`Inserted ${insertedMoods.insertedCount} mood entries for demo@emotionvision.ai.`);

  // --- Seed Screenings & Moods for alex.wellness@emotionvision.ai ---
  const alexUserId = seededUsers[1].id;
  const alexScreenings = [
    { daysAgo: 6, mood: 1, anxiety: 1, total: 2 },
    { daysAgo: 3, mood: 0, anxiety: 1, total: 1 },
    { daysAgo: 0, mood: 0, anxiety: 0, total: 0 },
  ].map((item) => ({
    userId: alexUserId,
    mood: item.mood,
    anxiety: item.anxiety,
    total: item.total,
    createdAt: daysAgo(item.daysAgo, 14, 0),
  }));
  await screenings.insertMany(alexScreenings);

  const alexMoods = [
    {
      daysAgo: 2,
      hours: 10,
      mood: 'calm',
      intensity: 5,
      source: 'face',
      notes: 'Baseline check-in before clinical session.',
      tags: ['clinical', 'calm'],
    },
    {
      daysAgo: 0,
      hours: 15,
      mood: 'happy',
      intensity: 4,
      source: 'voice',
      notes: 'Client session completed successfully.',
      tags: ['session', 'positive'],
    },
  ].map((item) => {
    const timestamp = daysAgo(item.daysAgo, item.hours, 0);
    return {
      userId: alexUserId,
      date: toIsoDate(timestamp),
      mood: item.mood,
      intensity: item.intensity,
      notes: item.notes,
      tags: item.tags,
      source: item.source,
      createdAt: timestamp,
    };
  });
  await moodEntries.insertMany(alexMoods);
  console.log(`Inserted screenings & mood entries for alex.wellness@emotionvision.ai.`);

  console.log('\n======================================================');
  console.log('MongoDB Atlas Backend Seeding Complete!');
  console.log('======================================================');
  console.log('Sample User 1 (Primary Demo User):');
  console.log('  Email:    demo@emotionvision.ai');
  console.log('  Password: Password12345!');
  console.log(`  User ID:  ${demoUserId}`);
  console.log(`  Screenings: ${demoScreenings.length} records`);
  console.log(`  Moods:      ${demoMoodEntries.length} records`);
  console.log('------------------------------------------------------');
  console.log('Sample User 2 (Clinical Tester):');
  console.log('  Email:    alex.wellness@emotionvision.ai');
  console.log('  Password: Password12345!');
  console.log(`  User ID:  ${alexUserId}`);
  console.log(`  Screenings: ${alexScreenings.length} records`);
  console.log(`  Moods:      ${alexMoods.length} records`);
  console.log('======================================================\n');
}

seed()
  .catch((err) => {
    console.error('Seeding failed with error:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongo.close();
  });
